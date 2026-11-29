using Kopru.Application.Abstractions;
using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Kopru.Domain.Texts;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.EventHandlers;

// Observer: domain olayları kelime haritasını günceller.

/// <summary>Metin gönderildi: yeni kelimeler "öğreniliyor" olur.</summary>
public class IntroduceNewWords(IAppDbContext db) : IDomainEventHandler<TextPublished>
{
    public async Task HandleAsync(TextPublished e, CancellationToken ct)
    {
        var text = await db.Texts.FirstAsync(t => t.Id == e.TextId, ct);
        var ids = text.Adaptations.Select(a => a.StudentId).ToList();
        var students = await db.Students.Include(s => s.Words).Where(s => ids.Contains(s.Id)).ToListAsync(ct);

        foreach (var a in text.Adaptations)
        {
            var student = students.First(s => s.Id == a.StudentId);
            foreach (var w in a.Words)
            {
                if (w.IsNew) student.WordFor(w.Root, w.PictogramUrl, w.SignVideoUrl, w.Sign).IntroduceAsNew();
                else student.Words.FirstOrDefault(x => x.Root == w.Root)?.FillMedia(w.PictogramUrl, w.SignVideoUrl, w.Sign);
            }
        }
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>Soru cevaplandı: sorunun ölçtüğü kelimenin durumu ilerler ya da geriler.</summary>
public class UpdateMasteryOnAnswer(IAppDbContext db) : IDomainEventHandler<AnswerSubmitted>
{
    public async Task HandleAsync(AnswerSubmitted e, CancellationToken ct)
    {
        // Tekrar denemeler kelime takibini ve puanı etkilemez
        if (!e.IsFirstAttempt) return;
        var student = await db.Students.Include(s => s.Words).FirstAsync(s => s.Id == e.StudentId, ct);
        var learned = student.RecordAnswer(e.TargetRoot, e.Correct);
        var xp = (e.Correct ? XpRules.CorrectAnswer : 0) + (learned ? XpRules.WordLearned : 0);
        student.AddXp(xp, Clock.Today);
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>Kelimeye dokunuldu: "bilmiyorum" sinyali.</summary>
public class RecordTapOnWord(IAppDbContext db) : IDomainEventHandler<WordTapped>
{
    public async Task HandleAsync(WordTapped e, CancellationToken ct)
    {
        var student = await db.Students.Include(s => s.Words).FirstAsync(s => s.Id == e.StudentId, ct);
        student.WordFor(e.Root).RecordTap();
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>Ödev bitti: anlama oranı öğrencinin geçmişine yazılır.</summary>
public class RecordReadingOnCompletion(IAppDbContext db) : IDomainEventHandler<AssignmentCompleted>
{
    public async Task HandleAsync(AssignmentCompleted e, CancellationToken ct)
    {
        var a = await db.Assignments.FirstAsync(x => x.Id == e.AssignmentId, ct);
        var student = await db.Students.FirstAsync(s => s.Id == e.StudentId, ct);
        student.AddReading(new ReadingRecord(a.Title, Clock.Today, a.Comprehension, a.Words.Count(w => w.IsNew)));
        if (a.Comprehension >= 1 && student.EarnBadge(BadgeCatalog.Perfect, Clock.Today))
            student.AddXp(XpRules.PerfectAssignment, Clock.Today);
        await db.SaveChangesAsync(ct);
    }
}
