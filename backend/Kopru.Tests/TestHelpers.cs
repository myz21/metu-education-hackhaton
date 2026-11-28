using Kopru.Api.Data;
using Kopru.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Tests;

public static class TestLexicon
{
    public static Lexicon Create() => new(new[]
    {
        new SeedWord("ev", 1, "house", true), new SeedWord("kitap", 1, "book", true), new SeedWord("gitmek", 1, "go", true),
        new SeedWord("okul", 1, "school", true), new SeedWord("top", 1, "ball", true), new SeedWord("su", 1, "water", true),
        new SeedWord("aile", 2, "family", true), new SeedWord("şehir", 2, "city", true),
        new SeedWord("kütüphane", 3, "library", true), new SeedWord("raf", 3, "shelf", true),
        new SeedWord("ödünç", 4, "loan", false),
    }, new[] { "ve", "bir", "bu", "çok", "ile", "var" });

    /// <summary>6 bands × 10 concrete words, for placement tests.</summary>
    public static Lexicon Banded()
    {
        var words = new List<SeedWord>();
        for (int b = 1; b <= 6; b++)
            for (int i = 0; i < 10; i++)
                words.Add(new SeedWord($"w{b}_{i}", b, $"g{b}_{i}", true));
        return new Lexicon(words, new[] { "ve" });
    }
}

public class InMemoryDbFactory : IDbContextFactory<KopruDbContext>
{
    private readonly DbContextOptions<KopruDbContext> _opts;
    public InMemoryDbFactory(string? name = null)
    {
        _opts = new DbContextOptionsBuilder<KopruDbContext>().UseInMemoryDatabase(name ?? Guid.NewGuid().ToString()).Options;
    }
    public KopruDbContext CreateDbContext() => new(_opts);
}

public class FakeMorphology : IMorphologyService
{
    private readonly Dictionary<string, string> _map;
    public FakeMorphology(Dictionary<string, string>? map = null) { _map = map ?? new(); }
    public Task<Dictionary<string, string>> LemmatizeAsync(IEnumerable<string> words, CancellationToken ct = default) =>
        Task.FromResult(words.Distinct().ToDictionary(w => w, w => _map.TryGetValue(w, out var l) ? l : w));
}

public class FakePictograms : IPictogramService
{
    public Task<string?> GetUrlAsync(string lemma, string? glossEn, CancellationToken ct = default) => Task.FromResult<string?>($"/pictograms/{lemma}.png");
    public Task<Dictionary<string, string?>> GetUrlsAsync(IEnumerable<(string Lemma, string? Gloss)> items, CancellationToken ct = default) =>
        Task.FromResult(items.Select(i => i.Lemma).Distinct().ToDictionary(l => l, l => (string?)$"/pictograms/{l}.png"));
}

public class FakeSigns : ISignLibrary
{
    public string? VideoUrl(string lemma) => null;
    public Task<HashSet<string>> LemmasWithTemplatesAsync(CancellationToken ct = default) => Task.FromResult(new HashSet<string>());
    public IReadOnlyList<string> ManifestLemmas => Array.Empty<string>();
}

public class QueueLlm : ILlmClient
{
    private readonly Queue<string> _responses;
    public List<LlmRequest> Requests { get; } = new();
    public QueueLlm(params string[] responses) { _responses = new Queue<string>(responses); }
    public bool IsConfigured => true;
    public Task<string> CompleteAsync(LlmRequest request, CancellationToken ct = default)
    {
        Requests.Add(request);
        return Task.FromResult(_responses.Dequeue());
    }
}

public static class Opt
{
    public static IOptions<T> Of<T>(T v) where T : class => Options.Create(v);
}
