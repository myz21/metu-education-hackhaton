using System.Text.Json;
using Kopru.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Services;

public interface ISignLibrary
{
    /// <summary>"/signs/{file}" if the video file exists, otherwise null.</summary>
    string? VideoUrl(string lemma);
    Task<HashSet<string>> LemmasWithTemplatesAsync(CancellationToken ct = default);
    IReadOnlyList<string> ManifestLemmas { get; }
}

public record SignManifestEntry(string Lemma, string Video);

public class SignLibraryService : ISignLibrary
{
    private readonly KopruPaths _paths;
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly Dictionary<string, string> _videos;

    public SignLibraryService(KopruPaths paths, IDbContextFactory<KopruDbContext> dbf)
    {
        _paths = paths;
        _dbf = dbf;
        _videos = new();
        var manifest = Path.Combine(paths.Signs, "manifest.json");
        if (File.Exists(manifest))
        {
            var entries = JsonSerializer.Deserialize<List<SignManifestEntry>>(File.ReadAllText(manifest),
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? new();
            foreach (var e in entries) _videos[Tr.Lower(e.Lemma)] = e.Video;
        }
    }

    public IReadOnlyList<string> ManifestLemmas => _videos.Keys.ToList();

    public string? VideoUrl(string lemma)
    {
        lemma = Tr.Lower(lemma);
        if (!_videos.TryGetValue(lemma, out var file)) return null;
        return File.Exists(Path.Combine(_paths.Signs, file)) ? "/signs/" + Uri.EscapeDataString(file) : null;
    }

    public async Task<HashSet<string>> LemmasWithTemplatesAsync(CancellationToken ct = default)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        return (await db.SignTemplates.Select(t => t.Lemma).Distinct().ToListAsync(ct)).ToHashSet();
    }
}
