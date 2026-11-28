using System.Text.Json;
using Kopru.Api.Data;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Services;

public record SeedStudent(string Name, int ReadingLevelBand, string? Interest, int PlacementHighestBand, List<string>? ExtraKnown);
public record SampleText(string Text);

public class SeedService
{
    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly Lexicon _lex;
    private readonly KopruPaths _paths;

    public SeedService(IDbContextFactory<KopruDbContext> dbf, Lexicon lex, KopruPaths paths)
    {
        _dbf = dbf;
        _lex = lex;
        _paths = paths;
    }

    private static readonly JsonSerializerOptions Opts = new() { PropertyNameCaseInsensitive = true };

    public string SampleText => JsonSerializer.Deserialize<SampleText>(File.ReadAllText(Path.Combine(_paths.Seed, "sample_text.json")), Opts)!.Text;

    public async Task EnsureSeededAsync(CancellationToken ct = default)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        await db.Database.EnsureCreatedAsync(ct);
        if (!await db.Words.AnyAsync(ct))
        {
            db.Words.AddRange(_lex.Words.Select(w => new Word { Lemma = w.Lemma, Band = w.Band, GlossEn = w.GlossEn, IsConcrete = w.IsConcrete }));
            await db.SaveChangesAsync(ct);
        }
        if (!await db.Students.AnyAsync(ct)) await SeedStudentsAsync(db, ct);
    }

    /// <summary>Resets learner data to seed state. Keeps LLM cache, pictogram cache and sign templates (needed offline).</summary>
    public async Task ResetAsync(CancellationToken ct = default)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        await db.Database.EnsureCreatedAsync(ct);
        await db.InteractionEvents.ExecuteDeleteAsync(ct);
        await db.AdaptedTexts.ExecuteDeleteAsync(ct);
        await db.SourceTexts.ExecuteDeleteAsync(ct);
        await db.StudentWords.ExecuteDeleteAsync(ct);
        await db.Students.ExecuteDeleteAsync(ct);
        // reset autoincrement so seed students get ids 1..3 again (stable URLs for the demo)
        try { await db.Database.ExecuteSqlRawAsync("DELETE FROM sqlite_sequence WHERE name IN ('Students','AdaptedTexts','SourceTexts','InteractionEvents')", ct); }
        catch { /* not sqlite / no sequence table */ }
        PlacementService.ClearSessions();
        await SeedStudentsAsync(db, ct);
    }

    private async Task SeedStudentsAsync(KopruDbContext db, CancellationToken ct)
    {
        var seeds = JsonSerializer.Deserialize<List<SeedStudent>>(File.ReadAllText(Path.Combine(_paths.Seed, "students.json")), Opts)!;
        foreach (var s in seeds)
        {
            var student = new Student { Name = s.Name, ReadingLevelBand = s.ReadingLevelBand, Interest = s.Interest };
            db.Students.Add(student);
            await db.SaveChangesAsync(ct);
            // As if placement was played: inference rule from spec 4.5.
            var words = new Dictionary<string, StudentWord>();
            KnowledgeService.ApplyPlacementInference(words, _lex.Words, new HashSet<string>(), s.PlacementHighestBand, student.Id);
            foreach (var lemma in s.ExtraKnown ?? new())
            {
                var l = Tr.Lower(lemma);
                words[l] = KnowledgeService.Make(student.Id, l, 0.9, WordSource.Placement);
            }
            foreach (var w in words.Values) w.Source = w.Source == WordSource.Inferred ? WordSource.Placement : w.Source;
            db.StudentWords.AddRange(words.Values);
            await db.SaveChangesAsync(ct);
        }
    }
}
