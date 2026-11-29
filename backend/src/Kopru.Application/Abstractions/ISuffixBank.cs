namespace Kopru.Application.Abstractions;

/// <summary>
/// Ek Köprüsü alıştırma bankası (data/seed/suffix_exercises.json, `python -m ml.ek_bankasi` üretir).
/// Doğru biçimler ve çeldiriciler ML'in morfoloji katmanında üretildi ve Zeyrek ile doğrulandı; her seçenek
/// kendi hata türünü taşır. Bu yüzden seçmeli ve sürüklemeli alıştırmalar ML servisi olmadan sınıflandırılır.
/// </summary>
public interface ISuffixBank
{
    IReadOnlyList<MeaningItem> Meaning { get; }
    IReadOnlyList<HarmonyItem> Harmony { get; }
    IReadOnlyList<ProductionItem> Production { get; }
}

/// <param name="ErrorType">CORRECT, WRONG_FUNCTION, WRONG_FORM</param>
public record BankOption(string Surface, string Suffix, string Code, string ErrorType);

/// <summary>Anlamını seç: "Ayşe hastane___ gitti." (Before, Root, After)</summary>
public record MeaningItem(string Id, string Code, string Before, string Root, string After, List<BankOption> Options, string? PictogramUrl);

/// <summary>Uyumla: kök sabit, işlev belli, doğru varyant seçilir.</summary>
public record HarmonyItem(string Id, string Code, string Root, List<BankOption> Options, string? PictogramUrl);

public record ExpectedSuffix(string Code, string Suffix);

/// <param name="Sign">AUTSL işaret adı (tanıma modeli)</param>
/// <param name="Surface">Türkçe hedef biçim: "hastaya"</param>
public record ProductionToken(string Root, string Gloss, string? Sign, string Surface, ExpectedSuffix? Expected,
    string? Hint, bool IsTime, string? PictogramUrl);

public record PaletteChip(string Id, string Suffix, string Code);

/// <summary>İşaretten Türkçeye: TİD sırası ve Türkçe hedef cümle.</summary>
public record ProductionItem(string Id, string Turkish, List<string> TidGloss, List<string> Codes, int? TimeIndex,
    int VerbIndex, List<ProductionToken> Tokens, List<PaletteChip> Palette);
