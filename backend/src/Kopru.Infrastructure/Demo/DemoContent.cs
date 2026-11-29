using Kopru.Domain.Texts;

namespace Kopru.Infrastructure.Demo;

/// <summary>
/// Demo senaryosu: "Ayşe hastanede" metni Ali, Ece ve Mert için farklı uyarlanır.
/// Seed verisi ve sahte ML servisi bu içeriği kullanır. Frontend'deki src/api/mock.ts ile aynı.
/// Öğretilen yeni kelimelerin (hemşire, muayene, ateş) hepsinin TİD Sözlüğü'nde videosu var;
/// soruların cevapları (baba, ilaç) AUTSL'de, öğrenci işaretle cevap verebilir. Ayrıntı: ml/demo_onerisi.md
/// </summary>
public static class DemoContent
{
    public const string Title = "Ayşe hastanede";

    public const string Original =
        "Ayşe bir gece çok hasta oldu. Ateşi yükseldi ve başı ağrıdı. Sabah babasıyla birlikte hastaneye gitti. Önce bir hemşire Ayşe'nin ateşine baktı. Sonra doktor onu dikkatle muayene etti ve ona bir ilaç verdi. Ayşe eve dönünce ilacını içti ve erken uyudu.";

/// <summary>frontend/public/pictograms/ içindeki somut nesneler: Google Noto Emoji SVG (ASCII adla).</summary>
    private static readonly HashSet<string> NotoPictos =
        ["kitap", "ev", "okul", "kalem", "anne", "ogretmen", "doktor", "arkadas", "sehir", "hafta", "mutlu", "pazar", "eczane", "hemsire", "hastane", "ilac", "ates", "hasta", "baba", "gece", "sabah", "uyu", "para", "hediye", "muayene"];

    /// <summary>frontend/public/pictograms/ içindeki fiiller ve özel kavramlar: ARASAAC PNG (ASCII adla).</summary>
    private static readonly HashSet<string> LocalPictos =
        ["aile", "al", "git", "gorevli", "kutuphane", "raf", "bak", "getir", "gotur", "odunc"];

    /// <summary>
    /// ARASAAC pictogram numaraları (arasaac.org, CC BY-NC-SA; indirilmez, oradan gösterilir).
    /// Canlı uyarlamada ML servisinden gelir; burası sadece seed için. Kaynak: ml/data/arasaac.json
    /// </summary>
    private static readonly Dictionary<string, int> ArasaacPictos = new()
    {
        ["hemşire"] = 2375, ["muayene"] = 27142, ["ateş"] = 5470, ["hastane"] = 3116, ["ilaç"] = 30116,
        ["hasta"] = 3308, ["baba"] = 2497, ["anne"] = 2458, ["gece"] = 7181, ["sabah"] = 25704, ["uyu"] = 2369,
        ["bak"] = 2474, ["ver"] = 17038, ["para"] = 4630, ["hediye"] = 3149, ["pazar"] = 32942,
    };

    /// <summary>Kökün görseli: önce yerel dosya, yoksa ARASAAC (ML servisindeki kok._picto ile aynı kural).</summary>
    public static string? Picto(string root)
    {
        var ascii = root.ToLower(new System.Globalization.CultureInfo("tr-TR"))
            .Replace('ç', 'c').Replace('ğ', 'g').Replace('ı', 'i').Replace('ö', 'o').Replace('ş', 's').Replace('ü', 'u');
        if (NotoPictos.Contains(ascii)) return $"/pictograms/{ascii}.svg";
        if (LocalPictos.Contains(ascii)) return $"/pictograms/{ascii}.png";
        return ArasaacPictos.TryGetValue(root, out var id) ? $"https://static.arasaac.org/pictograms/{id}/{id}_300.png" : null;
    }

    /// <summary>
    /// ML servisinden ya da alıştırma bankasından gelen resim adresini bizim sıramıza çevirir:
    /// Noto SVG ya da yerel ARASAAC PNG varsa o, yoksa gelen adres. Silinmiş yerel PNG adresi kalmaz.
    /// </summary>
    public static string? ResolvePicto(string root, string? fromSource)
    {
        var ours = Picto(root);
        if (ours is not null && ours.StartsWith('/')) return ours;
        return fromSource is not null && fromSource.StartsWith("/pictograms/") ? ours : fromSource ?? ours;
    }

    /// <summary>
    /// T.C. Aile ve Sosyal Hizmetler Bakanlığı, Güncel TİD Sözlüğü videoları (indirilmez, oradan oynatılır).
    /// Canlı uyarlamada adresler ML servisinden gelir; burası sadece seed için. Kaynak: ml/data/tid_sozluk.json
    /// </summary>
    private static readonly Dictionary<string, string> SignVideos = new()
    {
        ["hemşire"] = "1565/degiske/1565-01_cr_0.5.mp4",
        ["muayene"] = "1181/degiske/1181-01_cr_0.5.mp4",
        ["ateş"] = "0746/degiske/746-01_cr_0.5.mp4",
        ["hastane"] = "0318/degiske/318-01_cr_0.5.mp4",
        ["doktor"] = "0157/degiske/157-01_cr_0.5.mp4",
        ["ilaç"] = "0889/degiske/889-01_cr_0.5.mp4",
        ["hasta"] = "0054/degiske/54-01_cr_0.5.mp4",
        ["baba"] = "0025/degiske/25-01_cr_0.5.mp4",
        ["anne"] = "0038/degiske/38-01_cr_0.5.mp4",
        ["git"] = "0005/degiske/05-01_cr_0.5.mp4",
        ["ev"] = "0073/degiske/73-01_cr_0.5.mp4",
        ["gece"] = "0733/degiske/733-01_cr_0.5.mp4",
        ["sabah"] = "0282/degiske/282-01_cr_0.5.mp4",
        ["uyu"] = "0284/degiske/284-01_cr_0.5.mp4",
        ["bak"] = "0013/degiske/13-01_cr_0.5.mp4",
        ["ver"] = "0018/degiske/18-01_cr_0.5.mp4",
        ["gel"] = "0020/degiske/20-01_cr_0.5.mp4",
        ["arkadaş"] = "0055/degiske/55-01_cr_0.5.mp4",
        ["öğretmen"] = "0094/degiske/94-01_cr_0.5.mp4",
        ["kitap"] = "0061/degiske/61-01_cr_0.5.mp4",
        ["okul"] = "0041/degiske/41-01_cr_0.5.mp4",
        ["kalem"] = "0782/degiske/782-01_cr_0.5.mp4",
        ["aile"] = "0074/degiske/74-01_cr_0.5.mp4",
        ["al"] = "0044/degiske/44-01_cr_0.5.mp4",
        ["mutlu"] = "0237/degiske/237-01_cr_0.5.mp4",
        ["iyi"] = "0033/degiske/33-01_cr_0.5.mp4",
        ["para"] = "0045/degiske/45-01_cr_0.5.mp4",
        ["hediye"] = "0515/degiske/515-01_cr_0.5.mp4",
        ["pazar"] = "1264/degiske/1264-03_cr_0.5.mp4",
    };

    public static string? Video(string root) =>
        SignVideos.TryGetValue(root, out var path) ? $"https://tidsozluk.aile.gov.tr/vidz_proc/{path}" : null;

    private static readonly Dictionary<string, (string Root, string? Suffix, string? Meaning, string? Code)> Lexicon = new()
    {
        ["hasta"] = ("hasta", null, null, null),
        ["ateşi"] = ("ateş", "-i", "onun", null),
        ["babasıyla"] = ("baba", "-sıyla", "onunla birlikte", null),
        ["hastaneye"] = ("hastane", "-ye", "bir yere doğru", "DAT"),
        ["gitti"] = ("git", "-ti", "geçmişte oldu", "PAST"),
        ["hemşire"] = ("hemşire", null, null, null),
        ["ayşe'ye"] = ("ayşe", "-ye", "ona doğru", "DAT"),
        ["baktı"] = ("bak", "-tı", "geçmişte oldu", "PAST"),
        ["doktor"] = ("doktor", null, null, null),
        ["muayene"] = ("muayene", null, null, null),
        ["ilaç"] = ("ilaç", null, null, null),
        ["verdi"] = ("ver", "-di", "geçmişte oldu", "PAST"),
        ["eve"] = ("ev", "-e", "bir yere doğru", "DAT"),
        ["gece"] = ("gece", null, null, null),
        ["sabah"] = ("sabah", null, null, null),
        ["uyudu"] = ("uyu", "-du", "geçmişte oldu", "PAST"),
    };

    /// <summary>"*kelime" yeni kelimeyi işaretler.</summary>
    public static List<Word> Words(string sentence) =>
        sentence.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(token =>
        {
            var isNew = token.StartsWith('*');
            var surface = isNew ? token[1..] : token;
            var key = surface.ToLower(new System.Globalization.CultureInfo("tr-TR")).TrimEnd('.', ',', '!', '?');
            return Lexicon.TryGetValue(key, out var x)
                ? new Word(surface, x.Root, isNew, x.Suffix, x.Meaning, Picto(x.Root), Video(x.Root), SuffixesOf(surface, x.Suffix, x.Code))
                : new Word(surface, key, isNew, PictogramUrl: Picto(key), SignVideoUrl: Video(key));
        }).ToList();

    // Ek Köprüsü: canlı uyarlamada ek dizisi ML'den gelir (ml/ekler.py); seed için sözcük tablosundaki tek ek
    private static readonly Dictionary<string, string> Tags = new() { ["DAT"] = "Dat", ["PAST"] = "Past" };

    private static List<WordSuffix>? SuffixesOf(string surface, string? suffix, string? code)
    {
        if (suffix is null) return null;
        var bare = surface.TrimEnd('.', ',', '!', '?');
        var s = suffix.TrimStart('-');
        return [new WordSuffix(s, code is null ? "" : Tags[code], code, bare.Length - s.Length, bare.Length)];
    }

    private static AnswerOption Option(string sign, string label) => new(sign, label, Picto(label));

    public static List<Question> Questions() =>
    [
        new("q1", "Ayşe kiminle hastaneye gitti?",
            [Option("baba", "baba"), Option("anne", "anne"), Option("arkadas", "arkadaş"), Option("ogretmen", "öğretmen")],
            "baba", "baba"),
        new("q2", "Doktor Ayşe'ye ne verdi?",
            [Option("ilac", "ilaç"), Option("kitap", "kitap"), Option("para", "para"), Option("hediye", "hediye")],
            "ilac", "ilaç"),
    ];

    public static readonly Dictionary<string, string> AdaptedFor = new()
    {
        ["ali"] = "Ayşe bir gece hasta oldu. Sabah babasıyla hastaneye gitti. Bir *hemşire Ayşe'ye baktı. Doktor onu *muayene etti ve ona bir ilaç verdi.",
        ["ece"] = "Ayşe bir gece çok hasta oldu. *Ateşi yükseldi ve başı ağrıdı. Sabah babasıyla birlikte hastaneye gitti. Önce bir *hemşire Ayşe'nin ateşine baktı. Sonra doktor onu dikkatle *muayene etti ve ona bir ilaç verdi. Ayşe eve dönünce ilacını içti.",
        ["mert"] = "Ayşe bir gece çok hasta oldu. *Ateşi vardı. Sabah babasıyla hastaneye gitti. Bir *hemşire Ayşe'ye baktı. Sonra doktor onu *muayene etti ve ona bir ilaç verdi. Ayşe eve gelip uyudu.",
    };

    /// <summary>Bilinen kelime sayısına göre en yakın demo uyarlaması.</summary>
    public static string AdaptationForKnownCount(int known) =>
        known < 200 ? AdaptedFor["ali"] : known >= 350 ? AdaptedFor["ece"] : AdaptedFor["mert"];
}
