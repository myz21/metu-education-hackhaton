using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Kopru.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Controllers;

[ApiController]
public class TextsController : ControllerBase
{
    private readonly KopruDbContext _db;
    private readonly TextIntakeService _intake;
    private readonly AdaptationService _adapt;
    private readonly ISignLibrary _signs;

    public TextsController(KopruDbContext db, TextIntakeService intake, AdaptationService adapt, ISignLibrary signs)
    {
        _db = db;
        _intake = intake;
        _adapt = adapt;
        _signs = signs;
    }

    /// <summary>Multipart with an "image" file, or JSON { text }.</summary>
    [HttpPost("api/texts")]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<SourceTextDto> Create(CancellationToken ct)
    {
        if (Request.HasFormContentType)
        {
            var form = await Request.ReadFormAsync(ct);
            var file = form.Files.GetFile("image") ?? form.Files.FirstOrDefault();
            if (file != null)
            {
                using var ms = new MemoryStream();
                await file.CopyToAsync(ms, ct);
                return await _intake.CreateFromImageAsync(ms.ToArray(), file.ContentType ?? "image/jpeg", ct);
            }
            var text = form["text"].ToString();
            return await _intake.CreateFromTextAsync(text, null, ct);
        }
        var body = await Request.ReadFromJsonAsync<TextBody>(LlmJson.Options, ct) ?? throw new KopruException("Metin ya da görsel gönderin.");
        return await _intake.CreateFromTextAsync(body.Text, null, ct);
    }

    [HttpGet("api/texts/latest")]
    public async Task<SourceTextDto> Latest(CancellationToken ct)
    {
        var e = await _db.SourceTexts.AsNoTracking().OrderByDescending(t => t.Id).FirstOrDefaultAsync(ct) ?? throw new KopruException("Henüz metin yok.", 404);
        return TextIntakeService.ToDto(e);
    }

    [HttpGet("api/texts/{id:int}")]
    public async Task<SourceTextDto> Get(int id, CancellationToken ct)
    {
        var e = await _db.SourceTexts.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, ct) ?? throw new KopruException("Metin bulunamadı.", 404);
        return TextIntakeService.ToDto(e);
    }

    [HttpPut("api/texts/{id:int}")]
    public Task<SourceTextDto> Update(int id, TextBody body, CancellationToken ct) => _intake.UpdateAsync(id, body.Text, ct);

    [HttpPost("api/texts/{id:int}/adapt")]
    public Task<List<AdaptedTextDto>> Adapt(int id, AdaptRequest req, CancellationToken ct) =>
        _adapt.AdaptAsync(id, req.StudentIds ?? new(), ct);

    /// <summary>Latest version per student for the text.</summary>
    [HttpGet("api/texts/{id:int}/adapted")]
    public async Task<List<AdaptedTextDto>> AdaptedForText(int id, CancellationToken ct)
    {
        var rows = await _db.AdaptedTexts.AsNoTracking().Where(a => a.SourceTextId == id).ToListAsync(ct);
        var latest = rows.GroupBy(r => r.StudentId).Select(g => g.OrderByDescending(r => r.Id).First()).ToList();
        var students = await _db.Students.AsNoTracking().ToDictionaryAsync(s => s.Id, ct);
        var templ = await _signs.LemmasWithTemplatesAsync(ct);
        return latest.Where(r => students.ContainsKey(r.StudentId)).OrderBy(r => r.StudentId)
            .Select(r => Map(r, students[r.StudentId], templ)).ToList();
    }

    [HttpGet("api/adapted/{id:int}")]
    public async Task<AdaptedTextDto> GetAdapted(int id, CancellationToken ct)
    {
        var r = await _db.AdaptedTexts.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id, ct) ?? throw new KopruException("Uyarlanmış metin bulunamadı.", 404);
        var s = await _db.Students.AsNoTracking().FirstAsync(x => x.Id == r.StudentId, ct);
        return Map(r, s, await _signs.LemmasWithTemplatesAsync(ct));
    }

    /// <summary>Maps with fresh sign-template / video availability (templates may be recorded after adaptation).</summary>
    private AdaptedTextDto Map(AdaptedText r, Student s, HashSet<string> templ)
    {
        var c = AdaptationService.ReadContent(r);
        foreach (var n in c.NewWords)
        {
            n.HasSignTemplate = templ.Contains(n.Lemma);
            n.SignVideoUrl = _signs.VideoUrl(n.Lemma);
        }
        foreach (var t in c.Sentences.SelectMany(x => x.Tokens).Where(t => t.IsNew && t.Lemma != null))
            t.SignVideoUrl = _signs.VideoUrl(t.Lemma!);
        return AdaptationService.ToDto(r, s, c);
    }
}
