using System.Text.Json;
using System.Text.RegularExpressions;
using Kopru.Domain.Texts;
using Kopru.Infrastructure.Suffixes;

namespace Kopru.Infrastructure.Demo;

/// <summary>
/// Demo metinleri ve öğrenci kelime listeleri: data/seed/demo_texts.json (`python -m ml.demo_metinleri` üretir).
/// Metinler ve her öğrenciye uyarlanmış hâlleri elle yazıldı, ML'in kök analiziyle doğrulandı (oran, yeni kelimeler,
/// sorular). Öğrenci kelimelerinin hepsi tanıma modelinde (AUTSL) olan kelimeler: pratik ve oyun bunlarla çalışır.
/// Seed (DemoSeed) ve sahte ML servisi (MockMlService) buradan okur; gerçek ML servisi aynı dosyayı kullanır.
/// </summary>
public static class DemoTexts
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
    };

    public record DemoWord(string Root, string Status, string? Sign, string? PictogramUrl, string? SignVideoUrl);

    public record DemoStudent(int KnownWordCount, List<DemoWord> Words);

    public record DemoAdaptation(string Text, List<Word> Words, List<Question> Questions, double NewWordRatio);

    public record DemoText(string Id, string Title, string Original, bool Published, double NewWordLimit,
        Dictionary<string, DemoAdaptation> Adaptations);

    public record DemoFile(Dictionary<string, DemoStudent> Students, List<DemoText> Texts);

    private static readonly Lazy<DemoFile> Loaded = new(() =>
        JsonSerializer.Deserialize<DemoFile>(File.ReadAllText(SeedFiles.PathOf("demo_texts.json")), Json)
        ?? throw new InvalidOperationException("demo_texts.json okunamadı."));

    public static DemoFile Data => Loaded.Value;

    /// <summary>Öğrencilere ödev olarak gönderilmiş metin.</summary>
    public static DemoText Published => Data.Texts.First(t => t.Published);

    /// <summary>Uyarlamanın kelimeleri; resimler Köprü sembollerine çevrilir (ResolvePicto).</summary>
    public static List<Word> WordsOf(DemoAdaptation a) =>
        a.Words.Select(w => w with { PictogramUrl = DemoContent.ResolvePicto(w.Root, w.PictogramUrl) }).ToList();

    public static List<Question> QuestionsOf(DemoAdaptation a) =>
        a.Questions.Select(q => q with
        {
            Options = q.Options.Select(o => o with { PictogramUrl = DemoContent.ResolvePicto(o.Label, o.PictogramUrl) }).ToList(),
        }).ToList();

    /// <summary>Metin demo metinlerinden biriyse, öğrencinin seviyesine en yakın uyarlaması.</summary>
    public static DemoAdaptation? Find(string original, int knownWordCount)
    {
        var target = Normalize(original);
        var text = Data.Texts.FirstOrDefault(t => Normalize(t.Original) == target);
        return text is null ? null : Nearest(text, knownWordCount);
    }

    public static DemoAdaptation Nearest(DemoText text, int knownWordCount)
    {
        var student = text.Adaptations.Keys
            .OrderBy(id => Math.Abs(Data.Students[id].KnownWordCount - knownWordCount)).First();
        return text.Adaptations[student];
    }

    private static string Normalize(string s) =>
        string.Join(' ', Regex.Replace(s.ToLower(new System.Globalization.CultureInfo("tr-TR")), @"[^\w\s]", " ")
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
}
