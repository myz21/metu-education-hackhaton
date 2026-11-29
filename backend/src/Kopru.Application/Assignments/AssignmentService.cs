using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Assignments;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Assignments;

/// <summary>Öğrencinin ödevi: okuma, kelimeye dokunma, soruları cevaplama.</summary>
public class AssignmentService(IAppDbContext db, IMlService ml, ICurrentUser currentUser)
{
    /// <summary>Bu güvenin altındaki işaret tahminleri kabul edilmez, öğrenci tekrar dener.</summary>
    public const double MinSignConfidence = 0.5;

    public async Task<List<AssignmentDto>> GetForStudentAsync(string studentId, CancellationToken ct)
    {
        currentUser.EnsureCanAccessStudent(studentId);
        var student = await db.Students.FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");
        var list = await db.Assignments.Where(a => a.StudentId == studentId).ToListAsync(ct);
        // Önce bekleyen ödevler, sonra bitenler; ikisi de en yeniden eskiye
        return list.OrderBy(a => a.IsComplete).ThenByDescending(a => a.AssignedAt)
            .Select(a => ToDto(a, student))
            .ToList();
    }

    public async Task<AssignmentDto> GetAsync(string assignmentId, CancellationToken ct)
    {
        var a = await LoadAsync(assignmentId, ct);
        var student = await db.Students.FirstAsync(s => s.Id == a.StudentId, ct);
        return ToDto(a, student);
    }

    private static AssignmentDto ToDto(Assignment a, Kopru.Domain.Students.Student student) =>
        new(a.Id, a.Title, new AdaptedTextDto(student.ToDto(), a.Words, a.Questions, a.NewWordRatio),
            a.AssignedAt, a.IsComplete, a.IsComplete ? a.Comprehension : null);

    public async Task ReportWordTapAsync(string assignmentId, string root, CancellationToken ct)
    {
        var a = await LoadAsync(assignmentId, ct);
        a.RecordWordTap(root);
        await db.SaveChangesAsync(ct);
    }

    public async Task<AnswerResultDto> SubmitAnswerAsync(string assignmentId, SubmitAnswerRequest request, CancellationToken ct)
    {
        var a = await LoadAsync(assignmentId, ct);
        var answer = a.Submit(request.QuestionId, request.Selected);
        await db.SaveChangesAsync(ct);
        return new AnswerResultDto(answer.Correct, answer.Selected);
    }

    /// <summary>İşaretle cevap: noktalar ML servisine gider, sadece sorunun 4 seçeneği aday olur.</summary>
    public async Task<AnswerResultDto> SubmitSignAnswerAsync(string assignmentId, SubmitSignAnswerRequest request, CancellationToken ct)
    {
        var a = await LoadAsync(assignmentId, ct);
        var question = a.GetQuestion(request.QuestionId);
        var candidates = question.Options.Select(o => o.Sign).ToList();

        var recognition = await ml.RecognizeAsync(new MlRecognizeRequest(request.Frames, candidates), ct);
        if (recognition.Confidence < MinSignConfidence || !candidates.Contains(recognition.Prediction))
            throw new UnprocessableException("İşaret tanınamadı. Tekrar dene ya da resme dokun.");

        var result = await SubmitAnswerAsync(assignmentId, new SubmitAnswerRequest(question.Id, recognition.Prediction), ct);
        if (result.Correct)
        {
            var student = await db.Students.FirstAsync(s => s.Id == a.StudentId, ct);
            student.RecordCorrectSign();
            student.AddXp(0, Clock.Today);
            await db.SaveChangesAsync(ct);
        }
        return result with { Confidence = recognition.Confidence };
    }

    private async Task<Assignment> LoadAsync(string assignmentId, CancellationToken ct)
    {
        var a = await db.Assignments.FirstOrDefaultAsync(x => x.Id == assignmentId, ct)
            ?? throw new NotFoundException($"Ödev bulunamadı: {assignmentId}");
        currentUser.EnsureCanAccessStudent(a.StudentId);
        return a;
    }
}
