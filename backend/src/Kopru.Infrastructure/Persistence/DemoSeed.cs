using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Kopru.Domain.Texts;
using Kopru.Domain.Users;
using Kopru.Application.Abstractions;
using Kopru.Infrastructure.Demo;
using Kopru.Infrastructure.Suffixes;
using Microsoft.EntityFrameworkCore;
using static Kopru.Infrastructure.Demo.DemoContent;

namespace Kopru.Infrastructure.Persistence;

/// <summary>Boş veritabanına demo sınıfını yükler: Ali, Ece, Mert ve gönderilmiş bir metin.</summary>
public static class DemoSeed
{
    /// <summary>
    /// Demo hesapları. Sadece demo veritabanına yazılır, gerçek kullanımda öğretmen hesapları ayrıca oluşturulur.
    /// </summary>
    public static readonly (string Username, string Password, string Name, UserRole Role, string? StudentId)[] DemoUsers =
    [
        ("ogretmen", "kopru123", "Öğretmen", UserRole.Teacher, null),
        ("ali", "ali123", "Ali", UserRole.Student, "ali"),
        ("ece", "ece123", "Ece", UserRole.Student, "ece"),
        ("mert", "mert123", "Mert", UserRole.Student, "mert"),
    ];

    public static async Task SeedAsync(AppDbContext db, IPasswordHasher hasher, CancellationToken ct = default)
    {
        if (!await db.Users.AnyAsync(ct))
        {
            foreach (var (username, password, name, role, studentId) in DemoUsers)
            {
                var user = new User($"user-{username}", username, name, role, studentId);
                user.SetPasswordHash(hasher.Hash(user, password));
                db.Users.Add(user);
            }
            await db.SaveChangesAsync(ct);
        }
        if (await db.Students.AnyAsync(ct)) return;

        var ali = new Student("ali", "Ali", 150);
        var ece = new Student("ece", "Ece", 400);
        var mert = new Student("mert", "Mert", 250);
        var now = DateTimeOffset.UtcNow;

        void Words(Student s, params (string Root, WordStatus Status)[] words)
        {
            foreach (var (root, status) in words)
            {
                var w = new WordMastery(s.Id, root, status, Picto(root), Video(root));
                if (status == WordStatus.Learned) w.SetLearnedAt(now.AddDays(-Random.Shared.Next(0, 5)));
                s.Words.Add(w);
            }
        }

        const WordStatus U = WordStatus.Unknown, L = WordStatus.Learning, D = WordStatus.Learned;
        Words(ali, ("kitap", D), ("ev", D), ("okul", D), ("anne", D), ("git", D),
            ("baba", D), ("kalem", D), ("doktor", L), ("hastane", L),
            ("hemşire", L), ("muayene", L), ("öğretmen", D), ("arkadaş", L));
        Words(ece, ("kitap", D), ("aile", D), ("baba", D), ("doktor", D),
            ("hastane", D), ("ilaç", D), ("hasta", D), ("hemşire", L),
            ("muayene", L), ("ateş", L), ("arkadaş", D), ("pazar", U));
        Words(mert, ("kitap", D), ("ev", D), ("aile", D), ("git", D), ("baba", D),
            ("doktor", D), ("hasta", D), ("hastane", L), ("hemşire", L), ("okul", D),
            ("muayene", L), ("ateş", L));

        var today = Clock.Today;
        (double, int)[][] past = [[(0.5, 2), (0.5, 1)], [(1, 3), (1, 2)], [(0.5, 2), (0.75, 2)]];
        Student[] all = [ali, ece, mert];
        for (var i = 0; i < all.Length; i++)
        {
            all[i].AddReading(new ReadingRecord("Pazar yeri", today.AddDays(-14), past[i][0].Item1, past[i][0].Item2));
            all[i].AddReading(new ReadingRecord("Okulun ilk günü", today.AddDays(-7), past[i][1].Item1, past[i][1].Item2));
        }
        SeedSuffixes(db, ali, ece, mert);
        var yesterday = today.AddDays(-1);
        ali.SetProgress(240, 2, yesterday, 60, 4);
        ali.EarnBadge(BadgeCatalog.FirstStep, today.AddDays(-12));
        ece.SetProgress(520, 4, yesterday, 120, 11);
        foreach (var b in new[] { BadgeCatalog.FirstStep, BadgeCatalog.Words5, BadgeCatalog.Streak3, BadgeCatalog.Perfect, BadgeCatalog.Game100, BadgeCatalog.Signs10 })
            ece.EarnBadge(b, today.AddDays(-3));
        mert.SetProgress(310, 1, yesterday, 80, 6);
        mert.EarnBadge(BadgeCatalog.FirstStep, today.AddDays(-10));
        mert.EarnBadge(BadgeCatalog.Words5, today.AddDays(-4));
        db.Students.AddRange(all);

        var adaptations = all.Select(s => new Adaptation(s.Id, DemoContent.Words(AdaptedFor[s.Id]), Questions())).ToList();
        var text = new Text("text-1", Title, Original, 0.1, adaptations);
        text.Publish();
        text.ClearDomainEvents();
        db.Texts.Add(text);

        var assignments = adaptations.Select(a =>
            new Assignment($"assignment-{a.StudentId}", a.StudentId, text.Id, Title, a.Words, a.Questions)).ToList();
        assignments[0].RecordWordTap("hemşire"); // Ali okuyor ve kelimeye dokundu
        ali.WordFor("hemşire").RecordTap();
        assignments[2].Submit("q1", "baba");      // Mert ilk soruyu cevapladı
        assignments.ForEach(a => a.ClearDomainEvents());
        db.Assignments.AddRange(assignments);

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Ek Köprüsü: envanter (data/seed/suffixes.json) ve öğrenci profilleri.
    /// Ece: yönelme ekinin anlamını biliyor, biçimde (ünlü uyumu) zorlanıyor. Demo cümlesi "Dün doktor hastaya
    /// baktı." onun çalıştığı iki eki (DAT, PAST) içeriyor. Ali: geçmiş zaman ekini sık düşürüyor (OMISSION).
    /// Mert: hâl eklerinde ilerlemiş, bulunma ekini yönelmeyle karıştırıyor.
    /// </summary>
    private static void SeedSuffixes(AppDbContext db, Student ali, Student ece, Student mert)
    {
        var inventory = SeedFiles.LoadSuffixes();
        db.Suffixes.AddRange(inventory);
        foreach (var s in new[] { ali, ece, mert }) s.EnsureSuffixStates(inventory);

        const SuffixStatus M = SuffixStatus.Mastered, P = SuffixStatus.Practicing, I = SuffixStatus.Introduced;
        const SuffixErrorType C = SuffixErrorType.Correct, O = SuffixErrorType.Omission, F = SuffixErrorType.WrongFunction,
            W = SuffixErrorType.WrongForm;

        Profile(ece, "PL", M, 0.9, 0.9, (C, 6));
        Profile(ece, "DAT", P, 0.85, 0.55, (C, 5), (W, 2));
        Profile(ece, "LOC", I, 0.5, 0.5);
        Profile(ece, "PAST", P, 0.7, 0.8, (C, 4), (O, 1));

        Profile(ali, "PL", P, 0.55, 0.6, (C, 3), (W, 1));
        Profile(ali, "PAST", P, 0.3, 0.6, (C, 2), (O, 5));

        Profile(mert, "PL", M, 0.9, 0.85, (C, 6));
        Profile(mert, "DAT", M, 0.85, 0.85, (C, 6));
        Profile(mert, "LOC", P, 0.55, 0.7, (C, 2), (F, 3));
        Profile(mert, "PAST", P, 0.65, 0.8, (C, 3), (O, 1));
    }

    private static void Profile(Student s, string code, SuffixStatus status, double pFunction, double pForm,
        params (SuffixErrorType Error, int Count)[] history)
    {
        var old = s.SuffixFor(code);
        var state = new StudentSuffixState(s.Id, code, status, old.Order, pFunction, pForm);
        s.Suffixes.Remove(old);
        s.Suffixes.Add(state);

        var at = DateTimeOffset.UtcNow.AddDays(-3);
        var recent = new List<bool>();
        foreach (var (error, count) in history)
            for (var i = 0; i < count; i++)
            {
                var activity = error == SuffixErrorType.WrongForm ? SuffixActivity.Harmony : SuffixActivity.Meaning;
                s.SuffixAttempts.Add(new SuffixAttempt(code, activity, "", null, error,
                    activity == SuffixActivity.Harmony ? SuffixSkill.Form : SuffixSkill.Function, "seed", at = at.AddMinutes(7)));
                recent.Add(error == SuffixErrorType.Correct);
            }
        // Son denemelerde doğrular sonda olsun: Mastered ekler hemen geri düşmesin
        state.SeedHistory(history.ToDictionary(h => h.Error.ToString(), h => h.Count),
            productionCorrect: status == SuffixStatus.Mastered, recent.OrderBy(r => r));
    }
}
