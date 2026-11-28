using Kopru.Api.Data;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Services;

public enum KnowledgeEvent
{
    Tap,
    QuestionCorrect,
    QuestionWrong,
    SignAccepted,
    SignRejected,
    PlacementCorrect,
    PlacementWrong,
}

/// <summary>Probabilistic per-word knowledge model (spec 4.5).</summary>
public class KnowledgeService
{
    public const double DefaultUnseenP = 0.2;
    private readonly Lexicon _lexicon;
    private readonly AdaptationOptions _opts;

    public KnowledgeService(Lexicon lexicon, IOptions<AdaptationOptions> opts)
    {
        _lexicon = lexicon;
        _opts = opts.Value;
    }

    public static WordStatus StatusFor(double p, int successCount) =>
        p < 0.5 ? WordStatus.New : (p >= 0.85 && successCount >= 2 ? WordStatus.Learned : WordStatus.Learning);

    /// <summary>Pure update rule; mutates the given record.</summary>
    public static void Apply(StudentWord sw, KnowledgeEvent ev, DateTime now)
    {
        switch (ev)
        {
            case KnowledgeEvent.Tap: sw.PKnown = Math.Min(sw.PKnown, 0.3); break;
            case KnowledgeEvent.QuestionCorrect: sw.PKnown = Math.Min(sw.PKnown + 0.1, 0.95); break;
            case KnowledgeEvent.QuestionWrong: sw.PKnown = Math.Max(sw.PKnown - 0.15, 0.05); break;
            case KnowledgeEvent.SignAccepted: sw.PKnown = Math.Max(sw.PKnown, 0.9); sw.SuccessCount++; break;
            case KnowledgeEvent.SignRejected: sw.PKnown = Math.Min(sw.PKnown, 0.4); sw.FailCount++; break;
            case KnowledgeEvent.PlacementCorrect: sw.PKnown = 0.9; break;
            case KnowledgeEvent.PlacementWrong: sw.PKnown = 0.1; break;
        }
        if (ev is KnowledgeEvent.QuestionWrong or KnowledgeEvent.PlacementWrong) sw.FailCount++;
        if (ev is KnowledgeEvent.QuestionCorrect or KnowledgeEvent.PlacementCorrect) sw.SuccessCount++;
        sw.SeenCount++;
        sw.LastSeenAt = now;
        sw.Source = ev is KnowledgeEvent.PlacementCorrect or KnowledgeEvent.PlacementWrong ? WordSource.Placement : WordSource.Interaction;
        sw.Status = StatusFor(sw.PKnown, sw.SuccessCount);
    }

    /// <summary>Seed records from the teacher-chosen level: band ≤ level → p = 0.7.</summary>
    public List<StudentWord> SeedFromLevel(int studentId, int level) =>
        _lexicon.Words.Where(w => w.Band <= level)
            .Select(w => Make(studentId, w.Lemma, 0.7, WordSource.Seed)).ToList();

    /// <summary>Placement inference: untested words below/at highest passed band → 0.75, above → 0.2.</summary>
    public static void ApplyPlacementInference(Dictionary<string, StudentWord> existing, IEnumerable<SeedWord> words,
        ISet<string> tested, int highestPassedBand, int studentId)
    {
        foreach (var w in words)
        {
            if (tested.Contains(w.Lemma)) continue;
            var p = w.Band <= highestPassedBand ? 0.75 : 0.2;
            if (!existing.TryGetValue(w.Lemma, out var sw))
            {
                sw = Make(studentId, w.Lemma, p, WordSource.Inferred);
                existing[w.Lemma] = sw;
            }
            else
            {
                sw.PKnown = p;
                sw.Source = WordSource.Inferred;
                sw.Status = StatusFor(p, sw.SuccessCount);
            }
        }
    }

    public static StudentWord Make(int studentId, string lemma, double p, WordSource src) => new()
    {
        StudentId = studentId, Lemma = lemma, PKnown = p, Source = src, Status = StatusFor(p, 0),
    };

    /// <summary>Applies an event to the student's word, creating the record if needed. Caller saves.</summary>
    public async Task<StudentWord> ApplyAsync(KopruDbContext db, int studentId, string lemma, KnowledgeEvent ev)
    {
        lemma = Tr.Lower(lemma);
        var sw = await db.StudentWords.FindAsync(studentId, lemma);
        if (sw == null)
        {
            sw = Make(studentId, lemma, DefaultUnseenP, WordSource.Interaction);
            db.StudentWords.Add(sw);
        }
        Apply(sw, ev, DateTime.UtcNow);
        return sw;
    }

    /// <summary>Lemmas the student is considered to know (p ≥ KnownThreshold). Stopwords/proper nouns are handled separately.</summary>
    public async Task<HashSet<string>> KnownLemmasAsync(KopruDbContext db, int studentId)
    {
        var t = _opts.KnownThreshold;
        var list = await db.StudentWords.Where(w => w.StudentId == studentId && w.PKnown >= t).Select(w => w.Lemma).ToListAsync();
        return list.ToHashSet();
    }

    public double EstimatedVocabulary(IEnumerable<StudentWord> words)
    {
        var seed = _lexicon.ByLemma;
        return words.Where(w => seed.ContainsKey(w.Lemma)).Sum(w => w.PKnown);
    }
}
