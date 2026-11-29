namespace Kopru.Domain.Suffixes;

/// <summary>Ek kategorisi: renk ve yuva bu kategoriye göre seçilir.</summary>
public static class SuffixCategory
{
    public const string NounCase = "isim_cekim";
    public const string VerbTense = "fiil_zaman";
    public const string VerbNegation = "fiil_olumsuz";
    public const string Possessive = "iyelik";
    public const string Question = "soru";
}

/// <summary>TİD köprüsünde vurgulanan Türkçe kelime ve eki.</summary>
public record TurkishHighlight(string Word, string Suffix);

/// <summary>
/// Ekin TİD'deki karşılık stratejisi. TİD'de kelimelere ek gelmez; ekin taşıdığı anlam başka yolla
/// (yön, zaman işareti, yüz ifadesi) verilir. Taslaklar Verified = false; öğretmen düzenleyip doğrular.
/// </summary>
public record TidBridge(
    string Strategy,
    List<string> TidGloss,
    int TidHighlightIndex,
    string Turkish,
    TurkishHighlight TurkishHighlight,
    string? VideoRef,
    bool Verified);

/// <summary>
/// Öğrenilecek bir ek birimi. Yüzey biçimine göre değil işlevine göre tanımlanır:
/// -e, -a, -ye, -ya aynı birimin (DAT, yönelme hâli) varyantlarıdır. Seed: data/seed/suffixes.json
/// </summary>
public class Suffix
{
    private Suffix() { }

    public Suffix(string code, string category, string label, string childLabel, string question, List<string> allomorphs,
        List<string> morphTags, int level, List<string> prerequisites, List<string> contrastSet, TidBridge bridge, int position)
    {
        Code = code;
        Position = position;
        Category = category;
        Label = label;
        ChildLabel = childLabel;
        Question = question;
        Allomorphs = allomorphs;
        MorphTags = morphTags;
        Level = level;
        Prerequisites = prerequisites;
        ContrastSet = contrastSet;
        Bridge = bridge;
    }

    public string Code { get; private set; } = "";
    /// <summary>Envanterdeki sıra (data/seed/suffixes.json)</summary>
    public int Position { get; private set; }
    public string Category { get; private set; } = "";
    /// <summary>Öğretmen için ad: "Yönelme hâli"</summary>
    public string Label { get; private set; } = "";
    /// <summary>Çocuk için ad: "bir yere doğru"</summary>
    public string ChildLabel { get; private set; } = "";
    /// <summary>Eksik ek ipucu: "Nereye?"</summary>
    public string Question { get; private set; } = "";
    public List<string> Allomorphs { get; private set; } = [];
    /// <summary>Zeyrek etiketleri (ML servisi eşler)</summary>
    public List<string> MorphTags { get; private set; } = [];
    public int Level { get; private set; }
    public List<string> Prerequisites { get; private set; } = [];
    /// <summary>İşlev alıştırmalarında birlikte sorulan ekler (DAT için LOC, ABL)</summary>
    public List<string> ContrastSet { get; private set; } = [];
    public TidBridge Bridge { get; private set; } = null!;

    /// <summary>Öğretmen köprü kartını düzenler ya da doğrular.</summary>
    public void UpdateBridge(TidBridge bridge) => Bridge = bridge;

    /// <summary>Cümle içinde kullanılan kısa ad: "Yönelme hâli" → "yönelme", "Geçmiş zaman (-di)" → "geçmiş zaman"</summary>
    public string ShortName
    {
        get
        {
            var s = Label.Split(" (")[0].ToLower(new System.Globalization.CultureInfo("tr-TR"));
            foreach (var end in new[] { " hâli", " eki" })
                if (s.EndsWith(end)) s = s[..^end.Length];
            return s;
        }
    }
}
