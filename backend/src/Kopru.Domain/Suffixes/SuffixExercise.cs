using Kopru.Domain.Common;
using Kopru.Domain.Students;

namespace Kopru.Domain.Suffixes;

/// <summary>
/// Öğrenciye üretilmiş bir ek alıştırması. İçerik alıştırma bankasından (data/seed/suffix_exercises.json)
/// ItemId ile gelir; doğru biçimler ve çeldiriciler ML'in morfoloji katmanında üretilip doğrulandı.
/// </summary>
public class SuffixExercise : AggregateRoot
{
    private SuffixExercise() { }

    public SuffixExercise(string id, string studentId, SuffixActivity type, string itemId, string? suffixCode)
    {
        Id = id;
        StudentId = studentId;
        Type = type;
        ItemId = itemId;
        SuffixCode = suffixCode;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public string Id { get; private set; } = "";
    public string StudentId { get; private set; } = "";
    public SuffixActivity Type { get; private set; }
    public string ItemId { get; private set; } = "";
    /// <summary>Tek ekli alıştırmalarda (anlam, uyum) ölçülen ek</summary>
    public string? SuffixCode { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public int Submissions { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }

    /// <summary>Cevap verildi. Üretim alıştırmasında öğrenci düzeltip tekrar gönderebilir.</summary>
    public void RecordSubmission(bool allCorrect)
    {
        Submissions++;
        if (allCorrect) CompletedAt ??= DateTimeOffset.UtcNow;
    }
}
