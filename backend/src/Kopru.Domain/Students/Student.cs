using Kopru.Domain.Common;
using Kopru.Domain.Suffixes;

namespace Kopru.Domain.Students;

public class Student : AggregateRoot
{
    private Student() { }

    public Student(string id, string name, int knownWordCount)
    {
        Id = id;
        Name = name;
        KnownWordCount = knownWordCount;
    }

    public string Id { get; private set; } = "";
    public string Name { get; private set; } = "";
    public int KnownWordCount { get; private set; }
    public List<WordMastery> Words { get; private set; } = [];
    public List<ReadingRecord> History { get; private set; } = [];
    /// <summary>Ek Köprüsü: her ek için durum (WordMastery'nin ek karşılığı)</summary>
    public List<StudentSuffixState> Suffixes { get; private set; } = [];
    /// <summary>Ek denemeleri (olay günlüğü): hata dağılımı ve öğretmen özeti bunlardan</summary>
    public List<SuffixAttempt> SuffixAttempts { get; private set; } = [];

    /// <summary>Aynı anda en fazla bu kadar ek çalışılır: öğrenciye çok fazla yeni ek birden verilmez.</summary>
    public const int MaxPracticingSuffixes = 2;

    public IEnumerable<string> KnownRoots =>
        Words.Where(w => w.Status == WordStatus.Learned).Select(w => w.Root);

    public WordMastery WordFor(string root, string? pictogramUrl = null, string? signVideoUrl = null, string? sign = null)
    {
        var word = Words.FirstOrDefault(w => w.Root == root);
        if (word is null)
        {
            word = new WordMastery(Id, root, WordStatus.Unknown, pictogramUrl, signVideoUrl, sign);
            Words.Add(word);
        }
        else word.FillMedia(pictogramUrl, signVideoUrl, sign);
        return word;
    }

    /// <returns>Kelime bu cevapla öğrenildiyse true.</returns>
    public bool RecordAnswer(string root, bool correct)
    {
        if (!WordFor(root).RecordAnswer(correct)) return false;
        KnownWordCount++;
        return true;
    }

    // ---- Oyunlaştırma: puan, seviye, günlük seri, rozetler ----

    public const int XpPerLevel = 100;

    public int Xp { get; private set; }
    public int StreakDays { get; private set; }
    public DateOnly? LastActiveOn { get; private set; }
    public int BestGameScore { get; private set; }
    public int CorrectSigns { get; private set; }
    public List<EarnedBadge> Badges { get; private set; } = [];

    public int Level => Xp / XpPerLevel + 1;

    /// <summary>Puan ekler, günlük seriyi günceller, kazanılan rozetleri verir.</summary>
    /// <returns>Bu işlemle yeni kazanılan rozetler.</returns>
    public List<string> AddXp(int amount, DateOnly today)
    {
        if (amount > 0) Xp += amount;
        if (LastActiveOn != today)
        {
            StreakDays = LastActiveOn == today.AddDays(-1) ? StreakDays + 1 : 1;
            LastActiveOn = today;
        }
        return EvaluateBadges(today);
    }

    public void RecordCorrectSign() => CorrectSigns++;

    public List<string> RecordGame(int score, DateOnly today)
    {
        BestGameScore = Math.Max(BestGameScore, score);
        return AddXp(score / 5, today);
    }

    public bool EarnBadge(string id, DateOnly today)
    {
        if (Badges.Any(b => b.Id == id)) return false;
        Badges.Add(new EarnedBadge(id, today));
        return true;
    }

    private List<string> EvaluateBadges(DateOnly today)
    {
        var learned = Words.Count(w => w.Status == WordStatus.Learned);
        var earned = new List<string>();
        void Check(string id, bool condition)
        {
            if (condition && EarnBadge(id, today)) earned.Add(id);
        }
        Check(BadgeCatalog.FirstStep, Xp > 0);
        Check(BadgeCatalog.Words5, learned >= 5);
        Check(BadgeCatalog.Words10, learned >= 10);
        Check(BadgeCatalog.Streak3, StreakDays >= 3);
        Check(BadgeCatalog.Game100, BestGameScore >= 100);
        Check(BadgeCatalog.Signs10, CorrectSigns >= 10);
        return earned;
    }

    // Seed verisi için
    public void SetProgress(int xp, int streakDays, DateOnly lastActiveOn, int bestGameScore, int correctSigns)
    {
        Xp = xp;
        StreakDays = streakDays;
        LastActiveOn = lastActiveOn;
        BestGameScore = bestGameScore;
        CorrectSigns = correctSigns;
    }

    public void AddReading(ReadingRecord record) => History.Add(record);

    /// <summary>Envanterdeki her ek için durum yoksa oluşturur: 1. basamak Introduced, diğerleri Locked, olasılıklar 0.3.</summary>
    public void EnsureSuffixStates(IEnumerable<Suffix> inventory)
    {
        var order = Suffixes.Count;
        foreach (var s in inventory.OrderBy(s => s.Level))
        {
            if (Suffixes.Any(x => x.SuffixCode == s.Code)) continue;
            Suffixes.Add(new StudentSuffixState(Id, s.Code, s.Level == 1 ? SuffixStatus.Introduced : SuffixStatus.Locked, order++));
        }
    }

    public StudentSuffixState SuffixFor(string code) =>
        Suffixes.FirstOrDefault(s => s.SuffixCode == code) ?? throw new KeyNotFoundException($"Ek bulunamadı: {code}");

    public int PracticingSuffixCount => Suffixes.Count(s => s.Status == SuffixStatus.Practicing);

    /// <summary>Öğretmen eki elle açar (önkoşullar tamamlanmamış olsa da). Köprü kartı görülünce Introduced olur.</summary>
    public void UnlockSuffix(string code) => SuffixFor(code).Unlock();

    /// <summary>Öğrenci köprü kartını gördü.</summary>
    public void IntroduceSuffix(string code) => SuffixFor(code).Introduce();

    /// <summary>Öğretmen yol haritasındaki sırayı değiştirir. Listede olmayan ekler sona eklenir.</summary>
    public void ReorderSuffixes(IReadOnlyList<string> codes)
    {
        var rest = Suffixes.Where(s => !codes.Contains(s.SuffixCode)).OrderBy(s => s.Order).ToList();
        var order = 0;
        foreach (var code in codes) SuffixFor(code).SetOrder(order++);
        foreach (var s in rest) s.SetOrder(order++);
    }

    /// <summary>
    /// Ek denemesini kaydeder ve durumu günceller. Ek ustalaşırsa önkoşulu tamamlanan ekler açılır.
    /// Aynı anda en fazla <see cref="MaxPracticingSuffixes"/> ek Practicing olabilir; fazlası Introduced kalır.
    /// </summary>
    public void RecordSuffixAttempt(SuffixAttempt attempt, IReadOnlyCollection<Suffix> inventory)
    {
        var state = SuffixFor(attempt.SuffixCode);
        if (!state.IsUnlocked) throw new InvalidOperationException($"{attempt.SuffixCode} eki henüz açılmadı.");
        var wasMastered = state.Status == SuffixStatus.Mastered;
        var canStart = state.Status != SuffixStatus.Introduced && state.Status != SuffixStatus.Locked
            || PracticingSuffixCount < MaxPracticingSuffixes;
        state.Apply(attempt.Activity, attempt.ErrorType, canStart);
        SuffixAttempts.Add(attempt);

        if (!wasMastered && state.Status == SuffixStatus.Mastered)
        {
            var mastered = Suffixes.Where(s => s.Status == SuffixStatus.Mastered).Select(s => s.SuffixCode).ToHashSet();
            foreach (var s in inventory.Where(s => s.Prerequisites.All(mastered.Contains)))
                Suffixes.FirstOrDefault(x => x.SuffixCode == s.Code && !x.IsUnlocked)?.Unlock();
        }
    }

    /// <summary>En çok dokunulan, henüz öğrenilmemiş kelime.</summary>
    public string? StruggleWord =>
        Words.Where(w => w.Status != WordStatus.Learned && w.TapCount > 0)
            .OrderByDescending(w => w.TapCount)
            .Select(w => w.Root)
            .FirstOrDefault();
}
