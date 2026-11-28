using System.Text;
using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Services;

public class StudentQueryService
{
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly KnowledgeService _knowledge;
    private readonly Lexicon _lex;
    private readonly IPictogramService _pictos;

    public StudentQueryService(IDbContextFactory<KopruDbContext> dbf, KnowledgeService knowledge, Lexicon lex, IPictogramService pictos)
    {
        _dbf = dbf;
        _knowledge = knowledge;
        _lex = lex;
        _pictos = pictos;
    }

    public StudentSummaryDto Summary(Student s, IReadOnlyCollection<StudentWord> words) => new(
        s.Id, s.Name, s.ReadingLevelBand, s.Interest, Math.Round(_knowledge.EstimatedVocabulary(words)), Counts(words));

    public static StatusCounts Counts(IEnumerable<StudentWord> words)
    {
        var list = words.ToList();
        return new StatusCounts(list.Count(w => w.Status == WordStatus.New), list.Count(w => w.Status == WordStatus.Learning),
            list.Count(w => w.Status == WordStatus.Learned));
    }

    public async Task<List<StudentSummaryDto>> ListAsync(CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var students = await db.Students.AsNoTracking().OrderBy(s => s.Id).ToListAsync(ct);
        var words = (await db.StudentWords.AsNoTracking().ToListAsync(ct)).ToLookup(w => w.StudentId);
        return students.Select(s => Summary(s, words[s.Id].ToList())).ToList();
    }

    public async Task<StudentProfileDto> ProfileAsync(int id, bool withPictograms, CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var s = await db.Students.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new KopruException("Öğrenci bulunamadı.", 404);
        var words = await db.StudentWords.AsNoTracking().Where(w => w.StudentId == id).ToListAsync(ct);
        Dictionary<string, string?> pictos = new();
        if (withPictograms)
            pictos = await _pictos.GetUrlsAsync(words.Select(w => (w.Lemma, _lex.Gloss(w.Lemma))), ct);
        var list = words.OrderBy(w => _lex.BandOf(w.Lemma)).ThenBy(w => w.Lemma, StringComparer.Ordinal)
            .Select(w => new WordProfileDto(w.Lemma, Math.Round(w.PKnown, 3), w.Status.ToString(), _lex.BandOf(w.Lemma), _lex.Gloss(w.Lemma), pictos.GetValueOrDefault(w.Lemma)))
            .ToList();
        return new StudentProfileDto(Summary(s, words), list);
    }
}

public class ReportService
{
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly StudentQueryService _students;
    private readonly ILlmClient _llm;
    private readonly PromptStore _prompts;
    private readonly IPictogramService _pictos;
    private readonly Lexicon _lex;
    private readonly ILogger<ReportService> _log;

    public ReportService(IDbContextFactory<KopruDbContext> dbf, StudentQueryService students, ILlmClient llm, PromptStore prompts,
        IPictogramService pictos, Lexicon lex, ILogger<ReportService> log)
    {
        _dbf = dbf;
        _students = students;
        _llm = llm;
        _prompts = prompts;
        _pictos = pictos;
        _lex = lex;
        _log = log;
    }

    public static readonly InteractionType[] NegativeTypes = { InteractionType.Tap, InteractionType.QuestionAnswer, InteractionType.SignCheck, InteractionType.WordCheckChoice };

    public async Task<StudentReportDto> ReportAsync(int studentId, CancellationToken ct)
    {
        var profile = await _students.ProfileAsync(studentId, withPictograms: false, ct);
        await using var db = await _dbf.CreateDbContextAsync(ct);

        var texts = await db.AdaptedTexts.AsNoTracking().Where(a => a.StudentId == studentId).OrderBy(a => a.CreatedAt).ToListAsync(ct);
        var events = await db.InteractionEvents.AsNoTracking().Where(e => e.StudentId == studentId).OrderBy(e => e.Id).ToListAsync(ct);

        var comprehension = new List<ComprehensionPointDto>();
        foreach (var t in texts)
        {
            // first answer per question counts
            var answers = events.Where(e => e.AdaptedTextId == t.Id && e.Type == InteractionType.QuestionAnswer && e.QuestionIndex != null)
                .GroupBy(e => e.QuestionIndex).Select(g => g.First()).ToList();
            if (answers.Count == 0) continue;
            var content = AdaptationService.ReadContent(t);
            int total = Math.Max(content.Questions.Count, answers.Count);
            int correct = answers.Count(a => a.Correct == true);
            comprehension.Add(new ComprehensionPointDto(t.Id, content.Title, t.CreatedAt, correct, total, total == 0 ? 0 : Math.Round((double)correct / total, 3)));
        }

        // Struggling: lemmas from recent texts with ≥1 negative signal, lowest p first.
        var recentIds = texts.TakeLast(5).Select(t => t.Id).ToHashSet();
        var recentLemmas = texts.Where(t => recentIds.Contains(t.Id))
            .SelectMany(t => AdaptationService.ReadContent(t).NewWords.Select(n => n.Lemma)
                .Concat(AdaptationService.ReadContent(t).Questions.Select(q => q.TargetLemma))).ToHashSet();
        var negative = events.Where(e => NegativeTypes.Contains(e.Type) && (e.Type == InteractionType.Tap || e.Correct == false))
            .Select(e => e.Lemma).ToHashSet();
        var pByLemma = profile.Words.ToDictionary(w => w.Lemma, w => w.PKnown);
        var strugglingLemmas = negative.Where(l => recentLemmas.Contains(l) || recentIds.Count == 0)
            .OrderBy(l => pByLemma.GetValueOrDefault(l, KnowledgeService.DefaultUnseenP)).ThenBy(l => l, StringComparer.Ordinal).Take(5).ToList();
        var urls = await _pictos.GetUrlsAsync(strugglingLemmas.Select(l => (l, _lex.Gloss(l))), ct);
        var struggling = strugglingLemmas.Select(l => new StrugglingWordDto(l, pByLemma.GetValueOrDefault(l, KnowledgeService.DefaultUnseenP), urls.GetValueOrDefault(l))).ToList();

        var counts = profile.Student.Counts;
        BepDto? bep = null;
        string? bepError = null;
        try
        {
            bep = await BepAsync(profile, comprehension, struggling, ct);
        }
        catch (Exception ex)
        {
            _log.LogWarning("BEP via LLM failed: {Msg}", ex.Message);
            bepError = ex is KopruException ? ex.Message : "BEP önerisi alınamadı.";
            bep = FallbackBep(profile.Student.Name, struggling, profile.Words);
        }
        return new StudentReportDto(profile.Student, comprehension, counts, struggling, profile.Words, bep, bepError);
    }

    private async Task<BepDto> BepAsync(StudentProfileDto p, List<ComprehensionPointDto> comp, List<StrugglingWordDto> struggling, CancellationToken ct)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"Öğrenci: {p.Student.Name}, okuma seviyesi {p.Student.ReadingLevelBand}/6, ilgi alanı: {p.Student.Interest ?? "yok"}");
        sb.AppendLine($"Tahmini kelime dağarcığı: {p.Student.EstimatedVocabulary} (300 kelimelik listede)");
        sb.AppendLine($"Durum dağılımı: yeni {p.Student.Counts.New}, öğreniliyor {p.Student.Counts.Learning}, öğrenildi {p.Student.Counts.Learned}");
        sb.AppendLine("Anlama oranları: " + (comp.Count == 0 ? "henüz veri yok" : string.Join("; ", comp.Select(c => $"{c.Title}: {c.Correct}/{c.Total}"))));
        sb.AppendLine("Zorlandığı kelimeler: " + (struggling.Count == 0 ? "yok" : string.Join(", ", struggling.Select(s => $"{s.Lemma} (p={s.PKnown:0.00})"))));
        var learning = p.Words.Where(w => w.Status == "Learning").OrderBy(w => w.PKnown).Take(10).Select(w => w.Lemma);
        sb.AppendLine("Öğrenmekte olduğu kelimeler: " + string.Join(", ", learning));
        var res = await _llm.CompleteJsonAsync<BepDto>(new LlmRequest("Sen işitme engelli öğrencilerle çalışan bir özel eğitim uzmanısın.",
            new[] { new LlmMessage("user", _prompts.Bep + "\n\n" + sb) }), ct);
        return new BepDto((res.WeeklyGoals ?? new()).Take(3).ToList(), (res.FocusLemmas ?? new()).Select(Tr.Lower).Take(5).ToList());
    }

    /// <summary>Deterministic BEP used when the LLM is unavailable, so the report page never breaks.</summary>
    public static BepDto FallbackBep(string name, List<StrugglingWordDto> struggling, List<WordProfileDto> words)
    {
        var focus = struggling.Select(s => s.Lemma)
            .Concat(words.Where(w => w.Status == "Learning").OrderBy(w => w.PKnown).Select(w => w.Lemma))
            .Distinct().Take(5).ToList();
        var list = focus.Count > 0 ? string.Join(", ", focus) : "yeni kelimeler";
        return new BepDto(new List<string>
        {
            $"{name}, hafta sonuna kadar şu kelimelerin TİD işaretini 5 denemenin en az 4'ünde doğru yapar: {list}.",
            $"{name}, sembol destekli kısa bir metni okuduktan sonra 3 resimli sorudan en az 2'sini doğru cevaplar.",
            $"{name}, odak kelimelerin her birini resimle eşleştirme etkinliğinde 5 kez doğru eşleştirir.",
        }, focus);
    }
}
