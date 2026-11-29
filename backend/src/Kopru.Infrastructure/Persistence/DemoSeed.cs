using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Kopru.Domain.Texts;
using Kopru.Infrastructure.Demo;
using Microsoft.EntityFrameworkCore;
using static Kopru.Infrastructure.Demo.DemoContent;

namespace Kopru.Infrastructure.Persistence;

/// <summary>Boş veritabanına demo sınıfını yükler: Ali, Ece, Mert ve gönderilmiş bir metin.</summary>
public static class DemoSeed
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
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

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        (double, int)[][] past = [[(0.5, 2), (0.5, 1)], [(1, 3), (1, 2)], [(0.5, 2), (0.75, 2)]];
        Student[] all = [ali, ece, mert];
        for (var i = 0; i < all.Length; i++)
        {
            all[i].AddReading(new ReadingRecord("Pazar yeri", today.AddDays(-14), past[i][0].Item1, past[i][0].Item2));
            all[i].AddReading(new ReadingRecord("Okulun ilk günü", today.AddDays(-7), past[i][1].Item1, past[i][1].Item2));
        }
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
}
