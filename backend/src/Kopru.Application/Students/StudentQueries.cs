using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Students;

/// <summary>Öğretmen paneli ve öğrenci sayfası için okuma senaryoları.</summary>
public class StudentQueries(IAppDbContext db, ICurrentUser currentUser)
{
    private static readonly TimeSpan Week = TimeSpan.FromDays(7);

    public async Task<List<StudentDto>> GetStudentsAsync(CancellationToken ct) =>
        (await db.Students.OrderBy(s => s.Name).ToListAsync(ct)).Select(s => s.ToDto()).ToList();

    public async Task<List<StudentSummaryDto>> GetClassOverviewAsync(CancellationToken ct)
    {
        var students = await db.Students.Include(s => s.Words).OrderBy(s => s.Name).ToListAsync(ct);
        var assignments = await db.Assignments.ToListAsync(ct);
        var weekAgo = DateTimeOffset.UtcNow - Week;

        return students.Select(s =>
        {
            var latest = assignments.Where(a => a.StudentId == s.Id).OrderByDescending(a => a.AssignedAt).FirstOrDefault();
            return new StudentSummaryDto(
                s.ToDto(),
                ActivityOf(latest),
                s.History.Count > 0 ? s.History[^1].Comprehension : null,
                s.StruggleWord,
                s.Words.Count(w => w.LearnedAt >= weekAgo),
                s.Level,
                s.StreakDays);
        }).ToList();
    }

    public async Task<StudentDetailDto> GetStudentDetailAsync(string studentId, CancellationToken ct)
    {
        var s = await LoadAsync(studentId, ct);
        return new StudentDetailDto(
            s.ToDto(),
            s.Words.Select(w => w.ToDto()).ToList(),
            s.History.Select(h => new AssignmentHistoryDto(h.Title, h.Date.ToString("yyyy-MM-dd"), h.Comprehension, h.NewWords)).ToList(),
            s.Words.Where(w => w.Status != WordStatus.Learned)
                .OrderByDescending(w => w.TapCount).Take(3).Select(w => w.Root).ToList());
    }

    public async Task<List<WordMasteryDto>> GetWordsAsync(string studentId, CancellationToken ct)
    {
        var s = await LoadAsync(studentId, ct);
        return s.Words.OrderBy(w => w.Status).ThenBy(w => w.Root).Select(w => w.ToDto()).ToList();
    }

    public async Task<StudentProgressDto> GetProgressAsync(string studentId, CancellationToken ct)
    {
        var s = await LoadAsync(studentId, ct);
        var weekAgo = DateTimeOffset.UtcNow - Week;
        return new StudentProgressDto(s.Words.Where(w => w.LearnedAt >= weekAgo)
            .OrderByDescending(w => w.LearnedAt).Take(5).Select(w => w.ToDto()).ToList());
    }

    private async Task<Student> LoadAsync(string studentId, CancellationToken ct)
    {
        currentUser.EnsureCanAccessStudent(studentId);
        return await db.Students.Include(s => s.Words).FirstOrDefaultAsync(s => s.Id == studentId, ct)
        ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");
    }

    private static StudentActivityDto ActivityOf(Assignment? a)
    {
        if (a is null) return new("idle");
        var answered = a.Answers.Count;
        if (a.IsComplete) return new("done", a.Title);
        if (answered > 0) return new("answering", a.Title, answered + 1, a.Questions.Count);
        if (a.TapCount > 0) return new("reading", a.Title);
        return new("idle");
    }
}
