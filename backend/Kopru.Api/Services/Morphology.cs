using System.Collections.Concurrent;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Services;

public interface IMorphologyService
{
    /// <summary>Maps each (lowercased) surface form to a lemma.</summary>
    Task<Dictionary<string, string>> LemmatizeAsync(IEnumerable<string> words, CancellationToken ct = default);
}

public record MorphResult(string Word, string Lemma, List<string>? Candidates);
public record MorphResponse(List<MorphResult> Results);

/// <summary>Picks the best candidate: one present in the seed lexicon, then a stopword, else the first.</summary>
public static class LemmaChooser
{
    public static string Choose(string word, IReadOnlyList<string>? candidates, Lexicon lex)
    {
        var cands = (candidates ?? Array.Empty<string>()).Select(Tr.NormalizeLemma).Where(c => c.Length > 0).Distinct().ToList();
        if (cands.Count == 0) return word;
        if (lex.ByLemma.ContainsKey(word) || lex.IsStopword(word)) return word;
        return cands.FirstOrDefault(c => lex.ByLemma.ContainsKey(c))
               ?? cands.FirstOrDefault(lex.IsStopword)
               ?? cands[0];
    }
}

public class ZeyrekMorphologyService
{
    private readonly HttpClient _http;
    private readonly Lexicon _lex;

    public ZeyrekMorphologyService(HttpClient http, IOptions<MorphOptions> opts, Lexicon lex)
    {
        _http = http;
        _http.BaseAddress = new Uri(opts.Value.BaseUrl.TrimEnd('/') + "/");
        _http.Timeout = TimeSpan.FromSeconds(Math.Max(opts.Value.TimeoutSeconds, 1) * 4);
        _lex = lex;
    }

    public async Task<bool> HealthAsync(CancellationToken ct = default)
    {
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            cts.CancelAfter(TimeSpan.FromSeconds(2));
            var r = await _http.GetAsync("health", cts.Token);
            return r.IsSuccessStatusCode;
        }
        catch { return false; }
    }

    public async Task<Dictionary<string, string>> LemmatizeAsync(IReadOnlyList<string> words, CancellationToken ct)
    {
        var resp = await _http.PostAsJsonAsync("lemmatize", new { words }, ct);
        resp.EnsureSuccessStatusCode();
        var body = await resp.Content.ReadFromJsonAsync<MorphResponse>(LlmJson.Options, ct)
                   ?? throw new InvalidOperationException("empty morph response");
        var map = new Dictionary<string, string>();
        foreach (var r in body.Results)
        {
            var w = Tr.Lower(r.Word);
            var cands = new List<string>();
            if (!string.IsNullOrWhiteSpace(r.Lemma)) cands.Add(r.Lemma);
            if (r.Candidates != null) cands.AddRange(r.Candidates);
            map[w] = LemmaChooser.Choose(w, cands.Distinct().ToList(), _lex);
        }
        return map;
    }
}

public class LlmMorphologyService
{
    private readonly ILlmClient _llm;
    private readonly Lexicon _lex;

    public LlmMorphologyService(ILlmClient llm, Lexicon lex)
    {
        _llm = llm;
        _lex = lex;
    }

    public async Task<Dictionary<string, string>> LemmatizeAsync(IReadOnlyList<string> words, CancellationToken ct)
    {
        var sorted = words.Distinct().OrderBy(w => w, StringComparer.Ordinal).ToList();
        var req = new LlmRequest(
            "Sen bir Türkçe morfoloji uzmanısın. Her kelimenin kökünü (sözlük biçimini) ver. Fiilleri mastar halinde yaz (gitti → gitmek, okumayı → okumak). " +
            "İsimlerin eklerini at (kütüphanesine → kütüphane, raflarda → raf). Sadece {\"kelime\": \"kök\"} biçiminde geçerli JSON döndür.",
            new[] { new LlmMessage("user", JsonSerializer.Serialize(sorted, new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping })) });
        var res = await _llm.CompleteJsonAsync<Dictionary<string, string>>(req, ct);
        var map = new Dictionary<string, string>();
        foreach (var w in sorted)
        {
            res.TryGetValue(w, out var lemma);
            map[w] = LemmaChooser.Choose(w, lemma == null ? null : new[] { lemma }, _lex);
        }
        return map;
    }
}

/// <summary>Zeyrek first, LLM fallback when the morph service is unreachable; results are memoized per surface form.</summary>
public class CompositeMorphologyService : IMorphologyService
{
    private static readonly ConcurrentDictionary<string, string> Memo = new();
    private readonly ZeyrekMorphologyService _zeyrek;
    private readonly LlmMorphologyService _llm;
    private readonly Lexicon _lex;
    private readonly ILogger<CompositeMorphologyService> _log;
    private static DateTime _zeyrekDownUntil = DateTime.MinValue;

    public CompositeMorphologyService(ZeyrekMorphologyService zeyrek, LlmMorphologyService llm, Lexicon lex, ILogger<CompositeMorphologyService> log)
    {
        _zeyrek = zeyrek;
        _llm = llm;
        _lex = lex;
        _log = log;
    }

    public static void ClearMemo() => Memo.Clear();

    public async Task<Dictionary<string, string>> LemmatizeAsync(IEnumerable<string> words, CancellationToken ct = default)
    {
        var all = words.Select(Tr.Lower).Distinct().ToList();
        var result = new Dictionary<string, string>();
        var missing = new List<string>();
        foreach (var w in all)
        {
            if (_lex.IsStopword(w) || _lex.ByLemma.ContainsKey(w)) result[w] = w;
            else if (Memo.TryGetValue(w, out var l)) result[w] = l;
            else missing.Add(w);
        }
        if (missing.Count == 0) return result;

        Dictionary<string, string>? fresh = null;
        if (DateTime.UtcNow >= _zeyrekDownUntil)
        {
            try { fresh = await _zeyrek.LemmatizeAsync(missing, ct); }
            catch (Exception ex)
            {
                _log.LogWarning("Morph service unavailable ({Msg}); falling back to LLM lemmatizer.", ex.Message);
                _zeyrekDownUntil = DateTime.UtcNow.AddSeconds(30);
            }
        }
        bool reliable = true;
        if (fresh == null)
        {
            try { fresh = await _llm.LemmatizeAsync(missing, ct); }
            catch (Exception ex)
            {
                _log.LogError("LLM lemmatizer failed too ({Msg}); using surface forms.", ex.Message);
                fresh = missing.ToDictionary(w => w, w => w);
                reliable = false;
            }
        }
        foreach (var w in missing)
        {
            var lemma = fresh.TryGetValue(w, out var l) && !string.IsNullOrWhiteSpace(l) ? Tr.Lower(l) : w;
            result[w] = lemma;
            if (reliable) Memo[w] = lemma;
        }
        return result;
    }
}
