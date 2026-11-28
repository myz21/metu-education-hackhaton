using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Kopru.Domain.Texts;
using Kopru.Domain.Users;
using Kopru.Application.Abstractions;
using Kopru.Infrastructure.Demo;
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

        void Words(Student s, params (string Root, WordStatus Status, string? Picto)[] words)
        {
            foreach (var (root, status, p) in words)
            {
                var w = new WordMastery(s.Id, root, status, p is null ? null : Picto(p));
                if (status == WordStatus.Learned) w.SetLearnedAt(now.AddDays(-Random.Shared.Next(0, 5)));
                s.Words.Add(w);
            }
        }

        const WordStatus U = WordStatus.Unknown, L = WordStatus.Learning, D = WordStatus.Learned;
        Words(ali, ("kitap", D, "kitap"), ("ev", D, "ev"), ("okul", D, "okul"), ("anne", D, "anne"), ("git", D, "git"),
            ("al", L, "al"), ("kalem", D, "kalem"), ("aile", L, "aile"), ("pazar", U, "pazar"),
            ("kütüphane", L, "kutuphane"), ("öğretmen", D, "ogretmen"), ("arkadaş", L, "arkadas"));
        Words(ece, ("kitap", D, "kitap"), ("aile", D, "aile"), ("raf", D, "raf"), ("kütüphane", L, "kutuphane"),
            ("görevli", L, "gorevli"), ("ödünç", D, "odunc"), ("şehir", D, "sehir"), ("hafta", D, "hafta"),
            ("doktor", D, "doktor"), ("arkadaş", D, "arkadas"), ("pazar", D, "pazar"), ("eczane", U, "eczane"));
        Words(mert, ("kitap", D, "kitap"), ("ev", D, "ev"), ("aile", D, "aile"), ("git", D, "git"), ("al", D, "al"),
            ("kütüphane", L, "kutuphane"), ("görevli", L, "gorevli"), ("raf", L, "raf"), ("okul", D, "okul"),
            ("öğretmen", L, "ogretmen"), ("mutlu", D, "mutlu"), ("hafta", L, "hafta"));

        var today = Clock.Today;
        (double, int)[][] past = [[(0.5, 2), (0.5, 1)], [(1, 3), (1, 2)], [(0.5, 2), (0.75, 2)]];
        Student[] all = [ali, ece, mert];
        for (var i = 0; i < all.Length; i++)
        {
            all[i].AddReading(new ReadingRecord("Pazar yeri", today.AddDays(-14), past[i][0].Item1, past[i][0].Item2));
            all[i].AddReading(new ReadingRecord("Okulun ilk günü", today.AddDays(-7), past[i][1].Item1, past[i][1].Item2));
        }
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
        assignments[0].RecordWordTap("kütüphane"); // Ali okuyor ve kelimeye dokundu
        ali.WordFor("kütüphane").RecordTap();
        assignments[2].Submit("q1", "kitap");      // Mert ilk soruyu cevapladı
        assignments.ForEach(a => a.ClearDomainEvents());
        db.Assignments.AddRange(assignments);

        await db.SaveChangesAsync(ct);
    }
}
