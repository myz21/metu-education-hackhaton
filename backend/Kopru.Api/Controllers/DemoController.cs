using Kopru.Api.Data;
using Kopru.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Controllers;

[ApiController]
[Route("api/demo")]
public class DemoController : ControllerBase
{
    private readonly KopruDbContext _db;
    private readonly SeedService _seed;
    private readonly TextIntakeService _intake;
    private readonly AdaptationService _adapt;
    private readonly ILlmClient _llm;
    private readonly ZeyrekMorphologyService _zeyrek;
    private readonly IOptionsMonitor<DemoOptions> _demo;

    public DemoController(KopruDbContext db, SeedService seed, TextIntakeService intake, AdaptationService adapt, ILlmClient llm,
        ZeyrekMorphologyService zeyrek, IOptionsMonitor<DemoOptions> demo)
    {
        _db = db;
        _seed = seed;
        _intake = intake;
        _adapt = adapt;
        _llm = llm;
        _zeyrek = zeyrek;
        _demo = demo;
    }

    [HttpGet("status")]
    public async Task<object> Status(CancellationToken ct) => new
    {
        cacheOnly = _demo.CurrentValue.CacheOnly,
        llmProvider = _llm.GetType().Name.Replace("LlmClient", "").ToLowerInvariant(),
        llmConfigured = _llm.IsConfigured,
        morphAvailable = await _zeyrek.HealthAsync(ct),
    };

    /// <summary>Adapts the sample text for the 3 seed students (fills LLM + pictogram caches).</summary>
    [HttpPost("warmup")]
    public async Task<object> Warmup(CancellationToken ct)
    {
        var sample = _seed.SampleText;
        var existing = await _db.SourceTexts.AsNoTracking().Where(t => t.OriginalText == sample).OrderByDescending(t => t.Id).FirstOrDefaultAsync(ct);
        var sourceId = existing?.Id ?? (await _intake.CreateFromTextAsync(sample, null, ct)).SourceTextId;
        var names = new[] { "Ali", "Ece", "Mert" };
        var ids = await _db.Students.AsNoTracking().Where(s => names.Contains(s.Name)).OrderBy(s => s.Id).Select(s => s.Id).ToListAsync(ct);
        if (ids.Count == 0) throw new KopruException("Demo öğrencileri bulunamadı. Önce /api/demo/reset çalıştırın.");
        var adapted = await _adapt.AdaptAsync(sourceId, ids, ct);
        return new { sourceTextId = sourceId, adapted };
    }

    [HttpPost("reset")]
    public async Task<object> Reset(CancellationToken ct)
    {
        await _seed.ResetAsync(ct);
        return new { ok = true };
    }
}

/// <summary>Serves pictogram PNGs from the local cache, downloading on first use (unless CacheOnly).</summary>
[ApiController]
public class PictogramsController : ControllerBase
{
    private readonly PictogramService _svc;
    public PictogramsController(PictogramService svc) { _svc = svc; }

    [HttpGet("pictograms/{id:int}.png")]
    [ResponseCache(Duration = 86400)]
    public async Task<IActionResult> Get(int id)
    {
        var path = await _svc.DownloadAsync(id);
        return path == null ? NotFound() : PhysicalFile(path, "image/png");
    }
}
