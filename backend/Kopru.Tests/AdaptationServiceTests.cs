using System.Text.Json;
using Kopru.Api.Models;
using Kopru.Api.Services;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kopru.Tests;

public class AdaptationServiceTests
{
    private static string Json(string title, string[] sentences, string? newWord = null) => JsonSerializer.Serialize(new
    {
        title,
        sentences,
        newWords = newWord == null ? Array.Empty<object>() : new object[] { new { surface = newWord, lemma = newWord, glossEn = "x" } },
        questions = new[]
        {
            new { question = "Ayşe nereye gitti?", targetLemma = "okul", correctLemma = "okul",
                  options = new[] { new { lemma = "okul", label = "okul", glossEn = "school" }, new { lemma = "ev", label = "ev", glossEn = "house" } } },
        },
    });

    private static async Task<(AdaptationService svc, InMemoryDbFactory dbf, Student s, SourceText src)> Setup(QueueLlm llm, int maxRetries = 3)
    {
        var lex = TestLexicon.Create();
        var dbf = new InMemoryDbFactory();
        var s = new Student { Id = 1, Name = "Ali", ReadingLevelBand = 1 };
        var src = new SourceText { Id = 1, OriginalText = "Ayşe kütüphaneye gitti.", KeyLemmasJson = "[\"kütüphane\"]" };
        await using (var db = dbf.CreateDbContext())
        {
            db.Students.Add(s);
            db.SourceTexts.Add(src);
            foreach (var l in new[] { "ev", "kitap", "gitmek", "okul", "top", "su" })
                db.StudentWords.Add(KnowledgeService.Make(1, l, 0.75, WordSource.Placement));
            await db.SaveChangesAsync();
        }
        var morph = new FakeMorphology(new() { ["gitti"] = "gitmek", ["okula"] = "okul", ["kütüphaneye"] = "kütüphane", ["rafa"] = "raf", ["evde"] = "ev" });
        var opts = new AdaptationOptions { MaxNewRatio = 0.10, MaxRetries = maxRetries, MaxNewWords = 5, KnownThreshold = 0.7 };
        var knowledge = new KnowledgeService(lex, Opt.Of(opts));
        var svc = new AdaptationService(dbf, llm, morph, new FakePictograms(), new FakeSigns(), lex, knowledge,
            new PromptStore(Path.Combine(AppContext.BaseDirectory, "Prompts")), Opt.Of(opts), NullLogger<AdaptationService>.Instance);
        return (svc, dbf, s, src);
    }

    [Fact]
    public async Task Rewrites_when_ratio_exceeds_threshold_and_keeps_passing_attempt()
    {
        // 1st: 2 unknown (kütüphane, raf) / 6 words = 33% → rewrite. 2nd: 1 unknown / 11 words ≈ 9% → pass.
        var llm = new QueueLlm(
            Json("İlk", new[] { "Ayşe kütüphaneye gitti.", "Kitap rafa." }),
            Json("İkinci", new[] { "Ayşe bir ev ve okul ile kitap gitti.", "Ayşe kütüphaneye gitti." }, "kütüphane"));
        var (svc, dbf, s, src) = await Setup(llm);

        var dto = await svc.AdaptForStudentAsync(src, s);

        Assert.Equal(2, llm.Requests.Count);
        Assert.Contains("kütüphane", llm.Requests[1].Messages.Last().Text);
        Assert.Contains("raf", llm.Requests[1].Messages.Last().Text);
        Assert.Equal("İkinci", dto.Title);
        Assert.True(dto.PassedValidation);
        Assert.Equal(2, dto.Attempts);
        Assert.True(dto.NewWordRatio <= 0.10);
        Assert.Equal(new[] { "kütüphane" }, dto.NewWords.Select(n => n.Lemma));
        Assert.Contains(dto.Sentences.SelectMany(x => x.Tokens), t => t.Text == "kütüphaneye" && t.IsNew && t.PictogramUrl != null);
        Assert.Contains(dto.Sentences.SelectMany(x => x.Tokens), t => t.Text == "Ayşe" && t.IsProperNoun && !t.IsNew);
        // question normalized to 4 options containing the correct answer
        Assert.Equal(4, dto.Questions[0].Options.Count);
        Assert.Contains(dto.Questions[0].Options, o => o.Lemma == "okul");

        await using var db = dbf.CreateDbContext();
        var saved = db.AdaptedTexts.Single();
        Assert.True(saved.PassedValidation);
        Assert.Contains("\"correctLemma\":\"okul\"", saved.ContentJson);
    }

    [Fact]
    public async Task Keeps_lowest_ratio_attempt_and_flags_failure_after_max_retries()
    {
        var llm = new QueueLlm(
            Json("A", new[] { "Kütüphaneye rafa ödünç." }),               // 3/3 = 100%
            Json("B", new[] { "Ayşe kütüphaneye gitti ve rafa." }),        // 2/5 = 40%  ← best
            Json("C", new[] { "Kütüphaneye rafa gitti." }));               // 2/3 = 67%
        var (svc, _, s, src) = await Setup(llm);

        var dto = await svc.AdaptForStudentAsync(src, s);

        Assert.Equal(3, llm.Requests.Count);
        Assert.Equal("B", dto.Title);
        Assert.False(dto.PassedValidation);
        Assert.Equal(3, dto.Attempts);
        Assert.Equal(0.4, dto.NewWordRatio, 3);
    }

    [Fact]
    public async Task Unlisted_unknown_lemmas_are_added_to_new_words()
    {
        var llm = new QueueLlm(Json("T", new[] { "Ayşe ev ve okul ile kitap ve su ve top ve raf gördü." }));
        var (svc, _, s, src) = await Setup(llm, maxRetries: 1);
        var dto = await svc.AdaptForStudentAsync(src, s);
        // "raf" and "gördü" are not in the LLM's newWords list but are unknown → auto-added
        Assert.Contains(dto.NewWords, n => n.Lemma == "raf");
        Assert.Contains(dto.NewWords, n => n.Lemma == "gördü");
    }

    [Fact]
    public async Task Fenced_json_is_parsed()
    {
        var llm = new QueueLlm("```json\n" + Json("Fenced", new[] { "Ayşe okula gitti." }) + "\n```");
        var (svc, _, s, src) = await Setup(llm);
        var dto = await svc.AdaptForStudentAsync(src, s);
        Assert.Equal("Fenced", dto.Title);
        Assert.Equal(0, dto.NewWordRatio);
    }
}
