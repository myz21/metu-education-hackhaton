namespace Kopru.Domain.Texts;

/// <summary>
/// Uyarlanmış metindeki bir kelime. Kök analizi ML servisinden gelir.
/// Sign: tanıma modelindeki (AUTSL, 226 işaret) işaret adı; model bu kelimeyi tanıyamıyorsa null.
/// </summary>
public record Word(
    string Surface,
    string Root,
    bool IsNew,
    string? Suffix = null,
    string? SuffixMeaning = null,
    string? PictogramUrl = null,
    string? SignVideoUrl = null,
    List<WordSuffix>? Suffixes = null,
    string? Sign = null);

/// <summary>
/// Ek Köprüsü: kelimedeki bir ek. Code envanterdeki kod (DAT, PAST...), envanterde yoksa null (nötr renk).
/// Start/End kelime içindeki karakter aralığı (noktalama hariç). ML servisinden gelir.
/// </summary>
public record WordSuffix(string Surface, string Tag, string? Code, int Start, int End);

/// <summary>Soru seçeneği. Sign, AUTSL listesindeki işaretin adı.</summary>
public record AnswerOption(string Sign, string Label, string? PictogramUrl = null);

/// <summary>Anlama sorusu. TargetRoot, doğru cevabın ölçtüğü kelime.</summary>
public record Question(string Id, string Text, List<AnswerOption> Options, string Answer, string TargetRoot);
