namespace Kopru.Domain.Students;

/// <summary>
/// Bir öğrencinin bir kelimeyi ne kadar bildiği. Durum geçişleri (State) burada:
/// Bilinmiyor → Öğreniliyor: metinde yeni kelime olarak gösterildi
/// Öğreniliyor → Öğrenildi: iki soruda doğru cevap
/// Öğreniliyor → Bilinmiyor: yanlış cevap ya da kelimeye dokunuldu
/// Öğrenildi → Öğreniliyor: sonradan yanlış cevap
/// </summary>
public class WordMastery
{
    public const int CorrectAnswersToLearn = 2;

    private WordMastery() { }

    public WordMastery(string studentId, string root, WordStatus status, string? pictogramUrl = null, string? signVideoUrl = null,
        string? sign = null)
    {
        StudentId = studentId;
        Root = root;
        Status = status;
        PictogramUrl = pictogramUrl;
        SignVideoUrl = signVideoUrl;
        Sign = sign;
        if (status == WordStatus.Learned) LearnedAt = DateTimeOffset.UtcNow;
    }

    public string StudentId { get; private set; } = "";
    public string Root { get; private set; } = "";
    public WordStatus Status { get; private set; }
    public int CorrectStreak { get; private set; }
    public int TapCount { get; private set; }
    public string? PictogramUrl { get; private set; }
    /// <summary>TİD Sözlüğü (Aile ve Sosyal Hizmetler Bakanlığı) videosu; ML servisinden gelir.</summary>
    public string? SignVideoUrl { get; private set; }
    /// <summary>Tanıma modelindeki işaret adı (AUTSL). Null ise model bu kelimeyi tanıyamaz: pratik ve oyunda çıkmaz.</summary>
    public string? Sign { get; private set; }
    public DateTimeOffset? LearnedAt { get; private set; }

    /// <summary>Eksik görselleri tamamlar (kelime sözlüğe görselsiz girmiş olabilir); var olanı değiştirmez.</summary>
    public void FillMedia(string? pictogramUrl, string? signVideoUrl, string? sign = null)
    {
        PictogramUrl ??= pictogramUrl;
        SignVideoUrl ??= signVideoUrl;
        Sign ??= sign;
    }

    public void IntroduceAsNew()
    {
        if (Status == WordStatus.Unknown) Status = WordStatus.Learning;
    }

    public void RecordTap()
    {
        TapCount++;
        CorrectStreak = 0;
        if (Status == WordStatus.Learning) Status = WordStatus.Unknown;
    }

    /// <returns>Kelime bu cevapla öğrenildiyse true.</returns>
    public bool RecordAnswer(bool correct)
    {
        if (!correct)
        {
            CorrectStreak = 0;
            Status = Status == WordStatus.Learned ? WordStatus.Learning : WordStatus.Unknown;
            return false;
        }

        CorrectStreak++;
        if (Status == WordStatus.Unknown) Status = WordStatus.Learning;
        if (Status == WordStatus.Learning && CorrectStreak >= CorrectAnswersToLearn)
        {
            Status = WordStatus.Learned;
            LearnedAt = DateTimeOffset.UtcNow;
            return true;
        }
        return false;
    }

    // Seed verisi için: geçmiş bir tarihte öğrenilmiş gibi göster
    public void SetLearnedAt(DateTimeOffset at) => LearnedAt = at;
}
