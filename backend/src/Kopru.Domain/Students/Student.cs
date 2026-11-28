using Kopru.Domain.Common;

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

    public IEnumerable<string> KnownRoots =>
        Words.Where(w => w.Status == WordStatus.Learned).Select(w => w.Root);

    public WordMastery WordFor(string root, string? pictogramUrl = null)
    {
        var word = Words.FirstOrDefault(w => w.Root == root);
        if (word is null)
        {
            word = new WordMastery(Id, root, WordStatus.Unknown, pictogramUrl);
            Words.Add(word);
        }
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

    /// <summary>En çok dokunulan, henüz öğrenilmemiş kelime.</summary>
    public string? StruggleWord =>
        Words.Where(w => w.Status != WordStatus.Learned && w.TapCount > 0)
            .OrderByDescending(w => w.TapCount)
            .Select(w => w.Root)
            .FirstOrDefault();
}
