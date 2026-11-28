namespace Kopru.Domain.Texts;

/// <summary>Uyarlanmış metindeki bir kelime. Kök analizi ML servisinden gelir.</summary>
public record Word(
    string Surface,
    string Root,
    bool IsNew,
    string? Suffix = null,
    string? SuffixMeaning = null,
    string? PictogramUrl = null,
    string? SignVideoUrl = null);

/// <summary>Soru seçeneği. Sign, AUTSL listesindeki işaretin adı.</summary>
public record AnswerOption(string Sign, string Label, string? PictogramUrl = null);

/// <summary>Anlama sorusu. TargetRoot, doğru cevabın ölçtüğü kelime.</summary>
public record Question(string Id, string Text, List<AnswerOption> Options, string Answer, string TargetRoot);
