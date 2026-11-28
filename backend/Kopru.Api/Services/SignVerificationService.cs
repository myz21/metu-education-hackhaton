using System.Collections.Concurrent;
using System.Text.Json;
using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Kopru.Api.Services;

public class SignVerificationService
{
    private static readonly ConcurrentDictionary<int, double[][]> FeatureCache = new();
    private static readonly JsonSerializerOptions FrameJson = new() { PropertyNameCaseInsensitive = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
    private const int MinFrames = 5;
    private const int MaxImpostorLemmas = 10;

    private readonly IDbContextFactory<KopruDbContext> _dbf;
    private readonly SignOptions _opts;
    private readonly KnowledgeService _knowledge;

    public SignVerificationService(IDbContextFactory<KopruDbContext> dbf, IOptions<SignOptions> opts, KnowledgeService knowledge)
    {
        _dbf = dbf;
        _opts = opts.Value;
        _knowledge = knowledge;
    }

    private record Tpl(int Id, string Lemma, double[][] Features);

    private async Task<List<Tpl>> LoadTemplatesAsync(KopruDbContext db, CancellationToken ct)
    {
        var rows = await db.SignTemplates.AsNoTracking().ToListAsync(ct);
        return rows.Select(r => new Tpl(r.Id, r.Lemma, FeatureCache.GetOrAdd(r.Id, _ =>
            SignMath.Extract(JsonSerializer.Deserialize<List<FrameDto>>(r.FramesJson, FrameJson) ?? new())))).ToList();
    }

    public async Task<TemplateInfoDto> AddTemplateAsync(CreateTemplateRequest req, CancellationToken ct)
    {
        var lemma = Tr.Lower((req.Lemma ?? "").Trim());
        if (lemma.Length == 0) throw new KopruException("Kelime seçin.");
        var feats = SignMath.Extract(req.Frames ?? new());
        if (feats.Length < MinFrames) throw new KopruException("Kayıtta yeterli iskelet karesi yok. Omuzlarınızın ve ellerinizin görüntüde olduğundan emin olun.");
        var source = Enum.TryParse<SignSource>(req.Source, true, out var s) ? s : SignSource.Webcam;
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var e = new SignTemplate { Lemma = lemma, Source = source, FramesJson = JsonSerializer.Serialize(req.Frames, FrameJson), FrameCount = req.Frames!.Count };
        db.SignTemplates.Add(e);
        await db.SaveChangesAsync(ct);
        FeatureCache[e.Id] = feats;
        return new TemplateInfoDto(e.Id, e.Source.ToString(), e.FrameCount, e.CreatedAt);
    }

    public async Task DeleteTemplateAsync(int id, CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var e = await db.SignTemplates.FindAsync(new object[] { id }, ct) ?? throw new KopruException("Şablon bulunamadı.", 404);
        db.SignTemplates.Remove(e);
        await db.SaveChangesAsync(ct);
        FeatureCache.TryRemove(id, out _);
    }

    public async Task<List<TemplateGroupDto>> ListTemplatesAsync(CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var rows = await db.SignTemplates.AsNoTracking().Select(t => new { t.Id, t.Lemma, t.Source, t.FrameCount, t.CreatedAt }).ToListAsync(ct);
        return rows.GroupBy(r => r.Lemma).OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new TemplateGroupDto(g.Key, g.Count(), g.Select(r => new TemplateInfoDto(r.Id, r.Source.ToString(), r.FrameCount, r.CreatedAt)).ToList()))
            .ToList();
    }

    private static double? IntraMean(List<Tpl> own)
    {
        if (own.Count < 2) return null;
        var ds = new List<double>();
        for (int i = 0; i < own.Count; i++)
            for (int j = i + 1; j < own.Count; j++)
                ds.Add(SignMath.Distance(own[i].Features, own[j].Features));
        return ds.Average();
    }

    private double ThresholdFor(string lemma, List<Tpl> own, Dictionary<string, double> manual, out bool isManual, out double? intra)
    {
        intra = IntraMean(own);
        if (manual.TryGetValue(lemma, out var m)) { isManual = true; return m; }
        isManual = false;
        // Floor: templates recorded back-to-back can be nearly identical, which would make θ unreachably tight.
        return intra.HasValue ? Math.Max(intra.Value * 1.5, _opts.MinThreshold) : _opts.DefaultThreshold;
    }

    public async Task<VerifyResponse> VerifyAsync(VerifyRequest req, CancellationToken ct)
    {
        var lemma = Tr.Lower((req.Lemma ?? "").Trim());
        var query = SignMath.Extract(req.Frames ?? new());
        if (query.Length < MinFrames) throw new KopruException("Hareket algılanamadı. Omuzlarınız ve elleriniz görünür olsun, tekrar deneyin.");

        await using var db = await _dbf.CreateDbContextAsync(ct);
        var templates = await LoadTemplatesAsync(db, ct);
        var own = templates.Where(t => t.Lemma == lemma).ToList();
        if (own.Count == 0) throw new KopruException($"\"{lemma}\" için kayıtlı işaret şablonu yok.", 404);
        var manual = await db.SignCalibrations.AsNoTracking().ToDictionaryAsync(c => c.Lemma, c => c.Threshold, ct);

        var dTarget = own.Min(t => SignMath.Distance(query, t.Features));
        var theta = ThresholdFor(lemma, own, manual, out _, out _);

        string? nearest = null;
        double? dOther = null;
        foreach (var g in templates.Where(t => t.Lemma != lemma).GroupBy(t => t.Lemma).OrderBy(g => g.Key, StringComparer.Ordinal).Take(MaxImpostorLemmas))
        {
            var d = g.Min(t => SignMath.Distance(query, t.Features));
            if (dOther == null || d < dOther) { dOther = d; nearest = g.Key; }
        }

        var accepted = dTarget <= theta && (dOther == null || dTarget < dOther.Value * _opts.ImpostorMargin);
        var score = Math.Round(SignMath.Score(dTarget, theta));

        if (req.StudentId is int sid && await db.Students.AnyAsync(s => s.Id == sid, ct))
        {
            await _knowledge.ApplyAsync(db, sid, lemma, accepted ? KnowledgeEvent.SignAccepted : KnowledgeEvent.SignRejected);
            db.InteractionEvents.Add(new InteractionEvent { StudentId = sid, Type = InteractionType.SignCheck, Lemma = lemma, Correct = accepted, Score = score });
            await db.SaveChangesAsync(ct);
        }

        return new VerifyResponse(accepted, score, Math.Round(dTarget, 4), nearest, dOther.HasValue ? Math.Round(dOther.Value, 4) : null, Math.Round(theta, 4));
    }

    public async Task<List<CalibrationRowDto>> CalibrationAsync(CancellationToken ct)
    {
        await using var db = await _dbf.CreateDbContextAsync(ct);
        var templates = await LoadTemplatesAsync(db, ct);
        var manual = await db.SignCalibrations.AsNoTracking().ToDictionaryAsync(c => c.Lemma, c => c.Threshold, ct);
        var rows = new List<CalibrationRowDto>();
        foreach (var g in templates.GroupBy(t => t.Lemma).OrderBy(g => g.Key, StringComparer.Ordinal))
        {
            var own = g.ToList();
            var theta = ThresholdFor(g.Key, own, manual, out var isManual, out var intra);
            string? nearest = null;
            double? inter = null;
            foreach (var other in templates.Where(t => t.Lemma != g.Key))
            {
                var d = own.Min(o => SignMath.Distance(o.Features, other.Features));
                if (inter == null || d < inter) { inter = d; nearest = other.Lemma; }
            }
            rows.Add(new CalibrationRowDto(g.Key, own.Count, Round(intra), nearest, Round(inter), Math.Round(theta, 4), isManual));
        }
        return rows;
    }

    public async Task<CalibrationRowDto?> SetThresholdAsync(string lemma, double? threshold, CancellationToken ct)
    {
        lemma = Tr.Lower(lemma);
        await using (var db = await _dbf.CreateDbContextAsync(ct))
        {
            var row = await db.SignCalibrations.FindAsync(new object[] { lemma }, ct);
            if (threshold == null)
            {
                if (row != null) db.SignCalibrations.Remove(row);
            }
            else
            {
                if (threshold <= 0) throw new KopruException("Eşik pozitif olmalı.");
                if (row == null) db.SignCalibrations.Add(new SignCalibration { Lemma = lemma, Threshold = threshold.Value });
                else row.Threshold = threshold.Value;
            }
            await db.SaveChangesAsync(ct);
        }
        return (await CalibrationAsync(ct)).FirstOrDefault(r => r.Lemma == lemma);
    }

    private static double? Round(double? v) => v.HasValue ? Math.Round(v.Value, 4) : null;
}
