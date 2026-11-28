using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Kopru.Api.Data;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Services;

public record LlmImage(string MediaType, string Base64Data);

public record LlmMessage(string Role, string Text, LlmImage? Image = null);

/// <param name="ExpectJson">Set by CompleteJsonAsync; providers that support a JSON response mode use it.</param>
public record LlmRequest(string System, IReadOnlyList<LlmMessage> Messages, int? MaxTokens = null, bool ExpectJson = false);

public interface ILlmClient
{
    bool IsConfigured { get; }
    Task<string> CompleteAsync(LlmRequest request, CancellationToken ct = default);
}

public static class LlmJson
{
    public static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true,
    };

    private static readonly Regex FenceRx = new(@"^\s*```[a-zA-Z]*\s*|\s*```\s*$", RegexOptions.Compiled);

    public static string StripFences(string text)
    {
        var t = FenceRx.Replace(text.Trim(), "").Trim();
        // If the model wrapped JSON in prose, take the outermost object/array.
        int start = t.IndexOfAny(new[] { '{', '[' });
        if (start > 0) t = t[start..];
        int end = Math.Max(t.LastIndexOf('}'), t.LastIndexOf(']'));
        if (end >= 0 && end < t.Length - 1) t = t[..(end + 1)];
        return t;
    }

    /// <summary>
    /// Calls the LLM and parses JSON into T. On parse failure, retries once with a "valid JSON only" reminder (spec 4.1).
    /// </summary>
    public static async Task<T> CompleteJsonAsync<T>(this ILlmClient llm, LlmRequest req, CancellationToken ct = default)
    {
        req = req with { ExpectJson = true };
        var text = await llm.CompleteAsync(req, ct);
        if (TryParse<T>(text, out var value)) return value!;
        var retry = req with
        {
            Messages = req.Messages.Concat(new[]
            {
                new LlmMessage("assistant", text),
                new LlmMessage("user", "Yanıtın geçerli JSON değildi. Sadece geçerli JSON döndür, başka hiçbir şey yazma."),
            }).ToList(),
        };
        text = await llm.CompleteAsync(retry, ct);
        if (TryParse<T>(text, out value)) return value!;
        throw new KopruException("Yapay zekâ yanıtı geçerli JSON olarak çözümlenemedi.", 502);
    }

    public static bool TryParse<T>(string text, out T? value)
    {
        try
        {
            value = JsonSerializer.Deserialize<T>(StripFences(text), Options);
            return value != null;
        }
        catch (JsonException)
        {
            value = default;
            return false;
        }
    }
}

/// <summary>
/// Shared response cache (SHA256(model + system + messages) → LlmCacheEntry) and Demo:CacheOnly handling.
/// Providers only implement the network call.
/// </summary>
public abstract class CachingLlmClient : ILlmClient
{
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly DemoOptions _demo;

    protected CachingLlmClient(IDbContextFactory<KopruDbContext> dbf, IOptionsMonitor<DemoOptions> demo)
    {
        _dbf = dbf;
        _demo = demo.CurrentValue;
    }

    protected abstract string Model { get; }
    protected abstract string KeyEnvVar { get; }
    public abstract bool IsConfigured { get; }
    protected abstract Task<string> SendAsync(LlmRequest req, CancellationToken ct);

    public static string CacheKey(string model, LlmRequest req)
    {
        var sb = new StringBuilder(model).Append('\u001f').Append(req.System);
        foreach (var m in req.Messages)
        {
            sb.Append('\u001f').Append(m.Role).Append('\u001e').Append(m.Text);
            if (m.Image != null) sb.Append('\u001e').Append(m.Image.MediaType).Append(m.Image.Base64Data);
        }
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString())));
    }

    public async Task<string> CompleteAsync(LlmRequest req, CancellationToken ct = default)
    {
        var key = CacheKey(Model, req);
        await using (var db = await _dbf.CreateDbContextAsync(ct))
        {
            var hit = await db.LlmCache.AsNoTracking().FirstOrDefaultAsync(c => c.Hash == key, ct);
            if (hit != null) return hit.ResponseText;
        }

        if (_demo.CacheOnly)
            throw new KopruException("Demo modu (CacheOnly) açık ve bu istek önbellekte yok. Önce internet varken /api/demo/warmup çalıştırın.", 503);
        if (!IsConfigured)
            throw new KopruException($"{KeyEnvVar} tanımlı değil (.env dosyasına yazın) ve yanıt önbellekte yok.", 503);

        var text = await SendAsync(req, ct);

        await using (var db = await _dbf.CreateDbContextAsync(ct))
        {
            if (!await db.LlmCache.AnyAsync(c => c.Hash == key, ct))
            {
                db.LlmCache.Add(new LlmCacheEntry { Hash = key, Model = Model, ResponseText = text });
                try { await db.SaveChangesAsync(ct); }
                catch (DbUpdateException) { /* concurrent identical request already cached */ }
            }
        }
        return text;
    }

    protected static KopruException Unreachable(Exception ex) => new($"Yapay zekâ servisine ulaşılamadı: {ex.Message}", 503);
}

/// <summary>Google Gemini generateContent over raw HttpClient.</summary>
public class GeminiLlmClient : CachingLlmClient
{
    private readonly HttpClient _http;
    private readonly GeminiOptions _opts;
    private readonly ILogger<GeminiLlmClient> _log;
    private readonly string? _apiKey;
    private static bool _thinkingRejected; // typed clients are transient; remember for the process
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, DateTime> Cooldown = new();
    private static readonly SemaphoreSlim Gate = new(2); // free-tier quotas: keep concurrency low to avoid 429

    public GeminiLlmClient(HttpClient http, IDbContextFactory<KopruDbContext> dbf, IOptions<GeminiOptions> opts,
        IOptionsMonitor<DemoOptions> demo, ILogger<GeminiLlmClient> log) : base(dbf, demo)
    {
        _http = http;
        _opts = opts.Value;
        _log = log;
        _apiKey = Environment.GetEnvironmentVariable("GEMINI_API_KEY");
        _http.Timeout = TimeSpan.FromSeconds(_opts.TimeoutSeconds);
    }

    protected override string Model => _opts.Model;
    protected override string KeyEnvVar => "GEMINI_API_KEY";
    public override bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    protected override async Task<string> SendAsync(LlmRequest req, CancellationToken ct)
    {
        var contents = new JsonArray();
        foreach (var m in req.Messages)
        {
            var parts = new JsonArray();
            if (m.Image != null)
                parts.Add(new JsonObject { ["inlineData"] = new JsonObject { ["mimeType"] = m.Image.MediaType, ["data"] = m.Image.Base64Data } });
            parts.Add(new JsonObject { ["text"] = m.Text });
            contents.Add(new JsonObject { ["role"] = m.Role == "assistant" ? "model" : "user", ["parts"] = parts });
        }

        // Primary model first; on overload (429/5xx/timeout) retry with backoff, then move on to the fallback models.
        // A model that just failed with overload is skipped for a few minutes so the demo doesn't wait on it every call.
        var models = new[] { _opts.Model }.Concat(_opts.FallbackModels ?? Array.Empty<string>())
            .Where(m => !string.IsNullOrWhiteSpace(m)).Distinct().ToList();
        var now = DateTime.UtcNow;
        var usable = models.Where(m => !Cooldown.TryGetValue(m, out var until) || until <= now).ToList();
        if (usable.Count == 0) usable = models; // everything cooling down: try anyway
        int lastStatus = 0;
        string lastRaw = "";
        foreach (var model in usable)
        {
            for (int attempt = 0; attempt < Math.Max(1, _opts.RetriesPerModel); attempt++)
            {
                if (attempt > 0) await Task.Delay(TimeSpan.FromSeconds(Math.Pow(2, attempt)), ct);
                int status;
                string raw;
                await Gate.WaitAsync(ct);
                try { (status, raw) = await SendOnceAsync(model, contents, req, ct); }
                finally { Gate.Release(); }
                if (status == 200)
                {
                    Cooldown.TryRemove(model, out _);
                    if (model != _opts.Model) _log.LogWarning("Answered by fallback model {Model}.", model);
                    return ParseText(raw);
                }
                lastStatus = status;
                lastRaw = raw;
                bool transient = status is 408 or 429 or 500 or 502 or 503 or 504;
                _log.LogWarning("Gemini {Model} returned {Status} (attempt {N}).", model, status, attempt + 1);
                if (status == 404) break;            // model unknown → try the next one
                if (!transient) goto fail;           // auth / bad request: retrying won't help
            }
            Cooldown[model] = DateTime.UtcNow.AddMinutes(5);
        }
    fail:
        _log.LogError("Gemini API error {Status}: {Body}", lastStatus, lastRaw);
        var hint = lastStatus switch
        {
            400 when lastRaw.Contains("API key", StringComparison.OrdinalIgnoreCase) => " API anahtarı geçersiz.",
            401 or 403 => " API anahtarını kontrol edin.",
            404 => $" Model bulunamadı: {_opts.Model} (Gemini:Model ayarını kontrol edin).",
            429 => " Kota/istek sınırı aşıldı, biraz sonra tekrar deneyin.",
            408 or 500 or 502 or 503 or 504 => " Gemini şu an çok yoğun, biraz sonra tekrar deneyin.",
            _ => "",
        };
        throw new KopruException($"Yapay zekâ servisi hata döndürdü ({lastStatus}).{hint}", 502);
    }

    private async Task<(int Status, string Raw)> SendOnceAsync(string model, JsonArray contents, LlmRequest req, CancellationToken ct)
    {
        var gen = new JsonObject { ["maxOutputTokens"] = req.MaxTokens ?? _opts.MaxOutputTokens };
        if (req.ExpectJson) gen["responseMimeType"] = "application/json";
        bool withThinking = !string.IsNullOrWhiteSpace(_opts.ThinkingLevel) && !_thinkingRejected;
        if (withThinking) gen["thinkingConfig"] = new JsonObject { ["thinkingLevel"] = _opts.ThinkingLevel!.ToUpperInvariant() };

        var body = new JsonObject
        {
            ["systemInstruction"] = new JsonObject { ["parts"] = new JsonArray(new JsonObject { ["text"] = req.System }) },
            ["contents"] = JsonNode.Parse(contents.ToJsonString()), // a JsonNode can have only one parent (no DeepClone on net7)
            ["generationConfig"] = gen,
        };

        var url = $"{_opts.BaseUrl.TrimEnd('/')}/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";
        using var msg = new HttpRequestMessage(HttpMethod.Post, url)
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        // Header rather than ?key= so the key never shows up in logged URLs.
        msg.Headers.Add("x-goog-api-key", _apiKey);

        HttpResponseMessage resp;
        try { resp = await _http.SendAsync(msg, ct); }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested)
        {
            return (408, $"timeout after {_opts.TimeoutSeconds}s"); // slow overloaded model → treat as transient
        }
        catch (HttpRequestException ex) { throw Unreachable(ex); }
        var raw = await resp.Content.ReadAsStringAsync(ct);

        if (withThinking && (int)resp.StatusCode == 400 && raw.Contains("thinking", StringComparison.OrdinalIgnoreCase))
        {
            _log.LogWarning("Model {Model} rejected thinkingLevel; retrying without it.", model);
            _thinkingRejected = true;
            return await SendOnceAsync(model, contents, req, ct);
        }
        return ((int)resp.StatusCode, raw);
    }

    private string ParseText(string raw)
    {
        var json = JsonNode.Parse(raw)!;
        var candidate = json["candidates"]?.AsArray().FirstOrDefault();
        if (candidate == null)
        {
            var block = json["promptFeedback"]?["blockReason"]?.GetValue<string>();
            throw new KopruException($"Yapay zekâ isteği engelledi{(block != null ? $" ({block})" : "")}.", 502);
        }
        var finish = candidate["finishReason"]?.GetValue<string>();
        if (finish == "MAX_TOKENS") _log.LogWarning("Gemini response hit maxOutputTokens; output may be truncated.");
        else if (finish is not null and not "STOP")
            _log.LogWarning("Gemini finishReason {Reason}", finish);

        var sb = new StringBuilder();
        foreach (var part in candidate["content"]?["parts"]?.AsArray() ?? new JsonArray())
        {
            if (part?["thought"]?.GetValue<bool>() == true) continue;
            var t = part?["text"]?.GetValue<string>();
            if (t != null) sb.Append(t);
        }
        if (sb.Length == 0)
            throw new KopruException($"Yapay zekâ boş yanıt döndürdü ({finish ?? "bilinmiyor"}).", 502);
        return sb.ToString();
    }
}

/// <summary>Claude Messages API over raw HttpClient (spec 4.1). Selected with Llm:Provider = "anthropic".</summary>
public class AnthropicLlmClient : CachingLlmClient
{
    private readonly HttpClient _http;
    private readonly AnthropicOptions _opts;
    private readonly ILogger<AnthropicLlmClient> _log;
    private readonly string? _apiKey;

    public AnthropicLlmClient(HttpClient http, IDbContextFactory<KopruDbContext> dbf, IOptions<AnthropicOptions> opts,
        IOptionsMonitor<DemoOptions> demo, ILogger<AnthropicLlmClient> log) : base(dbf, demo)
    {
        _http = http;
        _opts = opts.Value;
        _log = log;
        _apiKey = Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY");
        _http.Timeout = TimeSpan.FromSeconds(_opts.TimeoutSeconds);
    }

    protected override string Model => _opts.Model;
    protected override string KeyEnvVar => "ANTHROPIC_API_KEY";
    public override bool IsConfigured => !string.IsNullOrWhiteSpace(_apiKey);

    protected override Task<string> SendAsync(LlmRequest req, CancellationToken ct) => SendAsync(req, _opts.UseServerFallback, ct);

    private async Task<string> SendAsync(LlmRequest req, bool withFallback, CancellationToken ct)
    {
        var messages = new JsonArray();
        foreach (var m in req.Messages)
        {
            var content = new JsonArray();
            if (m.Image != null)
                content.Add(new JsonObject
                {
                    ["type"] = "image",
                    ["source"] = new JsonObject { ["type"] = "base64", ["media_type"] = m.Image.MediaType, ["data"] = m.Image.Base64Data },
                });
            content.Add(new JsonObject { ["type"] = "text", ["text"] = m.Text });
            messages.Add(new JsonObject { ["role"] = m.Role, ["content"] = content });
        }

        var body = new JsonObject
        {
            ["model"] = _opts.Model,
            ["max_tokens"] = req.MaxTokens ?? _opts.MaxTokens,
            ["system"] = req.System,
            ["messages"] = messages,
        };
        if (!string.IsNullOrWhiteSpace(_opts.Effort))
            body["output_config"] = new JsonObject { ["effort"] = _opts.Effort };
        if (withFallback) body["fallbacks"] = "default";

        using var msg = new HttpRequestMessage(HttpMethod.Post, _opts.BaseUrl.TrimEnd('/') + "/v1/messages")
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        msg.Headers.Add("x-api-key", _apiKey);
        msg.Headers.Add("anthropic-version", "2023-06-01");
        if (withFallback) msg.Headers.Add("anthropic-beta", "server-side-fallback-2026-07-01");
        msg.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        HttpResponseMessage resp;
        try { resp = await _http.SendAsync(msg, ct); }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException) { throw Unreachable(ex); }

        var raw = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            if (withFallback && (int)resp.StatusCode == 400 && raw.Contains("fallback", StringComparison.OrdinalIgnoreCase))
            {
                _log.LogWarning("Server-side fallback rejected; retrying without it.");
                return await SendAsync(req, false, ct);
            }
            _log.LogError("Anthropic API error {Status}: {Body}", (int)resp.StatusCode, raw);
            throw new KopruException($"Yapay zekâ servisi hata döndürdü ({(int)resp.StatusCode}).", 502);
        }

        var json = JsonNode.Parse(raw)!;
        var stop = json["stop_reason"]?.GetValue<string>();
        if (stop == "refusal")
            throw new KopruException("Yapay zekâ bu isteği yanıtlamayı reddetti.", 502);
        if (stop == "max_tokens")
            _log.LogWarning("Anthropic response hit max_tokens; output may be truncated.");

        var sb = new StringBuilder();
        foreach (var block in json["content"]!.AsArray())
            if (block?["type"]?.GetValue<string>() == "text")
                sb.Append(block["text"]!.GetValue<string>());
        return sb.ToString();
    }
}
