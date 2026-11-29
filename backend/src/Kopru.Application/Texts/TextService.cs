using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Kopru.Domain.Texts;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Texts;

/// <summary>Metin yükleme, uyarlama ve ödev olarak gönderme.</summary>
public class TextService(IAppDbContext db, IMlService ml)
{
    public async Task<AdaptationResultDto> AdaptAsync(AdaptTextRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Text)) throw new UnprocessableException("Metin boş olamaz.");
        if (request.StudentIds.Count == 0) throw new UnprocessableException("En az bir öğrenci seçin.");

        var students = await db.Students.Include(s => s.Words).Include(s => s.Suffixes)
            .Where(s => request.StudentIds.Contains(s.Id)).ToListAsync(ct);

        var adaptations = new List<Adaptation>();
        foreach (var student in students)
        {
            var result = await ml.AdaptAsync(
                new MlAdaptRequest(request.Text, student.KnownRoots.ToList(), request.NewWordLimit, student.KnownWordCount, request.TargetWords,
                    SuffixStatesOf(student)), ct);
            adaptations.Add(new Adaptation(student.Id, result.Words, result.Questions));
        }

        var title = string.IsNullOrWhiteSpace(request.Title) ? "Okuma metni" : request.Title.Trim();
        var text = new Text($"text-{Guid.NewGuid():N}"[..13], title, request.Text.Trim(), request.NewWordLimit, adaptations);
        db.Texts.Add(text);
        await db.SaveChangesAsync(ct);
        return await GetAsync(text.Id, ct);
    }

    /// <summary>Ek Köprüsü: öğrencinin ek durumları uyarlamaya gider (çalışılan ek metinde tekrar eder, kilitliler kaçınılır).</summary>
    private static MlSuffixStates? SuffixStatesOf(Student student)
    {
        if (student.Suffixes.Count == 0) return null;
        List<string> Of(SuffixStatus status) =>
            student.Suffixes.Where(s => s.Status == status).OrderBy(s => s.Order).Select(s => s.SuffixCode).ToList();
        return new MlSuffixStates(Of(SuffixStatus.Mastered), Of(SuffixStatus.Practicing), Of(SuffixStatus.Locked));
    }

    public async Task<AdaptationResultDto> GetAsync(string textId, CancellationToken ct)
    {
        var text = await db.Texts.FirstOrDefaultAsync(t => t.Id == textId, ct)
            ?? throw new NotFoundException($"Metin bulunamadı: {textId}");
        var students = await db.Students.ToDictionaryAsync(s => s.Id, ct);

        return new AdaptationResultDto(text.Id, text.Title, text.Original, text.NewWordLimit,
            text.Adaptations.Select(a => new AdaptedTextDto(students[a.StudentId].ToDto(), a.Words, a.Questions, a.NewWordRatio)).ToList());
    }

    /// <summary>Öğretmen onayladı: her öğrenciye ödev oluşur, TextPublished olayı yayınlanır.</summary>
    public async Task PublishAsync(string textId, CancellationToken ct)
    {
        var text = await db.Texts.FirstOrDefaultAsync(t => t.Id == textId, ct)
            ?? throw new NotFoundException($"Metin bulunamadı: {textId}");
        if (text.PublishedAt is not null) return;

        foreach (var a in text.Adaptations)
            db.Assignments.Add(new Assignment($"assignment-{a.StudentId}-{text.Id}", a.StudentId, text.Id, text.Title, a.Words, a.Questions));

        text.Publish();
        await db.SaveChangesAsync(ct);
    }
}
