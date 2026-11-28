using System.Collections.Concurrent;
using System.Net;
using System.Text.Json;
using Kopru.Api.Data;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Services;

public interface IPictogramService
{
    /// <summary>Returns a local URL (/pictograms/{id}.png) or null. Never throws.</summary>
    Task<string?> GetUrlAsync(string lemma, string? glossEn, CancellationToken ct = default);
    /// <summary>Resolves many lemmas concurrently.</summary>
    Task<Dictionary<string, string?>> GetUrlsAsync(IEnumerable<(string Lemma, string? Gloss)> items, CancellationToken ct = default);
}

/// <summary>
/// ARASAAC lookup (tr lemma first, then en gloss), cached in SQLite; PNGs are downloaded to data/pictograms
/// so the demo works offline (spec 4.9, acceptance 8).
/// </summary>
public class PictogramService : IPictogramService
{
    private static readonly ConcurrentDictionary<string, Lazy<Task<int?>>> Inflight = new();
    private static readonly SemaphoreSlim NetGate = new(8);
    private static readonly SemaphoreSlim DbGate = new(1);
    private readonly HttpClient _http;
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly KopruPaths _paths;
    private readonly IOptionsMonitor<DemoOptions> _demo;
    private readonly ILogger<PictogramService> _log;

    public PictogramService(HttpClient http, IDbContextFactory<KopruDbContext> dbf, KopruPaths paths,
        IOptionsMonitor<DemoOptions> demo, ILogger<PictogramService> log)
    {
        _http = http;
        _http.Timeout = TimeSpan.FromSeconds(10);
        _dbf = dbf;
        _paths = paths;
        _demo = demo;
        _log = log;
    }

    public static string UrlFor(int id) => $"/pictograms/{id}.png";
    public string LocalPath(int id) => Path.Combine(_paths.Pictograms, $"{id}.png");

    public async Task<Dictionary<string, string?>> GetUrlsAsync(IEnumerable<(string Lemma, string? Gloss)> items, CancellationToken ct = default)
    {
        var distinct = items.GroupBy(i => i.Lemma).Select(g => g.First()).ToList();
        var urls = await Task.WhenAll(distinct.Select(i => GetUrlAsync(i.Lemma, i.Gloss, ct)));
        return distinct.Select((i, idx) => (i.Lemma, urls[idx])).ToDictionary(x => x.Lemma, x => x.Item2);
    }

    public async Task<string?> GetUrlAsync(string lemma, string? glossEn, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(lemma)) return null;
        lemma = Tr.Lower(lemma.Trim());
        try
        {
            var lazy = Inflight.GetOrAdd(lemma, l => new Lazy<Task<int?>>(() => ResolveAsync(l, glossEn)));
            var id = await lazy.Value;
            return id == null ? null : UrlFor(id.Value);
        }
        catch (Exception ex)
        {
            _log.LogWarning("Pictogram lookup failed for {Lemma}: {Msg}", lemma, ex.Message);
            Inflight.TryRemove(lemma, out _);
            return null;
        }
    }

    private async Task<int?> ResolveAsync(string lemma, string? gloss)
    {
        await using (var db = await _dbf.CreateDbContextAsync())
        {
            var cached = await db.PictogramCache.AsNoTracking().FirstOrDefaultAsync(p => p.Lemma == lemma);
            if (cached != null) return cached.PictogramId;
        }
        if (_demo.CurrentValue.CacheOnly)
        {
            Inflight.TryRemove(lemma, out _); // not cached and we must stay offline; don't memoize the miss
            return null;
        }

        bool networkOk = true;
        int? id = null;
        string locale = "tr";
        try
        {
            id = await SearchAsync("tr", lemma);
            if (id == null && !string.IsNullOrWhiteSpace(gloss))
            {
                locale = "en";
                id = await SearchAsync("en", gloss!.Trim().ToLowerInvariant());
            }
        }
        catch (Exception ex)
        {
            networkOk = false;
            _log.LogWarning("ARASAAC unreachable for {Lemma}: {Msg}", lemma, ex.Message);
        }
        if (!networkOk)
        {
            Inflight.TryRemove(lemma, out _); // retry later
            return null;
        }

        if (id != null) await DownloadAsync(id.Value);

        await DbGate.WaitAsync();
        try
        {
            await using var db = await _dbf.CreateDbContextAsync();
            if (!await db.PictogramCache.AnyAsync(p => p.Lemma == lemma))
            {
                db.PictogramCache.Add(new PictogramCache { Lemma = lemma, PictogramId = id, Locale = locale });
                await db.SaveChangesAsync();
            }
        }
        finally { DbGate.Release(); }
        return id;
    }

    private async Task<int?> SearchAsync(string locale, string term)
    {
        await NetGate.WaitAsync();
        try
        {
            foreach (var prefix in new[] { "api", "v1" })
            {
                var url = $"https://api.arasaac.org/{prefix}/pictograms/{locale}/search/{Uri.EscapeDataString(term)}";
                using var resp = await _http.GetAsync(url);
                if (resp.StatusCode == HttpStatusCode.NotFound) continue;
                if (!resp.IsSuccessStatusCode) throw new HttpRequestException($"ARASAAC {(int)resp.StatusCode}");
                using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
                if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0
                    && doc.RootElement[0].TryGetProperty("_id", out var idEl) && idEl.TryGetInt32(out var id))
                    return id;
                return null;
            }
            return null;
        }
        finally { NetGate.Release(); }
    }

    /// <summary>Ensures the PNG is on disk. Returns the local path or null.</summary>
    public async Task<string?> DownloadAsync(int id)
    {
        var path = LocalPath(id);
        if (File.Exists(path)) return path;
        if (_demo.CurrentValue.CacheOnly) return null;
        await NetGate.WaitAsync();
        try
        {
            if (File.Exists(path)) return path;
            var bytes = await _http.GetByteArrayAsync($"https://static.arasaac.org/pictograms/{id}/{id}_300.png");
            Directory.CreateDirectory(_paths.Pictograms);
            var tmp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            await File.WriteAllBytesAsync(tmp, bytes);
            File.Move(tmp, path, overwrite: true);
            return path;
        }
        catch (Exception ex)
        {
            _log.LogWarning("Pictogram {Id} download failed: {Msg}", id, ex.Message);
            return null;
        }
        finally { NetGate.Release(); }
    }

    public static void ClearMemo() => Inflight.Clear();
}
