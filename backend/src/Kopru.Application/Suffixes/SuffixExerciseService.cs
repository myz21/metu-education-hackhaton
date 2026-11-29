using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Students;
using Kopru.Domain.Suffixes;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Suffixes;

/// <summary>
/// Ek alıştırmaları: Anlamını seç (işlev), Uyumla (biçim), İşaretten Türkçeye (üretim).
/// İçerik ISuffixBank'tan gelir. Bankadaki her seçenek ve çip kendi hata türünü belirlediği için sınıflandırma
/// kesindir ve ML servisi gerekmez. İşaret dizisi tanıma sadece kartları getirir, ek ölçümüne karışmaz.
/// </summary>
public class SuffixExerciseService(IAppDbContext db, ISuffixBank bank, IMlService ml, IClassNotifier notifier)
{
    // İşaret dizisi tanımada her pozisyonun çeldiricileri (AUTSL adları)
    private static readonly string[] TimeSigns = ["dun", "yarin"];
    private static readonly string[] NounSigns = ["ogretmen", "polis", "anne", "baba", "cocuk", "doktor", "hasta", "okul", "ev", "hastane", "eczane"];
    private static readonly string[] VerbSigns = ["bakmak", "beklemek", "gormek", "getirmek", "icmek", "calismak", "yapmak"];

    public async Task<SuffixExerciseDto> GenerateAsync(GenerateSuffixExerciseRequest request, CancellationToken ct)
    {
        var student = await LoadStudentAsync(request.StudentId, ct);
        var previous = await db.SuffixExercises.CountAsync(e => e.StudentId == student.Id && e.Type == request.Type, ct);

        SuffixExercise exercise;
        SuffixExerciseDto dto;
        switch (request.Type)
        {
            case SuffixActivity.Meaning:
            {
                var code = PickCode(student, request.SuffixCode, bank.Meaning.Select(m => m.Code));
                var items = bank.Meaning.Where(m => m.Code == code).ToList();
                var item = items[previous % items.Count];
                exercise = new SuffixExercise(NewId(), student.Id, request.Type, item.Id, code);
                dto = new SuffixExerciseDto(exercise.Id, request.Type, code, item.Before, item.Root, item.After,
                    Options(item.Options), item.PictogramUrl);
                break;
            }
            case SuffixActivity.Harmony:
            {
                var code = PickCode(student, request.SuffixCode, bank.Harmony.Select(m => m.Code));
                var items = bank.Harmony.Where(m => m.Code == code).ToList();
                var item = items[previous % items.Count];
                exercise = new SuffixExercise(NewId(), student.Id, request.Type, item.Id, code);
                // Doğru seçenek hep ilk olmasın: denemeye göre sıra değişir
                var options = Options(item.Options);
                if (previous % 2 == 1) options.Reverse();
                dto = new SuffixExerciseDto(exercise.Id, request.Type, code, Root: item.Root, Options: options, PictogramUrl: item.PictogramUrl);
                break;
            }
            case SuffixActivity.Production:
            {
                var item = PickProduction(student, request.SuffixCode);
                exercise = new SuffixExercise(NewId(), student.Id, request.Type, item.Id, null);
                dto = new SuffixExerciseDto(exercise.Id, request.Type, null, TidGloss: item.TidGloss, TimeIndex: item.TimeIndex,
                    VerbIndex: item.VerbIndex,
                    Tokens: item.Tokens.Select((t, i) => new ExerciseTokenDto(i, t.Root, t.Gloss, t.Sign, t.PictogramUrl, t.IsTime)).ToList(),
                    Palette: item.Palette);
                break;
            }
            default:
                throw new UnprocessableException($"Bu alıştırma türü henüz yok: {request.Type}");
        }

        db.SuffixExercises.Add(exercise);
        await db.SaveChangesAsync(ct);
        return dto;
    }

    public async Task<SuffixAnswerResultDto> AnswerAsync(string exerciseId, SuffixAnswerRequest request, CancellationToken ct)
    {
        var exercise = await LoadExerciseAsync(exerciseId, ct);
        var student = await LoadStudentAsync(exercise.StudentId, ct);
        var inventory = await db.Suffixes.ToListAsync(ct);

        var results = exercise.Type switch
        {
            SuffixActivity.Meaning => ChoiceResult(exercise, bank.Meaning.First(m => m.Id == exercise.ItemId).Options, request),
            SuffixActivity.Harmony => ChoiceResult(exercise, bank.Harmony.First(m => m.Id == exercise.ItemId).Options, request),
            SuffixActivity.Production => ProductionResults(bank.Production.First(p => p.Id == exercise.ItemId), request),
            _ => throw new UnprocessableException($"Bu alıştırma türü henüz yok: {exercise.Type}"),
        };

        var skill = exercise.Type switch
        {
            SuffixActivity.Meaning => SuffixSkill.Function,
            SuffixActivity.Harmony => SuffixSkill.Form,
            _ => SuffixSkill.Both,
        };
        foreach (var r in results)
        {
            // Ölçülen ek: beklenen ek; gereksiz ek (EXTRA) için eklenen ek
            var code = r.ExpectedCode ?? r.GivenCode;
            if (code is null || student.Suffixes.FirstOrDefault(s => s.SuffixCode == code) is not { IsUnlocked: true }) continue;
            student.RecordSuffixAttempt(new SuffixAttempt(code, exercise.Type, r.ExpectedWord, r.GivenWord, r.ErrorType, skill,
                exercise.Id, DateTimeOffset.UtcNow), inventory);
        }

        var correct = results.All(r => r.ErrorType == SuffixErrorType.Correct);
        exercise.RecordSubmission(correct);
        await db.SaveChangesAsync(ct);
        await notifier.StudentActivityChangedAsync(student.Id, ct);

        var production = exercise.Type == SuffixActivity.Production ? bank.Production.First(p => p.Id == exercise.ItemId) : null;
        return new SuffixAnswerResultDto(correct, results,
            student.Suffixes.OrderBy(s => s.Order).Select(s => s.ToDto()).ToList(),
            correct ? production?.Turkish : null, production?.TidGloss);
    }

    /// <summary>İşaretten Türkçeye: cümlenin işaretleri tek kayıtta. Her pozisyon kendi adaylarıyla tanınır.</summary>
    public async Task<SignSequenceResultDto> RecognizeSignsAsync(string exerciseId, SignSequenceRequest request, CancellationToken ct)
    {
        var exercise = await LoadExerciseAsync(exerciseId, ct);
        if (exercise.Type != SuffixActivity.Production) throw new UnprocessableException("Bu alıştırmada işaret dizisi yok.");
        var item = bank.Production.First(p => p.Id == exercise.ItemId);
        var signs = item.Tokens.Select(t => t.Sign).OfType<string>().ToHashSet();
        var positions = item.Tokens.Select((t, i) =>
        {
            var pool = t.IsTime ? TimeSigns : i == item.VerbIndex ? VerbSigns : NounSigns;
            var distractors = pool.Where(s => s != t.Sign && !signs.Contains(s)).Take(t.IsTime ? 1 : 2);
            return (IReadOnlyList<string>)[t.Sign ?? t.Root, .. distractors];
        }).ToList();

        var result = await ml.RecognizeSequenceAsync(new MlSequenceRequest(request.Frames, positions), ct);
        return new SignSequenceResultDto(result.Segments.Select((s, i) =>
            new RecognizedSignDto(i, s.Prediction, s.Prediction == positions[i][0] && s.Confidence >= 0.5, s.Confidence)).ToList());
    }

    private static List<SuffixSlotResultDto> ChoiceResult(SuffixExercise exercise, List<BankOption> options, SuffixAnswerRequest request)
    {
        var index = OptionIndex(request.OptionId, options.Count);
        var chosen = options[index];
        var correct = options.First(o => o.ErrorType == "CORRECT");
        return [new SuffixSlotResultDto(null, exercise.SuffixCode, chosen.Code, correct.Surface, chosen.Surface, ParseError(chosen.ErrorType), null)];
    }

    /// <summary>
    /// Her kelime yuvası: ek yok + beklenen var = OMISSION; farklı kod = WRONG_FUNCTION; aynı kod, farklı varyant =
    /// WRONG_FORM; ek gerekmeyen yere ek = EXTRA.
    /// </summary>
    public static List<SuffixSlotResultDto> ProductionResults(ProductionItem item, SuffixAnswerRequest request)
    {
        var placements = request.Placements ?? [];
        var results = new List<SuffixSlotResultDto>();
        for (var i = 0; i < item.Tokens.Count; i++)
        {
            var token = item.Tokens[i];
            var chipId = placements.GetValueOrDefault(i.ToString());
            var chip = chipId is null ? null : item.Palette.FirstOrDefault(c => c.Id == chipId)
                ?? throw new UnprocessableException($"Bilinmeyen ek: {chipId}");
            var expected = token.Expected;
            if (expected is null && chip is null) continue;

            var error = expected is null ? SuffixErrorType.Extra
                : chip is null ? SuffixErrorType.Omission
                : chip.Code != expected.Code ? SuffixErrorType.WrongFunction
                : chip.Suffix != expected.Suffix ? SuffixErrorType.WrongForm
                : SuffixErrorType.Correct;
            var given = chip is null ? token.Root : error == SuffixErrorType.Correct ? token.Surface : token.Root + chip.Suffix;
            results.Add(new SuffixSlotResultDto(i, expected?.Code, chip?.Code, token.Surface, given, error,
                error == SuffixErrorType.Correct ? null : token.Hint));
        }
        return results;
    }

    private static int OptionIndex(string? optionId, int count)
    {
        if (optionId is null || !optionId.StartsWith('o') || !int.TryParse(optionId[1..], out var i) || i < 0 || i >= count)
            throw new UnprocessableException("Bir seçenek seç.");
        return i;
    }

    private static List<ExerciseOptionDto> Options(List<BankOption> options) =>
        options.Select((o, i) => new ExerciseOptionDto($"o{i}", o.Surface, o.Suffix, o.Code)).ToList();

    private static SuffixErrorType ParseError(string s) => s switch
    {
        "CORRECT" => SuffixErrorType.Correct,
        "OMISSION" => SuffixErrorType.Omission,
        "WRONG_FUNCTION" => SuffixErrorType.WrongFunction,
        "WRONG_FORM" => SuffixErrorType.WrongForm,
        "EXTRA" => SuffixErrorType.Extra,
        _ => throw new InvalidOperationException($"Bilinmeyen hata türü: {s}"),
    };

    /// <summary>İstenen ek; yoksa çalışılan, sonra tanışılan eklerden bankada alıştırması olan ilki.</summary>
    private static string PickCode(Student student, string? requested, IEnumerable<string> available)
    {
        var codes = available.ToHashSet();
        if (requested is not null)
            return codes.Contains(requested) ? requested : throw new UnprocessableException($"{requested} eki için bu alıştırma yok.");
        return student.Suffixes
                   .Where(s => codes.Contains(s.SuffixCode) && s.Status is SuffixStatus.Practicing or SuffixStatus.Introduced)
                   .OrderBy(s => s.Status == SuffixStatus.Practicing ? 0 : 1).ThenBy(s => s.Order)
                   .Select(s => s.SuffixCode).FirstOrDefault()
               ?? throw new UnprocessableException("Çalışılacak ek yok. Öğretmen yeni bir ek açabilir.");
    }

    /// <summary>Bütün ekleri açılmış, çalışılan eklerden en çoğunu içeren cümle.</summary>
    private ProductionItem PickProduction(Student student, string? requested)
    {
        var states = student.Suffixes.ToDictionary(s => s.SuffixCode);
        var candidates = bank.Production
            .Where(p => p.Codes.All(c => states.TryGetValue(c, out var s) && s.Status != SuffixStatus.Locked))
            .Where(p => requested is null || p.Codes.Contains(requested))
            .ToList();
        return candidates.OrderByDescending(p => p.Codes.Count(c => states[c].Status == SuffixStatus.Practicing)).FirstOrDefault()
               ?? throw new UnprocessableException("Bu öğrencinin eklerine uygun bir cümle yok.");
    }

    private async Task<Student> LoadStudentAsync(string studentId, CancellationToken ct)
    {
        var student = await db.Students.Include(s => s.Suffixes).FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");
        if (student.Suffixes.Count < await db.Suffixes.CountAsync(ct))
            student.EnsureSuffixStates(await db.Suffixes.ToListAsync(ct));
        return student;
    }

    private async Task<SuffixExercise> LoadExerciseAsync(string id, CancellationToken ct) =>
        await db.SuffixExercises.FirstOrDefaultAsync(e => e.Id == id, ct)
        ?? throw new NotFoundException($"Alıştırma bulunamadı: {id}");

    private static string NewId() => $"sx-{Guid.NewGuid():N}"[..15];
}
