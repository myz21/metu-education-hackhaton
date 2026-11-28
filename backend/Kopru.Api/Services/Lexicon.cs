using System.Text.Json;
using Kopru.Api.Models;

namespace Kopru.Api.Services;

public record SeedWord(string Lemma, int Band, string GlossEn, bool IsConcrete);

/// <summary>In-memory, read-only view of the seed word list and stopwords.</summary>
public class Lexicon
{
    public IReadOnlyList<SeedWord> Words { get; }
    public IReadOnlyDictionary<string, SeedWord> ByLemma { get; }
    public IReadOnlySet<string> Stopwords { get; }

    public Lexicon(IEnumerable<SeedWord> words, IEnumerable<string> stopwords)
    {
        Words = words.ToList();
        ByLemma = Words.ToDictionary(w => w.Lemma);
        Stopwords = stopwords.Select(Tr.Lower).ToHashSet();
    }

    public static Lexicon Load(KopruPaths paths)
    {
        var opts = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        var words = JsonSerializer.Deserialize<List<SeedWord>>(File.ReadAllText(Path.Combine(paths.Seed, "words.json")), opts)!;
        var stop = JsonSerializer.Deserialize<List<string>>(File.ReadAllText(Path.Combine(paths.Seed, "stopwords.json")))!;
        return new Lexicon(words, stop);
    }

    public bool IsStopword(string lemma) => Stopwords.Contains(lemma);
    public string? Gloss(string lemma) => ByLemma.TryGetValue(lemma, out var w) ? w.GlossEn : null;
    public int BandOf(string lemma) => ByLemma.TryGetValue(lemma, out var w) ? w.Band : 7;
}
