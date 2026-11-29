using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Students;
using Kopru.Domain.Suffixes;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Suffixes;

/// <summary>Ek Köprüsü: ek envanteri, öğrencinin ek durumları, öğretmen kontrolleri ve ek raporu.</summary>
public class SuffixService(IAppDbContext db, IClassNotifier notifier, ISuffixBank bank)
{
    public async Task<List<SuffixDto>> GetSuffixesAsync(CancellationToken ct) =>
        (await InventoryAsync(ct)).Select(s => s.ToDto(bank)).ToList();

    /// <summary>Öğretmen köprü kartını düzenler ya da "doğrulandı" olarak işaretler.</summary>
    public async Task<SuffixDto> UpdateBridgeAsync(string code, TidBridge bridge, CancellationToken ct)
    {
        var suffix = await db.Suffixes.FirstOrDefaultAsync(s => s.Code == code, ct)
            ?? throw new NotFoundException($"Ek bulunamadı: {code}");
        if (string.IsNullOrWhiteSpace(bridge.Strategy)) throw new UnprocessableException("Strateji metni boş olamaz.");
        suffix.UpdateBridge(bridge);
        await db.SaveChangesAsync(ct);
        return suffix.ToDto(bank);
    }

    public async Task<List<StudentSuffixDto>> GetStudentSuffixesAsync(string studentId, CancellationToken ct)
    {
        var student = await LoadAsync(studentId, ct);
        return student.Suffixes.OrderBy(s => s.Order).Select(s => s.ToDto()).ToList();
    }

    public async Task<List<StudentSuffixDto>> UnlockAsync(string studentId, string code, CancellationToken ct)
    {
        var student = await LoadAsync(studentId, ct);
        student.UnlockSuffix(code);
        await db.SaveChangesAsync(ct);
        await notifier.StudentActivityChangedAsync(studentId, ct);
        return student.Suffixes.OrderBy(s => s.Order).Select(s => s.ToDto()).ToList();
    }

    /// <summary>Öğrenci köprü kartını gördü: ek Introduced olur.</summary>
    public async Task<StudentSuffixDto> IntroduceAsync(string studentId, string code, CancellationToken ct)
    {
        var student = await LoadAsync(studentId, ct);
        student.IntroduceSuffix(code);
        await db.SaveChangesAsync(ct);
        return student.SuffixFor(code).ToDto();
    }

    public async Task<List<StudentSuffixDto>> ReorderAsync(string studentId, IReadOnlyList<string> codes, CancellationToken ct)
    {
        var student = await LoadAsync(studentId, ct);
        student.ReorderSuffixes(codes);
        await db.SaveChangesAsync(ct);
        return student.Suffixes.OrderBy(s => s.Order).Select(s => s.ToDto()).ToList();
    }

    public async Task<SuffixReportDto> GetReportAsync(string studentId, CancellationToken ct)
    {
        var student = await LoadAsync(studentId, ct);
        var inventory = (await InventoryAsync(ct)).ToDictionary(s => s.Code);
        var rows = student.Suffixes.OrderBy(s => s.Order).Where(s => inventory.ContainsKey(s.SuffixCode)).Select(s =>
        {
            var suffix = inventory[s.SuffixCode];
            return new SuffixReportRowDto(s.SuffixCode, suffix.Label, suffix.Category, s.Status, s.PFunction, s.PForm,
                s.IsUnlocked, suffix.Bridge.Verified, s.Order, s.Attempts);
        }).ToList();
        var distribution = Enum.GetValues<SuffixErrorType>().Where(e => e != SuffixErrorType.Correct)
            .ToDictionary(e => Camel(e.ToString()), e => student.SuffixAttempts.Count(a => a.ErrorType == e));
        return new SuffixReportDto(student.ToDto(), rows, distribution, Summary(student, inventory), Goal(student, inventory));
    }

    public async Task<List<ClassSuffixRowDto>> GetClassReportAsync(CancellationToken ct)
    {
        var students = await db.Students.Include(s => s.Suffixes).ToListAsync(ct);
        var inventory = await InventoryAsync(ct);
        return inventory.Select(suffix =>
        {
            var states = students.Select(s => s.Suffixes.FirstOrDefault(x => x.SuffixCode == suffix.Code)).OfType<StudentSuffixState>().ToList();
            return new ClassSuffixRowDto(suffix.Code, suffix.Label, suffix.Category,
                states.Count(IsStruggling),
                states.Count(s => s.Status == SuffixStatus.Practicing),
                students.Count);
        }).ToList();
    }

    /// <summary>Çalışılan bir ekte işlev ya da biçim olasılığı 0.5'in altındaysa öğrenci zorlanıyor sayılır.</summary>
    public static bool IsStruggling(StudentSuffixState s) =>
        s.Status == SuffixStatus.Practicing && Math.Min(s.PFunction, s.PForm) < 0.5;

    /// <summary>
    /// Kurala dayalı özet: "Ece yönelme ekinin anlamını biliyor, ünlü uyumunda zorlanıyor. En sık hatası:
    /// geçmiş zaman ekini düşürmek."
    /// </summary>
    public static string Summary(Student student, IReadOnlyDictionary<string, Suffix> inventory)
    {
        var parts = new List<string>();
        var active = student.Suffixes.Where(s => s.Status is SuffixStatus.Practicing or SuffixStatus.Mastered && inventory.ContainsKey(s.SuffixCode)).ToList();

        var formGap = active.Where(s => s.PFunction >= 0.7 && s.PForm < 0.6).OrderBy(s => s.PForm).FirstOrDefault();
        var functionGap = active.Where(s => s.Status == SuffixStatus.Practicing && s.PFunction < 0.5).OrderBy(s => s.PFunction).FirstOrDefault();
        var mastered = student.Suffixes.Where(s => s.Status == SuffixStatus.Mastered && inventory.ContainsKey(s.SuffixCode)).ToList();

        if (formGap is not null)
            parts.Add($"{student.Name} {inventory[formGap.SuffixCode].ShortName} ekinin anlamını biliyor, ünlü uyumunda zorlanıyor.");
        else if (functionGap is not null)
            parts.Add($"{student.Name} {inventory[functionGap.SuffixCode].ShortName} ekinin ne zaman kullanıldığını henüz oturtmadı.");
        else if (active.FirstOrDefault(s => s.Status == SuffixStatus.Practicing && s.PFunction >= 0.6 && s.PForm >= 0.6) is { } progressing)
            parts.Add($"{student.Name} {inventory[progressing.SuffixCode].ShortName} ekinde ilerliyor: anlamı ve yazılışı oturuyor.");
        else if (mastered.Count > 0)
            parts.Add($"{student.Name} {string.Join(", ", mastered.Select(s => inventory[s.SuffixCode].ShortName))} eklerini öğrendi.");
        else
            parts.Add($"{student.Name} eklerle yeni tanışıyor.");

        var top = student.SuffixAttempts.Where(a => a.ErrorType != SuffixErrorType.Correct && inventory.ContainsKey(a.SuffixCode))
            .GroupBy(a => (a.ErrorType, a.SuffixCode))
            .OrderByDescending(g => g.Count()).ThenBy(g => g.Key.ErrorType)
            .FirstOrDefault();
        if (top is not null)
        {
            var name = inventory[top.Key.SuffixCode].ShortName;
            parts.Add("En sık hatası: " + top.Key.ErrorType switch
            {
                SuffixErrorType.Omission => $"{name} ekini düşürmek.",
                SuffixErrorType.WrongFunction => $"{name} eki yerine başka bir ek kullanmak.",
                SuffixErrorType.WrongForm => $"{name} ekinde yanlış varyant seçmek.",
                _ => $"gerekmeyen yere {name} eki eklemek.",
            });
        }
        return string.Join(" ", parts);
    }

    /// <summary>BEP önerisi: en zayıf çalışılan ekin zayıf becerisi.</summary>
    public static string? Goal(Student student, IReadOnlyDictionary<string, Suffix> inventory)
    {
        var weakest = student.Suffixes.Where(s => s.Status == SuffixStatus.Practicing && inventory.ContainsKey(s.SuffixCode))
            .OrderBy(s => Math.Min(s.PFunction, s.PForm)).FirstOrDefault();
        if (weakest is null) return null;
        var name = inventory[weakest.SuffixCode].ShortName;
        return weakest.PForm < weakest.PFunction ? $"Bu hafta: {name} ekinde ünlü uyumu" : $"Bu hafta: {name} ekinin anlamı";
    }

    private static string Camel(string s) => char.ToLowerInvariant(s[0]) + s[1..];

    private async Task<List<Suffix>> InventoryAsync(CancellationToken ct) =>
        (await db.Suffixes.ToListAsync(ct)).OrderBy(s => s.Position).ToList();

    /// <summary>Öğrenciyi ek durumlarıyla yükler; yeni öğrencide durumlar envanterden oluşturulur.</summary>
    private async Task<Student> LoadAsync(string studentId, CancellationToken ct)
    {
        var student = await db.Students.Include(s => s.Suffixes).FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");
        if (student.Suffixes.Count < await db.Suffixes.CountAsync(ct))
        {
            student.EnsureSuffixStates(await InventoryAsync(ct));
            await db.SaveChangesAsync(ct);
        }
        return student;
    }
}
