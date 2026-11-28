using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Students;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Students;

/// <summary>
/// TİD pratik: öğrenci tek bir kelimenin işaretini dener. Hedef kelime ve öğrencinin
/// bildiği 3 kelime aday olur. Pratik, kelime durumunu değiştirmez (sadece sorular değiştirir).
/// </summary>
public class PracticeService(IAppDbContext db, IMlService ml)
{
    public async Task<PracticeResultDto> PracticeAsync(string studentId, PracticeRequest request, CancellationToken ct)
    {
        var student = await db.Students.Include(s => s.Words).FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");

        var target = ToSign(request.Root);
        var distractors = student.Words.Where(w => w.Status == WordStatus.Learned && w.Root != request.Root)
            .Select(w => ToSign(w.Root)).Distinct().Take(3);
        var candidates = new List<string> { target };
        candidates.AddRange(distractors);

        var recognition = await ml.RecognizeAsync(new MlRecognizeRequest(request.Frames, candidates), ct);
        return new PracticeResultDto(recognition.Prediction, recognition.Prediction == target, recognition.Confidence);
    }

    /// <summary>Kökü AUTSL işaret adına çevirir: öğretmen → ogretmen</summary>
    public static string ToSign(string root) =>
        root.Replace('ö', 'o').Replace('ü', 'u').Replace('ş', 's').Replace('ç', 'c').Replace('ğ', 'g').Replace('ı', 'i');
}
