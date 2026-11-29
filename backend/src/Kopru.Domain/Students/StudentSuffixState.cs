namespace Kopru.Domain.Students;

public enum SuffixStatus
{
    Locked,
    Introduced,
    Practicing,
    Mastered,
}

/// <summary>Bir ek denemesinin sonucu (ML katmanındaki hata sınıflandırıcıyla aynı türler).</summary>
public enum SuffixErrorType
{
    Correct,
    /// <summary>Ek hiç yok: "kütüphane" (hedef "kütüphaneye"). En ağır işlev hatası.</summary>
    Omission,
    /// <summary>Aynı yuvaya başka ek: "kütüphanede"</summary>
    WrongFunction,
    /// <summary>Doğru işlev, yanlış varyant: "kütüphanea"</summary>
    WrongForm,
    /// <summary>Gerekmeyen ek: "Ayşeye"</summary>
    Extra,
}

/// <summary>Alıştırma türü: hangi beceriyi ölçtüğü güncelleme kuralını belirler.</summary>
public enum SuffixActivity
{
    /// <summary>Ek avı: metinde eki fark etme (işlev, hafif)</summary>
    Hunt,
    /// <summary>Anlamını seç (işlev)</summary>
    Meaning,
    /// <summary>Uyumla (biçim)</summary>
    Harmony,
    /// <summary>İşaretten Türkçeye (üretim: işlev + biçim)</summary>
    Production,
    /// <summary>Serbest yazma (üretim)</summary>
    Write,
}

public enum SuffixSkill
{
    Function,
    Form,
    Both,
}

/// <summary>Ek denemesi olayı: öğretmen raporu ve hata dağılımı bunlardan hesaplanır.</summary>
public record SuffixAttempt(
    string SuffixCode,
    SuffixActivity Activity,
    string ExpectedSurface,
    string? GivenSurface,
    SuffixErrorType ErrorType,
    SuffixSkill Skill,
    string ContextId,
    DateTimeOffset CreatedAt);

/// <summary>
/// Bir öğrencinin bir eki ne kadar bildiği (WordMastery'nin ek karşılığı). İki ayrı beceri:
/// işlev (pFunction: ne zaman kullanılır?) ve biçim (pForm: hangi varyant?).
/// Durumlar: Locked → Introduced (köprü kartı görüldü) → Practicing (ilk deneme) → Mastered.
/// Kilitli ama açılmış ek: Status = Locked, UnlockedAt dolu (köprü kartını bekliyor).
/// </summary>
public class StudentSuffixState
{
    public const double Min = 0.05;
    public const double Max = 0.95;
    public const double Initial = 0.3;
    public const double MasteryThreshold = 0.8;
    public const int RecentWindow = 5;
    public const int RecentErrorsToRelapse = 2;

    private StudentSuffixState() { }

    public StudentSuffixState(string studentId, string suffixCode, SuffixStatus status, int order,
        double pFunction = Initial, double pForm = Initial)
    {
        StudentId = studentId;
        SuffixCode = suffixCode;
        Status = status;
        Order = order;
        PFunction = pFunction;
        PForm = pForm;
        if (status != SuffixStatus.Locked) UnlockedAt = DateTimeOffset.UtcNow;
    }

    public string StudentId { get; private set; } = "";
    public string SuffixCode { get; private set; } = "";
    public double PFunction { get; private set; }
    public double PForm { get; private set; }
    public SuffixStatus Status { get; private set; }
    /// <summary>Hata türü başına sayaç ("Omission" → 3)</summary>
    public Dictionary<string, int> ErrorCounts { get; private set; } = [];
    public int Attempts { get; private set; }
    public DateTimeOffset? LastSeenAt { get; private set; }
    public DateTimeOffset? UnlockedAt { get; private set; }
    /// <summary>Öğretmenin belirlediği sıra (yol haritasında)</summary>
    public int Order { get; private set; }
    /// <summary>En az bir üretim alıştırmasında doğru (Mastered için gerekli)</summary>
    public bool ProductionCorrect { get; private set; }
    /// <summary>Son denemelerin doğru/yanlış sonucu (en yenisi sonda)</summary>
    public List<bool> Recent { get; private set; } = [];

    public bool IsUnlocked => UnlockedAt is not null || Status != SuffixStatus.Locked;

    public void Unlock() => UnlockedAt ??= DateTimeOffset.UtcNow;

    /// <summary>Köprü kartı gösterildi.</summary>
    public void Introduce()
    {
        if (!IsUnlocked) throw new InvalidOperationException($"{SuffixCode} eki henüz açılmadı.");
        UnlockedAt ??= DateTimeOffset.UtcNow;
        if (Status == SuffixStatus.Locked) Status = SuffixStatus.Introduced;
        LastSeenAt = DateTimeOffset.UtcNow;
    }

    public void SetOrder(int order) => Order = order;

    /// <summary>
    /// Denemeyi uygular (kurallar: docs/ek-koprusu-plan.md, talimat 3.2). canStartPracticing = false ise
    /// (aynı anda en fazla 2 ek çalışılır) olasılıklar güncellenir ama durum Introduced kalır.
    /// </summary>
    public void Apply(SuffixActivity activity, SuffixErrorType error, bool canStartPracticing = true)
    {
        Attempts++;
        LastSeenAt = DateTimeOffset.UtcNow;
        var key = error.ToString();
        ErrorCounts[key] = ErrorCounts.GetValueOrDefault(key) + 1;

        switch (error)
        {
            case SuffixErrorType.Correct when activity == SuffixActivity.Hunt:
                PFunction += 0.05;
                break;
            case SuffixErrorType.Correct when activity == SuffixActivity.Meaning:
                PFunction += 0.10;
                break;
            case SuffixErrorType.Correct when activity == SuffixActivity.Harmony:
                PForm += 0.10;
                break;
            case SuffixErrorType.Correct:  // üretim: işaretten Türkçeye, yazma
                PFunction += 0.15;
                PForm += 0.10;
                ProductionCorrect = true;
                break;
            case SuffixErrorType.Omission:
                PFunction -= 0.20;
                break;
            case SuffixErrorType.WrongFunction:
                PFunction -= 0.15;
                break;
            case SuffixErrorType.WrongForm:
                PForm -= 0.15;
                break;
            case SuffixErrorType.Extra:
                PFunction -= 0.05;
                break;
        }
        PFunction = Math.Round(Math.Clamp(PFunction, Min, Max), 3);
        PForm = Math.Round(Math.Clamp(PForm, Min, Max), 3);

        Recent.Add(error == SuffixErrorType.Correct);
        if (Recent.Count > RecentWindow) Recent.RemoveAt(0);

        UpdateStatus(canStartPracticing);
    }

    private void UpdateStatus(bool canStartPracticing)
    {
        if (Status == SuffixStatus.Locked) Introduce();
        if (Status == SuffixStatus.Introduced && canStartPracticing) Status = SuffixStatus.Practicing;
        if (Status == SuffixStatus.Practicing && PFunction >= MasteryThreshold && PForm >= MasteryThreshold && ProductionCorrect)
            Status = SuffixStatus.Mastered;
        else if (Status == SuffixStatus.Mastered && Recent.Count(r => !r) >= RecentErrorsToRelapse)
            Status = SuffixStatus.Practicing;
    }

    /// <summary>Seed verisi için: geçmiş denemelerin özeti.</summary>
    public void SeedHistory(Dictionary<string, int> errorCounts, bool productionCorrect, IEnumerable<bool> recent)
    {
        ErrorCounts = new Dictionary<string, int>(errorCounts);
        Attempts = errorCounts.Values.Sum();
        ProductionCorrect = productionCorrect;
        Recent = recent.TakeLast(RecentWindow).ToList();
        LastSeenAt = DateTimeOffset.UtcNow.AddDays(-1);
    }
}
