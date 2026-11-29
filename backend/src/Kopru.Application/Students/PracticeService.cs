using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Students;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Students;

/// <summary>
/// TİD pratik: öğrenci tek bir kelimenin işaretini dener. Hedef kelime ve öğrencinin
/// bildiği 3 kelime aday olur. Pratik, kelime durumunu değiştirmez (sadece sorular değiştirir), ama doğru işaret puan kazandırır.
/// </summary>
public class PracticeService(IAppDbContext db, IMlService ml, ICurrentUser currentUser)
{
    public async Task<PracticeResultDto> PracticeAsync(string studentId, PracticeRequest request, CancellationToken ct)
    {
        currentUser.EnsureCanAccessStudent(studentId);
        var student = await db.Students.Include(s => s.Words).FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");

        // Kelimenin tanıma modelindeki işaret adı (ML'den gelir: "bak" -> "bakmak"); yoksa kökten tahmin
        var target = student.Words.FirstOrDefault(w => w.Root == request.Root)?.Sign ?? ToSign(request.Root);
        // Çeldiriciler de modelin tanıdığı, öğrencinin öğrendiği kelimelerden
        var distractors = student.Words
            .Where(w => w.Status == WordStatus.Learned && w.Root != request.Root && w.Sign is not null && w.Sign != target)
            .Select(w => w.Sign!).Distinct().Take(3);
        var candidates = new List<string> { target };
        candidates.AddRange(distractors);

        var recognition = await ml.RecognizeAsync(new MlRecognizeRequest(request.Frames, candidates), ct);
        // Soru cevabındaki gibi: düşük güvenli tahmin, aday kümesi dar olsa da doğru sayılmaz
        var correct = recognition.Prediction == target
            && recognition.Confidence >= Kopru.Application.Assignments.AssignmentService.MinSignConfidence;
        if (correct)
        {
            student.RecordCorrectSign();
            student.AddXp(XpRules.PracticeSuccess, Clock.Today);
            await db.SaveChangesAsync(ct);
        }
        return new PracticeResultDto(recognition.Prediction, correct, recognition.Confidence);
    }

    /// <summary>Kökü AUTSL işaret adına çevirir: öğretmen → ogretmen</summary>
    public static string ToSign(string root) =>
        root.Replace('ö', 'o').Replace('ü', 'u').Replace('ş', 's').Replace('ç', 'c').Replace('ğ', 'g').Replace('ı', 'i');
}
