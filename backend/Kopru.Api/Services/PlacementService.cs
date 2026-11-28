using System.Collections.Concurrent;
using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Services;

/// <summary>Pure placement state machine (spec 4.6). Holds no I/O so it is easy to test.</summary>
public class PlacementSession
{
    public const int MaxBand = 6;
    private readonly Lexicon _lex;
    private readonly Random _rng;

    public int StartBand { get; }
    public int CurrentBand { get; private set; }
    public int HighestPassedBand { get; private set; }
    public bool Done { get; private set; }
    public string? CurrentLemma { get; private set; }
    public List<string> CurrentOptions { get; private set; } = new();
    public Dictionary<string, bool> Results { get; } = new();
    public int AnsweredInBand { get; private set; }
    public int CorrectInBand { get; private set; }
    public int TotalAnswered => Results.Count;
    public int TotalCorrect => Results.Values.Count(v => v);
    private int _bandQuota = 5;

    public PlacementSession(Lexicon lex, int startBand, int seed)
    {
        _lex = lex;
        _rng = new Random(seed);
        StartBand = Math.Clamp(startBand, 1, MaxBand);
        CurrentBand = StartBand;
        HighestPassedBand = StartBand - 1;
        NextQuestion();
    }

    /// <summary>Records an answer and advances. Returns whether it was correct.</summary>
    public bool Answer(string lemma, string chosen)
    {
        if (Done) throw new KopruException("Yerleştirme oyunu zaten bitti.");
        if (lemma != CurrentLemma) throw new KopruException("Bu soru şu anki soru değil.");
        var correct = chosen == lemma;
        Results[lemma] = correct;
        AnsweredInBand++;
        if (correct) CorrectInBand++;
        Decide();
        if (!Done) NextQuestion();
        return correct;
    }

    private void Decide()
    {
        if (_bandQuota == 5 && AnsweredInBand == 5)
        {
            if (CorrectInBand >= 4) PassBand();
            else if (CorrectInBand <= 2) Done = true;
            else _bandQuota = 8; // exactly 3/5: ask 3 more
        }
        else if (_bandQuota == 8 && AnsweredInBand == 8)
        {
            if (CorrectInBand >= 5) PassBand();
            else Done = true;
        }
    }

    private void PassBand()
    {
        HighestPassedBand = CurrentBand;
        if (CurrentBand >= MaxBand) { Done = true; return; }
        CurrentBand++;
        AnsweredInBand = 0;
        CorrectInBand = 0;
        _bandQuota = 5;
    }

    private void NextQuestion()
    {
        var pool = _lex.Words.Where(w => w.Band == CurrentBand && !Results.ContainsKey(w.Lemma)).ToList();
        var concrete = pool.Where(w => w.IsConcrete).ToList();
        var candidates = concrete.Count > 0 ? concrete : pool;
        if (candidates.Count == 0) { Done = true; CurrentLemma = null; return; }
        var target = candidates[_rng.Next(candidates.Count)];
        var distractorPool = _lex.Words.Where(w => w.Band == CurrentBand && w.Lemma != target.Lemma).OrderBy(w => w.IsConcrete ? 0 : 1)
            .ThenBy(_ => _rng.Next()).Take(3).Select(w => w.Lemma).ToList();
        var opts = distractorPool.Append(target.Lemma).OrderBy(_ => _rng.Next()).ToList();
        CurrentLemma = target.Lemma;
        CurrentOptions = opts;
    }
}

public class PlacementService
{
    private static readonly ConcurrentDictionary<int, PlacementSession> Sessions = new();
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly Lexicon _lex;
    private readonly KnowledgeService _knowledge;
    private readonly IPictogramService _pictos;

    public PlacementService(IDbContextFactory<KopruDbContext> dbf, Lexicon lex, KnowledgeService knowledge, IPictogramService pictos)
    {
        _dbf = dbf;
        _lex = lex;
        _knowledge = knowledge;
        _pictos = pictos;
    }

    public static void ClearSessions() => Sessions.Clear();

    public async Task<PlacementStepDto> StartAsync(int studentId, CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var s = await db.Students.FindAsync(new object[] { studentId }, ct) ?? throw new KopruException("Öğrenci bulunamadı.", 404);
        var session = new PlacementSession(_lex, s.ReadingLevelBand, Environment.TickCount ^ studentId);
        Sessions[studentId] = session;
        return await StepAsync(session, null, studentId, ct);
    }

    public async Task<PlacementStepDto> AnswerAsync(int studentId, PlacementAnswerRequest req, CancellationToken ct)
    {
        if (!Sessions.TryGetValue(studentId, out var session)) throw new KopruException("Önce yerleştirme oyununu başlatın.");
        var lemma = Tr.Lower(req.Lemma ?? "");
        var correct = session.Answer(lemma, Tr.Lower(req.ChosenLemma ?? ""));

        await using (var db = await _dbf.CreateDbContextAsync(ct))
        {
            await _knowledge.ApplyAsync(db, studentId, lemma, correct ? KnowledgeEvent.PlacementCorrect : KnowledgeEvent.PlacementWrong);
            db.InteractionEvents.Add(new InteractionEvent { StudentId = studentId, Type = InteractionType.PlacementAnswer, Lemma = lemma, Correct = correct });
            await db.SaveChangesAsync(ct);
        }

        if (session.Done)
        {
            await FinishAsync(studentId, session, ct);
            Sessions.TryRemove(studentId, out _);
        }
        return await StepAsync(session, correct, studentId, ct);
    }

    private async Task FinishAsync(int studentId, PlacementSession session, CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var existing = await db.StudentWords.Where(w => w.StudentId == studentId).ToDictionaryAsync(w => w.Lemma, ct);
        var before = existing.Keys.ToHashSet();
        KnowledgeService.ApplyPlacementInference(existing, _lex.Words, session.Results.Keys.ToHashSet(), session.HighestPassedBand, studentId);
        foreach (var (lemma, sw) in existing)
            if (!before.Contains(lemma)) db.StudentWords.Add(sw);
        await db.SaveChangesAsync(ct);
    }

    private async Task<PlacementStepDto> StepAsync(PlacementSession s, bool? lastCorrect, int studentId, CancellationToken ct)
    {
        if (s.Done)
        {
            await using var db = await _dbf.CreateDbContextAsync(ct);
            var words = await db.StudentWords.Where(w => w.StudentId == studentId).ToListAsync(ct);
            return new PlacementStepDto(true, lastCorrect, null, null,
                new PlacementSummaryDto(s.HighestPassedBand, Math.Round(_knowledge.EstimatedVocabulary(words)), s.TotalCorrect, s.TotalAnswered));
        }
        var urls = await _pictos.GetUrlsAsync(s.CurrentOptions.Select(l => (l, _lex.Gloss(l))), ct);
        var options = s.CurrentOptions.Select(l => new OptionDto { Lemma = l, Label = l, GlossEn = _lex.Gloss(l), PictogramUrl = urls.GetValueOrDefault(l) }).ToList();
        return new PlacementStepDto(false, lastCorrect, new PlacementQuestionDto(s.CurrentLemma!, s.CurrentBand, options),
            new PlacementProgressDto(s.TotalAnswered, s.CurrentBand, PlacementSession.MaxBand), null);
    }
}
