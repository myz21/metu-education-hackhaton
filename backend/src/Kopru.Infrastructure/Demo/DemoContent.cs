using Kopru.Domain.Texts;

namespace Kopru.Infrastructure.Demo;

/// <summary>
/// Demo senaryosu: "Ayşe kütüphanede" metni Ali, Ece ve Mert için farklı uyarlanır.
/// Seed verisi ve sahte ML servisi bu içeriği kullanır. Frontend'deki src/api/mock.ts ile aynı.
/// </summary>
public static class DemoContent
{
    public const string Title = "Ayşe kütüphanede";

    public const string Original =
        "Ayşe hafta sonu ailesiyle birlikte şehir kütüphanesine gitti. Raflardaki kitaplara tek tek baktı ve görevliden iki kitap ödünç aldı. Kitapları iki hafta sonra geri getirecek.";

    // Somut nesneler Google Noto Emoji (SVG), fiiller ve özel kavramlar ARASAAC (PNG).
    private static readonly HashSet<string> Noto =
        ["kitap", "ev", "okul", "kalem", "anne", "ogretmen", "doktor", "arkadas", "sehir", "hafta", "mutlu", "pazar", "eczane"];

    public static string Picto(string name) => $"/pictograms/{name}.{(Noto.Contains(name) ? "svg" : "png")}";

    private static readonly Dictionary<string, (string Root, string? Suffix, string? Meaning, string? Picto)> Lexicon = new()
    {
        ["ailesiyle"] = ("aile", "-siyle", "onunla birlikte", "aile"),
        ["annesiyle"] = ("anne", "-siyle", "onunla birlikte", "anne"),
        ["kütüphaneye"] = ("kütüphane", "-ye", "bir yere doğru", "kutuphane"),
        ["görevliden"] = ("görevli", "-den", "birinden, bir yerden", "gorevli"),
        ["raflardaki"] = ("raf", "-lardaki", "birçok rafın üstündeki", "raf"),
        ["kitap"] = ("kitap", null, null, "kitap"),
        ["kitaplara"] = ("kitap", "-lara", "birçok kitaba doğru", "kitap"),
        ["kitapları"] = ("kitap", "-ları", "birçok kitabı", "kitap"),
        ["gitti"] = ("git", "-ti", "geçmişte oldu", "git"),
        ["aldı"] = ("al", "-dı", "geçmişte oldu", "al"),
        ["eve"] = ("ev", "-e", "bir yere doğru", "ev"),
        ["şehirdeki"] = ("şehir", "-deki", "onun içindeki", "sehir"),
        ["baktı"] = ("bak", "-tı", "geçmişte oldu", "bak"),
        ["ödünç"] = ("ödünç", null, null, "odunc"),
        ["hafta"] = ("hafta", null, null, "hafta"),
        ["getirecek"] = ("getir", "-ecek", "gelecekte olacak", "getir"),
        ["götürdü"] = ("götür", "-dü", "geçmişte oldu", "gotur"),
        ["mutluydu"] = ("mutlu", "-ydu", "geçmişte öyleydi", "mutlu"),
    };

    /// <summary>"*kelime" yeni kelimeyi işaretler.</summary>
    public static List<Word> Words(string sentence) =>
        sentence.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(token =>
        {
            var isNew = token.StartsWith('*');
            var surface = isNew ? token[1..] : token;
            var key = surface.ToLower(new System.Globalization.CultureInfo("tr-TR")).TrimEnd('.', ',', '!', '?');
            return Lexicon.TryGetValue(key, out var x)
                ? new Word(surface, x.Root, isNew, x.Suffix, x.Meaning, x.Picto is null ? null : Picto(x.Picto))
                : new Word(surface, key, isNew);
        }).ToList();

    private static AnswerOption Option(string sign, string label) => new(sign, label, Picto(sign));

    public static List<Question> Questions() =>
    [
        new("q1", "Ayşe ne aldı?",
            [Option("kitap", "kitap"), Option("kalem", "kalem"), Option("ev", "ev"), Option("okul", "okul")],
            "kitap", "kitap"),
        new("q2", "Ayşe kiminle gitti?",
            [Option("arkadas", "arkadaş"), Option("aile", "aile"), Option("ogretmen", "öğretmen"), Option("doktor", "doktor")],
            "aile", "aile"),
    ];

    public static readonly Dictionary<string, string> AdaptedFor = new()
    {
        ["ali"] = "Ayşe annesiyle *kütüphaneye gitti. Orada çok kitap vardı. Ayşe bir kitap aldı.",
        ["ece"] = "Ayşe hafta sonu ailesiyle birlikte şehirdeki *kütüphaneye gitti. Raflardaki kitaplara tek tek baktı. Sonra *görevliden iki kitap ödünç aldı. Kitapları iki hafta sonra geri getirecek.",
        ["mert"] = "Ayşe hafta sonu ailesiyle *kütüphaneye gitti. Orada çok kitap vardı. Ayşe *görevliden iki kitap aldı. Kitapları eve götürdü. Ayşe çok mutluydu.",
    };

    /// <summary>Bilinen kelime sayısına göre en yakın demo uyarlaması.</summary>
    public static string AdaptationForKnownCount(int known) =>
        known < 200 ? AdaptedFor["ali"] : known >= 350 ? AdaptedFor["ece"] : AdaptedFor["mert"];
}
