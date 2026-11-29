using Kopru.Application.Abstractions;
using Kopru.Domain.Students;
using Kopru.Domain.Suffixes;

namespace Kopru.Application.Contracts;

// Ek Köprüsü. Frontend'deki src/api/types.ts ile aynı alanlar (camelCase, enum'lar küçük harfle).

/// <param name="Exercises">Bu ek için bankada olan alıştırma türleri (meaning, harmony, production)</param>
public record SuffixDto(string Code, string Category, string Label, string ChildLabel, string Question,
    List<string> Allomorphs, int Level, List<string> Prerequisites, List<string> ContrastSet, TidBridge Bridge,
    List<SuffixActivity> Exercises);

/// <param name="Unlocked">Kilitli ama açılmış (köprü kartını bekliyor) ya da kilitli değil</param>
public record StudentSuffixDto(string Code, SuffixStatus Status, double PFunction, double PForm, int Attempts, int Order,
    bool Unlocked, Dictionary<string, int> ErrorCounts);

public record ExerciseOptionDto(string Id, string Surface, string Suffix, string Code);

public record ExerciseTokenDto(int Index, string Root, string Gloss, string? Sign, string? PictogramUrl, bool IsTime);

/// <summary>
/// Alıştırma. Türüne göre alanlar dolar: meaning (Before/Root/After/Options), harmony (Root/Options),
/// production (TidGloss/Tokens/Palette). Doğru cevap ve hata türleri gönderilmez.
/// </summary>
public record SuffixExerciseDto(
    string Id,
    SuffixActivity Type,
    string? Code,
    string? Before = null,
    string? Root = null,
    string? After = null,
    List<ExerciseOptionDto>? Options = null,
    string? PictogramUrl = null,
    List<string>? TidGloss = null,
    int? TimeIndex = null,
    int? VerbIndex = null,
    List<ExerciseTokenDto>? Tokens = null,
    List<PaletteChip>? Palette = null);

/// <param name="OptionId">Seçmeli alıştırmada seçilen seçenek</param>
/// <param name="Placements">Üretimde kelime sırası ("2") → bırakılan ek çipi (yoksa null)</param>
public record SuffixAnswerRequest(string? OptionId = null, Dictionary<string, string?>? Placements = null);

public record SuffixSlotResultDto(int? TokenIndex, string? ExpectedCode, string? GivenCode, string ExpectedWord,
    string GivenWord, SuffixErrorType ErrorType, string? Hint);

/// <param name="Turkish">Üretimde her şey doğruysa hedef cümle (TİD satırının altında gösterilir)</param>
public record SuffixAnswerResultDto(bool Correct, List<SuffixSlotResultDto> Results, List<StudentSuffixDto> States,
    string? Turkish, List<string>? TidGloss);

public record RecognizedSignDto(int Index, string Sign, bool Matches, double Confidence);

public record SignSequenceResultDto(List<RecognizedSignDto> Signs);

public record SuffixReportRowDto(string Code, string Label, string Category, SuffixStatus Status, double PFunction,
    double PForm, bool Unlocked, bool Verified, int Order, int Attempts);

/// <param name="ErrorDistribution">Hata türü → sayı (correct hariç). Panelde omission öne çıkarılır.</param>
/// <param name="Summary">Kurala dayalı tek cümlelik özet</param>
/// <param name="Goal">BEP önerisi: "Bu hafta: yönelme ekinde ünlü uyumu"</param>
public record SuffixReportDto(StudentDto Student, List<SuffixReportRowDto> Rows, Dictionary<string, int> ErrorDistribution,
    string Summary, string? Goal);

/// <param name="Struggling">Bu ekte zorlanan öğrenci sayısı</param>
public record ClassSuffixRowDto(string Code, string Label, string Category, int Struggling, int Practicing, int Total);

// İstekler
/// <param name="Type">meaning, harmony, production</param>
public record GenerateSuffixExerciseRequest(string StudentId, SuffixActivity Type, string? SuffixCode = null);

public record ReorderSuffixesRequest(List<string> Codes);

public record SignSequenceRequest(float[][][] Frames);

internal static class SuffixMapping
{
    public static SuffixDto ToDto(this Suffix s, ISuffixBank bank)
    {
        var exercises = new List<SuffixActivity>();
        if (bank.Meaning.Any(m => m.Code == s.Code)) exercises.Add(SuffixActivity.Meaning);
        if (bank.Harmony.Any(m => m.Code == s.Code)) exercises.Add(SuffixActivity.Harmony);
        if (bank.Production.Any(m => m.Codes.Contains(s.Code))) exercises.Add(SuffixActivity.Production);
        return new(s.Code, s.Category, s.Label, s.ChildLabel, s.Question, s.Allomorphs, s.Level, s.Prerequisites, s.ContrastSet,
            s.Bridge, exercises);
    }

    public static StudentSuffixDto ToDto(this StudentSuffixState s) =>
        new(s.SuffixCode, s.Status, s.PFunction, s.PForm, s.Attempts, s.Order, s.IsUnlocked,
            s.ErrorCounts.ToDictionary(kv => char.ToLowerInvariant(kv.Key[0]) + kv.Key[1..], kv => kv.Value));
}
