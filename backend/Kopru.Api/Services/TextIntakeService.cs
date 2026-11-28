using System.Text.Json;
using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Services;

public class KeyLemmasResponse { public List<string> KeyLemmas { get; set; } = new(); }

public class TextIntakeService
{
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly ILlmClient _llm;
    private readonly IMorphologyService _morph;
    private readonly Lexicon _lex;
    private readonly PromptStore _prompts;
    private readonly KopruPaths _paths;
    private readonly ILogger<TextIntakeService> _log;

    public TextIntakeService(IDbContextFactory<KopruDbContext> dbf, ILlmClient llm, IMorphologyService morph, Lexicon lex,
        PromptStore prompts, KopruPaths paths, ILogger<TextIntakeService> log)
    {
        _dbf = dbf;
        _llm = llm;
        _morph = morph;
        _lex = lex;
        _prompts = prompts;
        _paths = paths;
        _log = log;
    }

    public async Task<SourceTextDto> CreateFromTextAsync(string text, string? imagePath = null, CancellationToken ct = default)
    {
        text = (text ?? "").Trim();
        if (text.Length == 0) throw new KopruException("Metin boş olamaz.");
        if (text.Length > 6000) throw new KopruException("Metin çok uzun (en fazla 6000 karakter).");
        var keys = await KeyLemmasAsync(text, ct);
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var e = new SourceText { OriginalText = text, KeyLemmasJson = JsonSerializer.Serialize(keys), ImagePath = imagePath };
        db.SourceTexts.Add(e);
        await db.SaveChangesAsync(ct);
        return new SourceTextDto(e.Id, e.OriginalText, keys);
    }

    public async Task<SourceTextDto> CreateFromImageAsync(byte[] bytes, string mediaType, CancellationToken ct = default)
    {
        if (bytes.Length == 0) throw new KopruException("Görsel boş.");
        if (bytes.Length > 5 * 1024 * 1024) throw new KopruException("Görsel en fazla 5 MB olabilir.");
        mediaType = mediaType switch
        {
            "image/png" or "image/webp" or "image/gif" => mediaType,
            _ => "image/jpeg",
        };
        Directory.CreateDirectory(_paths.Uploads);
        var ext = mediaType.Split('/')[1];
        var path = Path.Combine(_paths.Uploads, $"{DateTime.UtcNow:yyyyMMddHHmmss}_{Guid.NewGuid():N}.{ext}");
        await File.WriteAllBytesAsync(path, bytes, ct);

        var req = new LlmRequest("Sen Türkçe ders kitabı sayfalarından metin çıkaran bir OCR asistanısın.",
            new[] { new LlmMessage("user", _prompts.Ocr, new LlmImage(mediaType, Convert.ToBase64String(bytes))) });
        var text = (await _llm.CompleteAsync(req, ct)).Trim();
        text = System.Text.RegularExpressions.Regex.Replace(text, @"^```[a-zA-Z]*\s*|\s*```$", "").Trim();
        return await CreateFromTextAsync(text, path, ct);
    }

    public async Task<SourceTextDto> UpdateAsync(int id, string text, CancellationToken ct = default)
    {
        text = (text ?? "").Trim();
        if (text.Length == 0) throw new KopruException("Metin boş olamaz.");
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var e = await db.SourceTexts.FindAsync(new object[] { id }, ct) ?? throw new KopruException("Metin bulunamadı.", 404);
        List<string> keys = e.OriginalText == text ? JsonSerializer.Deserialize<List<string>>(e.KeyLemmasJson) ?? new() : await KeyLemmasAsync(text, ct);
        e.OriginalText = text;
        e.KeyLemmasJson = JsonSerializer.Serialize(keys);
        await db.SaveChangesAsync(ct);
        return new SourceTextDto(e.Id, e.OriginalText, keys);
    }

    public static SourceTextDto ToDto(SourceText e) =>
        new(e.Id, e.OriginalText, JsonSerializer.Deserialize<List<string>>(e.KeyLemmasJson) ?? new());

    private async Task<List<string>> KeyLemmasAsync(string text, CancellationToken ct)
    {
        var proper = TurkishTokenizer.ProperNouns(text);
        try
        {
            var res = await _llm.CompleteJsonAsync<KeyLemmasResponse>(
                new LlmRequest("Sen bir Türkçe dil uzmanısın.", new[] { new LlmMessage("user", _prompts.KeyLemmas + "\n\nMetin:\n" + text) }), ct);
            var keys = res.KeyLemmas.Select(k => Tr.Lower(k.Trim())).Where(k => k.Length > 0 && !proper.Contains(k) && !_lex.IsStopword(k))
                .Distinct().Take(6).ToList();
            if (keys.Count > 0) return keys;
        }
        catch (Exception ex)
        {
            _log.LogWarning("Key lemma extraction via LLM failed ({Msg}); using heuristic.", ex.Message);
        }
        // Heuristic fallback: rarest (highest band) content lemmas from the seed list.
        var tokens = TurkishTokenizer.Tokenize(text).Where(t => t.IsWord && !t.IsProperNoun).ToList();
        var lemmas = await _morph.LemmatizeAsync(tokens.Select(t => t.Lower), ct);
        return tokens.Select(t => lemmas.GetValueOrDefault(t.Lower, t.Lower)).Where(l => !_lex.IsStopword(l)).Distinct()
            .OrderByDescending(l => _lex.ByLemma.ContainsKey(l) ? _lex.BandOf(l) : 0).Take(5).ToList();
    }
}
