using Kopru.Api.Dtos;
using Kopru.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Kopru.Api.Controllers;

[ApiController]
[Route("api/signs")]
public class SignsController : ControllerBase
{
    private readonly SignVerificationService _svc;
    private readonly ISignLibrary _lib;

    public SignsController(SignVerificationService svc, ISignLibrary lib)
    {
        _svc = svc;
        _lib = lib;
    }

    [HttpGet("library")]
    public async Task<List<SignLibraryItemDto>> Library(CancellationToken ct)
    {
        var groups = (await _svc.ListTemplatesAsync(ct)).ToDictionary(g => g.Lemma, g => g.Count);
        return _lib.ManifestLemmas.Concat(groups.Keys).Distinct().OrderBy(l => l, StringComparer.Ordinal)
            .Select(l => new SignLibraryItemDto(l, _lib.VideoUrl(l), groups.GetValueOrDefault(l))).ToList();
    }

    [HttpPost("verify")]
    [RequestSizeLimit(20 * 1024 * 1024)]
    public Task<VerifyResponse> Verify(VerifyRequest req, CancellationToken ct) => _svc.VerifyAsync(req, ct);

    [HttpPost("templates")]
    [RequestSizeLimit(20 * 1024 * 1024)]
    public async Task<object> AddTemplate(CreateTemplateRequest req, CancellationToken ct)
    {
        var t = await _svc.AddTemplateAsync(req, ct);
        return new { id = t.Id, lemma = Tr.Lower(req.Lemma.Trim()), frameCount = t.FrameCount };
    }

    [HttpGet("templates")]
    public Task<List<TemplateGroupDto>> Templates(CancellationToken ct) => _svc.ListTemplatesAsync(ct);

    [HttpDelete("templates/{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await _svc.DeleteTemplateAsync(id, ct);
        return NoContent();
    }

    [HttpGet("calibration")]
    public Task<List<CalibrationRowDto>> Calibration(CancellationToken ct) => _svc.CalibrationAsync(ct);

    [HttpPut("calibration/{lemma}")]
    public async Task<CalibrationRowDto?> SetThreshold(string lemma, ThresholdBody body, CancellationToken ct) =>
        await _svc.SetThresholdAsync(lemma, body.Threshold, ct);
}
