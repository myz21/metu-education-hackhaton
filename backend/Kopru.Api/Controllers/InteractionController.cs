using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Kopru.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Controllers;

[ApiController]
public class InteractionController : ControllerBase
{
    private readonly KopruDbContext _db;
    private readonly KnowledgeService _knowledge;
    private readonly ISignLibrary _signs;
    private readonly IPictogramService _pictos;
    private readonly Lexicon _lex;

    public InteractionController(KopruDbContext db, KnowledgeService knowledge, ISignLibrary signs, IPictogramService pictos, Lexicon lex)
    {
        _db = db;
        _knowledge = knowledge;
        _signs = signs;
        _pictos = pictos;
        _lex = lex;
    }

    private async Task<AdaptedText> LoadAdapted(int id, int studentId, CancellationToken ct)
    {
        var a = await _db.AdaptedTexts.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new KopruException("Uyarlanmış metin bulunamadı.", 404);
        if (a.StudentId != studentId) throw new KopruException("Bu metin bu öğrenciye ait değil.");
        return a;
    }

    [HttpPost("api/events/tap")]
    public async Task<TapResponse> Tap(TapRequest req, CancellationToken ct)
    {
        await LoadAdapted(req.AdaptedTextId, req.StudentId, ct);
        var lemma = Tr.Lower((req.Lemma ?? "").Trim());
        if (lemma.Length == 0) throw new KopruException("Kelime gerekli.");
        var sw = await _knowledge.ApplyAsync(_db, req.StudentId, lemma, KnowledgeEvent.Tap);
        _db.InteractionEvents.Add(new InteractionEvent { StudentId = req.StudentId, AdaptedTextId = req.AdaptedTextId, Type = InteractionType.Tap, Lemma = lemma });
        await _db.SaveChangesAsync(ct);
        return new TapResponse(lemma, Math.Round(sw.PKnown, 3), sw.Status.ToString());
    }

    [HttpPost("api/adapted/{id:int}/answers")]
    public async Task<AnswersResponse> Answers(int id, AnswersRequest req, CancellationToken ct)
    {
        var a = await LoadAdapted(id, req.StudentId, ct);
        var content = AdaptationService.ReadContent(a);
        var answered = await _db.InteractionEvents.Where(e => e.AdaptedTextId == id && e.StudentId == req.StudentId && e.Type == InteractionType.QuestionAnswer)
            .Select(e => e.QuestionIndex).ToListAsync(ct);
        var results = new List<AnswerResult>();
        foreach (var ans in req.Answers ?? new())
        {
            if (ans.QuestionIndex < 0 || ans.QuestionIndex >= content.Questions.Count) throw new KopruException("Geçersiz soru numarası.");
            var q = content.Questions[ans.QuestionIndex];
            var correct = Tr.Lower(ans.ChosenLemma ?? "") == q.CorrectLemma;
            results.Add(new AnswerResult(ans.QuestionIndex, correct, q.CorrectLemma));
            // Knowledge + comprehension count only the first answer to each question.
            if (answered.Contains(ans.QuestionIndex)) continue;
            answered.Add(ans.QuestionIndex);
            if (!string.IsNullOrWhiteSpace(q.TargetLemma))
                await _knowledge.ApplyAsync(_db, req.StudentId, q.TargetLemma, correct ? KnowledgeEvent.QuestionCorrect : KnowledgeEvent.QuestionWrong);
            _db.InteractionEvents.Add(new InteractionEvent
            {
                StudentId = req.StudentId, AdaptedTextId = id, Type = InteractionType.QuestionAnswer,
                Lemma = q.TargetLemma, Correct = correct, QuestionIndex = ans.QuestionIndex,
            });
        }
        await _db.SaveChangesAsync(ct);
        return new AnswersResponse(results, results.Count(r => r.Correct), results.Count);
    }

    [HttpGet("api/adapted/{id:int}/wordcheck")]
    public async Task<WordCheckDto> WordCheck(int id, [FromQuery] int studentId, CancellationToken ct)
    {
        var a = await LoadAdapted(id, studentId, ct);
        var content = AdaptationService.ReadContent(a);
        var templ = await _signs.LemmasWithTemplatesAsync(ct);
        var student = await _db.Students.AsNoTracking().FirstAsync(s => s.Id == studentId, ct);
        var items = new List<WordCheckItemDto>();
        foreach (var n in content.NewWords)
        {
            // distractors: other new words of the text first, then known concrete words
            var distractors = content.NewWords.Where(x => x.Lemma != n.Lemma).Select(x => x.Lemma)
                .Concat(_lex.Words.Where(w => w.IsConcrete && w.Band <= Math.Max(2, student.ReadingLevelBand)).Select(w => w.Lemma))
                .Where(l => l != n.Lemma).Distinct().Take(3).ToList();
            var lemmas = distractors.Append(n.Lemma).OrderBy(l => Fnv(l + n.Lemma)).ToList();
            var urls = await _pictos.GetUrlsAsync(lemmas.Select(l => (l, l == n.Lemma ? n.GlossEn : _lex.Gloss(l))), ct);
            var options = lemmas.Select(l => new OptionDto { Lemma = l, Label = l, PictogramUrl = urls.GetValueOrDefault(l), GlossEn = _lex.Gloss(l) }).ToList();
            items.Add(new WordCheckItemDto(n.Lemma, n.Surface, n.GlossEn, n.PictogramUrl ?? urls.GetValueOrDefault(n.Lemma), _signs.VideoUrl(n.Lemma), templ.Contains(n.Lemma), options));
        }
        return new WordCheckDto(items);
    }

    [HttpPost("api/adapted/{id:int}/wordcheck/answer")]
    public async Task<WordCheckAnswerResponse> WordCheckAnswer(int id, WordCheckAnswerRequest req, CancellationToken ct)
    {
        await LoadAdapted(id, req.StudentId, ct);
        var lemma = Tr.Lower(req.Lemma ?? "");
        var correct = Tr.Lower(req.ChosenLemma ?? "") == lemma;
        // Picture choice is weaker evidence than signing: treat like a comprehension answer.
        var sw = await _knowledge.ApplyAsync(_db, req.StudentId, lemma, correct ? KnowledgeEvent.QuestionCorrect : KnowledgeEvent.QuestionWrong);
        _db.InteractionEvents.Add(new InteractionEvent { StudentId = req.StudentId, AdaptedTextId = id, Type = InteractionType.WordCheckChoice, Lemma = lemma, Correct = correct });
        await _db.SaveChangesAsync(ct);
        return new WordCheckAnswerResponse(correct, Math.Round(sw.PKnown, 3));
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
}
