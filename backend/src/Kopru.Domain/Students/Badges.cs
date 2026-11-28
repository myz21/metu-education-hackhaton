namespace Kopru.Domain.Students;

public record EarnedBadge(string Id, DateOnly EarnedOn);

public record BadgeInfo(string Id, string Title, string Description);

/// <summary>Rozetler. Hepsi gerçek bir başarıya bağlı, para ya da sıralama yok.</summary>
public static class BadgeCatalog
{
    public const string FirstStep = "ilk-adim";
    public const string Words5 = "kelime-5";
    public const string Words10 = "kelime-10";
    public const string Streak3 = "seri-3";
    public const string Perfect = "kusursuz";
    public const string Game100 = "oyun-100";
    public const string Signs10 = "isaret-10";

    public static readonly IReadOnlyList<BadgeInfo> All =
    [
        new(FirstStep, "İlk adım", "İlk puanını kazandın"),
        new(Words5, "5 kelime", "5 kelime öğrendin"),
        new(Words10, "10 kelime", "10 kelime öğrendin"),
        new(Streak3, "3 gün seri", "3 gün üst üste çalıştın"),
        new(Perfect, "Kusursuz", "Bir ödevde bütün soruları ilk denemede bildin"),
        new(Game100, "Yakalama ustası", "Yakala oyununda 100 puan yaptın"),
        new(Signs10, "İşaret ustası", "10 işareti doğru yaptın"),
    ];
}

/// <summary>Puan kuralları tek yerde.</summary>
public static class XpRules
{
    public const int CorrectAnswer = 10;
    public const int WordLearned = 20;
    public const int PerfectAssignment = 20;
    public const int PracticeSuccess = 5;
}
