using System.Text.Json;
using Kopru.Application.Abstractions;
using Kopru.Domain.Suffixes;

namespace Kopru.Infrastructure.Suffixes;

/// <summary>
/// Repo kökündeki data/seed/ dosyaları (derlemede çıktı klasörüne Seed/ olarak kopyalanır, bkz. csproj).
/// suffixes.json: ek envanteri; suffix_exercises.json: `python -m ml.ek_bankasi` ile üretilen alıştırma bankası.
/// </summary>
public static class SeedFiles
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static string PathOf(string name) => Path.Combine(AppContext.BaseDirectory, "Seed", name);

    private record SuffixFile(List<SuffixEntry> Suffixes);

    private record SuffixEntry(string Code, string Category, string Label, string ChildLabel, string Question,
        List<string> Allomorphs, List<string> MorphTags, int Level, List<string> Prerequisites, List<string> ContrastSet,
        TidBridge TidBridge);

    public static List<Suffix> LoadSuffixes()
    {
        var file = JsonSerializer.Deserialize<SuffixFile>(File.ReadAllText(PathOf("suffixes.json")), Json)
            ?? throw new InvalidOperationException("suffixes.json okunamadı.");
        return file.Suffixes.Select((e, i) => new Suffix(e.Code, e.Category, e.Label, e.ChildLabel, e.Question, e.Allomorphs,
            e.MorphTags, e.Level, e.Prerequisites, e.ContrastSet, e.TidBridge, i)).ToList();
    }

    private record BankFile(List<MeaningItem> Meaning, List<HarmonyItem> Harmony, List<ProductionItem> Production);

    public static ISuffixBank LoadBank()
    {
        var file = JsonSerializer.Deserialize<BankFile>(File.ReadAllText(PathOf("suffix_exercises.json")), Json)
            ?? throw new InvalidOperationException("suffix_exercises.json okunamadı.");
        return new SuffixBank(file.Meaning, file.Harmony, file.Production);
    }

    private sealed record SuffixBank(
        IReadOnlyList<MeaningItem> Meaning,
        IReadOnlyList<HarmonyItem> Harmony,
        IReadOnlyList<ProductionItem> Production) : ISuffixBank;
}
