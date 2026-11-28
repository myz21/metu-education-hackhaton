using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Services;

// ---- LLM response shape (spec 4.8) ----
public class LlmNewWord { public string Surface { get; set; } = ""; public string Lemma { get; set; } = ""; public string? GlossEn { get; set; } }
public class LlmOption { public string Lemma { get; set; } = ""; public string Label { get; set; } = ""; public string? GlossEn { get; set; } }
public class LlmQuestion
{
    public string Question { get; set; } = "";
    public string TargetLemma { get; set; } = "";
    public string CorrectLemma { get; set; } = "";
    public List<LlmOption> Options { get; set; } = new();
}
public class LlmAdaptation
{
    public string Title { get; set; } = "";
    public List<string> Sentences { get; set; } = new();
    public List<LlmNewWord> NewWords { get; set; } = new();
    public List<LlmQuestion> Questions { get; set; } = new();
}

public record RatioResult(double Ratio, int TotalWords, int UnknownTokens, List<string> UnknownLemmas);

/// <summary>New-word ratio (spec 4.8 step 3). Pure — lemmas are resolved beforehand.</summary>
public static class RatioCalculator
{
    public static RatioResult Compute(IEnumerable<Token> tokens, IReadOnlyDictionary<string, string> lemmaOf,
        ISet<string> known, Lexicon lex)
    {
        int total = 0, unknown = 0;
        var unknownLemmas = new List<string>();
        foreach (var t in tokens.Where(t => t.IsWord))
        {
            total++;
            if (t.IsProperNoun) continue;
            var lemma = lemmaOf.TryGetValue(t.Lower, out var l) ? l : t.Lower;
            if (lex.IsStopword(lemma) || lex.IsStopword(t.Lower) || known.Contains(lemma)) continue;
            unknown++;
            if (!unknownLemmas.Contains(lemma)) unknownLemmas.Add(lemma);
        }
        return new RatioResult(total == 0 ? 0 : (double)unknown / total, total, unknown, unknownLemmas);
    }
}

public class AdaptationService
{
    private static readonly JsonSerializerOptions EchoJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly ILlmClient _llm;
    private readonly IMorphologyService _morph;
    private readonly IPictogramService _pictos;
    private readonly ISignLibrary _signs;
    private readonly Lexicon _lex;
    private readonly KnowledgeService _knowledge;
    private readonly PromptStore _prompts;
    private readonly AdaptationOptions _opts;
    private readonly ILogger<AdaptationService> _log;

    public AdaptationService(IDbContextFactory<KopruDbContext> dbf, ILlmClient llm, IMorphologyService morph, IPictogramService pictos,
        ISignLibrary signs, Lexicon lex, KnowledgeService knowledge, PromptStore prompts, IOptions<AdaptationOptions> opts,
        ILogger<AdaptationService> log)
    {
        _dbf = dbf;
        _llm = llm;
        _morph = morph;
        _pictos = pictos;
        _signs = signs;
        _lex = lex;
        _knowledge = knowledge;
        _prompts = prompts;
        _opts = opts.Value;
        _log = log;
    }

    public async Task<List<AdaptedTextDto>> AdaptAsync(int sourceTextId, IReadOnlyList<int> studentIds, CancellationToken ct = default)
    {
        SourceText source;
        List<Student> students;
        await using (var db = await _dbf.CreateDbContextAsync(ct))
        {
            source = await db.SourceTexts.FindAsync(new object[] { sourceTextId }, ct) ?? throw new KopruException("Metin bulunamadı.", 404);
            students = await db.Students.Where(s => studentIds.Contains(s.Id)).ToListAsync(ct);
        }
        if (students.Count == 0) throw new KopruException("En az bir öğrenci seçin.");
        var ordered = studentIds.Select(id => students.FirstOrDefault(s => s.Id == id)).Where(s => s != null).Cast<Student>().ToList();
        var results = await Task.WhenAll(ordered.Select(s => AdaptForStudentAsync(source, s, ct)));
        return results.ToList();
    }

    private record Attempt(LlmAdaptation Output, List<List<Token>> Tokens, Dictionary<string, string> Lemmas, RatioResult Ratio);

    public async Task<AdaptedTextDto> AdaptForStudentAsync(SourceText source, Student student, CancellationToken ct = default)
    {
        HashSet<string> known;
        await using (var db = await _dbf.CreateDbContextAsync(ct))
            known = await _knowledge.KnownLemmasAsync(db, student.Id);

        var keyLemmas = JsonSerializer.Deserialize<List<string>>(source.KeyLemmasJson) ?? new();
        var properNouns = TurkishTokenizer.ProperNouns(source.OriginalText);
        var sourceCapitalized = TurkishTokenizer.Tokenize(source.OriginalText)
            .Where(t => t.IsWord && char.IsUpper(t.Text[0])).Select(t => t.Lower).ToHashSet();

        // 1. Context: up to 400 known lemmas in band order (deterministic → stable cache keys).
        var knownList = known.Where(l => !_lex.IsStopword(l))
            .OrderBy(l => _lex.BandOf(l)).ThenBy(l => l, StringComparer.Ordinal).Take(400).ToList();
        var system = _prompts.AdaptationSystem(_opts.MaxNewWords);
        var user = BuildUserMessage(source.OriginalText, student, knownList, keyLemmas);
        var messages = new List<LlmMessage> { new("user", user) };

        Attempt? best = null;
        int attempts = 0;
        int maxAttempts = Math.Max(1, _opts.MaxRetries);
        while (attempts < maxAttempts)
        {
            attempts++;
            var output = await _llm.CompleteJsonAsync<LlmAdaptation>(new LlmRequest(system, messages), ct);
            Sanitize(output);
            var attempt = await EvaluateAsync(output, known, properNouns, sourceCapitalized, ct);
            _log.LogInformation("Adapt {Student} attempt {N}: ratio {Ratio:P1}, new {New}", student.Name, attempts,
                attempt.Ratio.Ratio, string.Join(",", attempt.Ratio.UnknownLemmas));
            if (best == null || IsBetter(attempt.Ratio, best.Ratio)) best = attempt;
            if (Passes(attempt.Ratio)) break;
            if (attempts >= maxAttempts) break;

            // 4. Ask for a rewrite with concrete feedback.
            messages.Add(new LlmMessage("assistant", JsonSerializer.Serialize(output, EchoJson)));
            // Keep at most the 2 most important key lemmas (LLM returns them in importance order); replace the rest.
            var keep = keyLemmas.Where(k => attempt.Ratio.UnknownLemmas.Contains(k)).Take(2).ToList();
            var replace = attempt.Ratio.UnknownLemmas.Where(l => !keep.Contains(l)).ToList();
            int allowed = (int)Math.Floor(attempt.Ratio.TotalWords * _opts.MaxNewRatio);
            var feedback = new StringBuilder();
            feedback.Append($"Metninde {attempt.Ratio.TotalWords} kelime var ve bunların {attempt.Ratio.UnknownTokens} tanesi öğrenci için yeni " +
                            $"(oran %{attempt.Ratio.Ratio * 100:0}, sınır %{_opts.MaxNewRatio * 100:0}). Bu uzunlukta en fazla {allowed} yeni kelime geçebilir; aynı kelimenin tekrarları da sayılır. ");
            if (replace.Count > 0) feedback.Append($"Bunları bilinen kelimelerle değiştir: [{string.Join(", ", replace)}]. ");
            if (keep.Count > 0)
                feedback.Append($"Şu anahtar kelimeleri tutabilirsin ama her birini en fazla 2 kez kullan, tekrar yerine \"orası/burada\" de: [{string.Join(", ", keep)}]. ");
            feedback.Append("Bilinen kelimelerle ek kısa cümleler yazmak oranı düşürür. Ana olayı, yeri ve özel isimleri koru. Aynı JSON şemasıyla, sadece JSON döndür.");
            messages.Add(new LlmMessage("user", feedback.ToString()));
        }

        var passed = Passes(best!.Ratio);
        var content = await EnrichAsync(best, student, ct);

        var entity = new AdaptedText
        {
            SourceTextId = source.Id,
            StudentId = student.Id,
            ContentJson = JsonSerializer.Serialize(content, EchoJson),
            NewWordRatio = Math.Round(best.Ratio.Ratio, 4),
            Attempts = attempts,
            PassedValidation = passed,
        };
        await using (var db = await _dbf.CreateDbContextAsync(ct))
        {
            db.AdaptedTexts.Add(entity);
            await db.SaveChangesAsync(ct);
        }
        return ToDto(entity, student, content);
    }

    private bool Passes(RatioResult r) => r.Ratio <= _opts.MaxNewRatio + 1e-9 && r.UnknownLemmas.Count <= _opts.MaxNewWords;

    private bool IsBetter(RatioResult a, RatioResult b)
    {
        bool pa = Passes(a), pb = Passes(b);
        if (pa != pb) return pa;
        if (Math.Abs(a.Ratio - b.Ratio) > 1e-9) return a.Ratio < b.Ratio;
        return a.UnknownLemmas.Count < b.UnknownLemmas.Count;
    }

    private static void Sanitize(LlmAdaptation o)
    {
        o.Sentences = (o.Sentences ?? new()).Select(s => s?.Trim() ?? "").Where(s => s.Length > 0).ToList();
        if (o.Sentences.Count == 0) throw new KopruException("Yapay zekâ boş bir metin döndürdü.", 502);
        o.NewWords ??= new();
        o.Questions ??= new();
        o.Title = string.IsNullOrWhiteSpace(o.Title) ? "Okuma metni" : o.Title.Trim();
    }

    private async Task<Attempt> EvaluateAsync(LlmAdaptation output, ISet<string> known, ISet<string> properNouns,
        ISet<string> sourceCapitalized, CancellationToken ct)
    {
        var tokenized = output.Sentences.Select(s =>
        {
            var toks = TurkishTokenizer.Tokenize(s);
            TurkishTokenizer.ApplyProperNouns(toks, properNouns);
            return toks;
        }).ToList();
        // Proper nouns seen anywhere in the adapted text apply everywhere in it.
        var adaptedProper = tokenized.SelectMany(t => t).Where(t => t.IsWord && t.IsProperNoun).Select(t => t.Lower).ToHashSet();
        foreach (var toks in tokenized) TurkishTokenizer.ApplyProperNouns(toks, adaptedProper);

        var words = tokenized.SelectMany(t => t).Where(t => t.IsWord && !t.IsProperNoun).Select(t => t.Lower).Distinct().ToList();
        var lemmas = await _morph.LemmatizeAsync(words, ct);

        // Names that only ever occur sentence-initially ("Ayşe kütüphaneye gitti."): capitalized in the source too,
        // unknown to the lexicon, and left unchanged by the lemmatizer → proper noun.
        foreach (var t in tokenized.SelectMany(t => t).Where(t => t.IsWord && !t.IsProperNoun && t.IsSentenceStart && char.IsUpper(t.Text[0])))
        {
            var lemma = lemmas.GetValueOrDefault(t.Lower, t.Lower);
            if (sourceCapitalized.Contains(t.Lower) && lemma == t.Lower && !_lex.ByLemma.ContainsKey(lemma) && !_lex.IsStopword(lemma) && !known.Contains(lemma))
                t.IsProperNoun = true;
        }
        var ratio = RatioCalculator.Compute(tokenized.SelectMany(t => t), lemmas, known, _lex);
        return new Attempt(output, tokenized, lemmas, ratio);
    }

    private string BuildUserMessage(string original, Student s, List<string> knownList, List<string> keyLemmas)
    {
        var sb = new StringBuilder();
        sb.AppendLine("Orijinal metin:").AppendLine(original).AppendLine();
        sb.AppendLine($"Öğrenci seviyesi: {s.ReadingLevelBand} (1–6)");
        sb.AppendLine($"İlgi alanı: {(string.IsNullOrWhiteSpace(s.Interest) ? "yok" : s.Interest)}");
        sb.AppendLine($"Bilinen kelimeler ({knownList.Count}): {string.Join(", ", knownList)}");
        sb.AppendLine($"Tercih edilen yeni kelimeler: {string.Join(", ", keyLemmas)}");
        sb.AppendLine($"Yeni kelime oranı en fazla %{_opts.MaxNewRatio * 100:0} olmalı (yeni kelime tokenı / toplam kelime tokenı).");
        return sb.ToString();
    }

    private async Task<AdaptedContent> EnrichAsync(Attempt best, Student student, CancellationToken ct)
    {
        var unknown = best.Ratio.UnknownLemmas.ToHashSet();
        var llmGloss = best.Output.NewWords.Where(n => !string.IsNullOrWhiteSpace(n.Lemma))
            .GroupBy(n => Tr.Lower(n.Lemma.Trim())).ToDictionary(g => g.Key, g => g.First().GlossEn);
        var optionGloss = best.Output.Questions.SelectMany(q => q.Options ?? new())
            .Where(o => !string.IsNullOrWhiteSpace(o.Lemma))
            .GroupBy(o => Tr.Lower(o.Lemma.Trim())).ToDictionary(g => g.Key, g => g.First().GlossEn);
        string? Gloss(string lemma) => _lex.Gloss(lemma)
            ?? (llmGloss.TryGetValue(lemma, out var g) && !string.IsNullOrWhiteSpace(g) ? g : null)
            ?? (optionGloss.TryGetValue(lemma, out var og) ? og : null);

        // Questions: normalize, guarantee 4 options including the correct one.
        var questions = best.Output.Questions.Take(3).Select(q => NormalizeQuestion(q, student)).ToList();

        // Pictograms for every content token + question options.
        var pictoItems = new List<(string, string?)>();
        foreach (var t in best.Tokens.SelectMany(x => x).Where(t => t.IsWord && !t.IsProperNoun))
        {
            var lemma = LemmaOf(best, t);
            if (!_lex.IsStopword(lemma)) pictoItems.Add((lemma, Gloss(lemma)));
        }
        foreach (var o in questions.SelectMany(q => q.Options)) pictoItems.Add((o.Lemma, o.GlossEn ?? Gloss(o.Lemma)));
        var pictos = await _pictos.GetUrlsAsync(pictoItems, ct);
        var withTemplates = await _signs.LemmasWithTemplatesAsync(ct);

        var content = new AdaptedContent { Title = best.Output.Title, Questions = questions };
        foreach (var o in questions.SelectMany(q => q.Options)) o.PictogramUrl = pictos.GetValueOrDefault(o.Lemma);

        foreach (var toks in best.Tokens)
        {
            var sentence = new SentenceDto();
            foreach (var t in toks)
            {
                if (!t.IsWord)
                {
                    sentence.Tokens.Add(new TokenDto { Text = t.Text, IsWord = false });
                    continue;
                }
                var lemma = t.IsProperNoun ? t.Lower : LemmaOf(best, t);
                var isStop = !t.IsProperNoun && _lex.IsStopword(lemma);
                var isNew = !t.IsProperNoun && unknown.Contains(lemma);
                sentence.Tokens.Add(new TokenDto
                {
                    Text = t.Text,
                    Lemma = lemma,
                    IsWord = true,
                    IsProperNoun = t.IsProperNoun,
                    IsStopword = isStop,
                    IsNew = isNew,
                    PictogramUrl = t.IsProperNoun || isStop ? null : pictos.GetValueOrDefault(lemma),
                    SignVideoUrl = isNew ? _signs.VideoUrl(lemma) : null,
                });
            }
            content.Sentences.Add(sentence);
        }

        foreach (var lemma in best.Ratio.UnknownLemmas)
        {
            var surface = content.Sentences.SelectMany(s => s.Tokens).First(t => t.IsWord && t.Lemma == lemma && t.IsNew).Text;
            content.NewWords.Add(new NewWordDto
            {
                Lemma = lemma,
                Surface = surface,
                GlossEn = Gloss(lemma),
                PictogramUrl = pictos.GetValueOrDefault(lemma),
                SignVideoUrl = _signs.VideoUrl(lemma),
                HasSignTemplate = withTemplates.Contains(lemma),
            });
        }
        return content;
    }

    private static string LemmaOf(Attempt a, Token t) => a.Lemmas.TryGetValue(t.Lower, out var l) ? l : t.Lower;

    private StoredQuestion NormalizeQuestion(LlmQuestion q, Student student)
    {
        var options = (q.Options ?? new())
            .Where(o => !string.IsNullOrWhiteSpace(o.Lemma))
            .Select(o => new OptionDto
            {
                Lemma = Tr.Lower(o.Lemma.Trim()),
                Label = string.IsNullOrWhiteSpace(o.Label) ? o.Lemma.Trim() : o.Label.Trim(),
                GlossEn = o.GlossEn ?? _lex.Gloss(Tr.Lower(o.Lemma.Trim())),
            })
            .GroupBy(o => o.Lemma).Select(g => g.First()).Take(4).ToList();

        var correct = Tr.Lower((q.CorrectLemma ?? "").Trim());
        if (correct.Length == 0 && options.Count > 0) correct = options[0].Lemma;
        if (!options.Any(o => o.Lemma == correct))
        {
            var opt = new OptionDto { Lemma = correct, Label = q.CorrectLemma?.Trim() ?? correct, GlossEn = _lex.Gloss(correct) };
            if (options.Count >= 4) options[3] = opt; else options.Add(opt);
        }
        // Pad with concrete words the student knows (deterministic).
        foreach (var w in _lex.Words.Where(w => w.IsConcrete && w.Band <= Math.Max(1, student.ReadingLevelBand)))
        {
            if (options.Count >= 4) break;
            if (options.Any(o => o.Lemma == w.Lemma)) continue;
            options.Add(new OptionDto { Lemma = w.Lemma, Label = w.Lemma, GlossEn = w.GlossEn });
        }
        // Stable shuffle so the correct answer isn't always in the same slot.
        var seed = Fnv(q.Question ?? "") % 4; // string.GetHashCode is randomized per process; FNV is stable
        options = options.OrderBy(o => (Fnv(o.Lemma) + seed) % 97).ToList();

        return new StoredQuestion
        {
            Question = q.Question?.Trim() ?? "",
            TargetLemma = Tr.Lower((q.TargetLemma ?? correct).Trim()),
            CorrectLemma = correct,
            Options = options,
        };
    }

    private static int Fnv(string s)
    {
        unchecked
        {
            uint h = 2166136261;
            foreach (var c in s) { h ^= c; h *= 16777619; }
            return (int)(h % 1000003);
        }
    }

    public static AdaptedTextDto ToDto(AdaptedText e, Student s, AdaptedContent c) => new()
    {
        Id = e.Id,
        SourceTextId = e.SourceTextId,
        StudentId = s.Id,
        StudentName = s.Name,
        ReadingLevelBand = s.ReadingLevelBand,
        Interest = s.Interest,
        Title = c.Title,
        NewWordRatio = e.NewWordRatio,
        Attempts = e.Attempts,
        PassedValidation = e.PassedValidation,
        CreatedAt = e.CreatedAt,
        Sentences = c.Sentences,
        NewWords = c.NewWords,
        Questions = c.Questions.Select(q => new QuestionDto { Question = q.Question, TargetLemma = q.TargetLemma, Options = q.Options }).ToList(),
    };

    public static AdaptedContent ReadContent(AdaptedText e) =>
        JsonSerializer.Deserialize<AdaptedContent>(e.ContentJson, LlmJson.Options) ?? new AdaptedContent();
}
