using Kopru.Domain.Texts;

namespace Kopru.Infrastructure.Demo;

/// <summary>
/// Demo resim kuralı: Köprü sembolleri (frontend/public/pictograms), yoksa ARASAAC. Demo metinleri ve öğrenci kelimeleri
/// data/seed/demo_texts.json'da (DemoTexts).
/// </summary>
public static class DemoContent
{
/// <summary>Sembolü olmayan birkaç kelime: Google Noto Emoji SVG (ASCII adla).</summary>
    private static readonly HashSet<string> NotoPictos = ["ates", "ilac", "para", "hediye"];

    /// <summary>frontend/public/pictograms/ içindeki Köprü sembolleri: PNG (ASCII adla).</summary>
    private static readonly HashSet<string> LocalPictos =
        ["aile", "al", "anne", "arkadas", "baba", "bak", "doktor", "eczane", "ev", "gece", "gel", "getir", "git", "gorevli", "gotur", "hafta", "hastane", "hasta", "hemsire", "kalem", "kitap", "kutuphane", "muayene", "mutlu", "odunc", "ogretmen", "okul", "pazar", "raf", "sabah", "sehir", "uyu", "ver", "park", "top", "kopek", "kedi", "elma", "ekmek", "otobus", "canta", "kos"];

    /// <summary>
    /// ARASAAC pictogram numaraları (arasaac.org, CC BY-NC-SA; indirilmez, oradan gösterilir).
    /// Canlı uyarlamada ML servisinden gelir; burası sadece seed için. Kaynak: ml/data/arasaac.json
    /// </summary>
    private static readonly Dictionary<string, int> ArasaacPictos = new()
    {
        ["ateş"] = 5470, ["ilaç"] = 30116, ["para"] = 4630, ["hediye"] = 3149,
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
}
