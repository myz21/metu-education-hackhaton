using Kopru.Api.Data;
using Kopru.Api.Dtos;
using Kopru.Api.Models;
using Kopru.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Controllers;

[ApiController]
[Route("api/students")]
public class StudentsController : ControllerBase
{
    private readonly KopruDbContext _db;
    private readonly StudentQueryService _query;
    private readonly KnowledgeService _knowledge;

    public StudentsController(KopruDbContext db, StudentQueryService query, KnowledgeService knowledge)
    {
        _db = db;
        _query = query;
        _knowledge = knowledge;
    }

    [HttpGet]
    public Task<List<StudentSummaryDto>> List(CancellationToken ct) => _query.ListAsync(ct);

    [HttpPost]
    public async Task<StudentSummaryDto> Create(CreateStudentRequest req, CancellationToken ct)
    {
        var name = (req.Name ?? "").Trim();
        if (name.Length == 0) throw new KopruException("Öğrenci adı gerekli.");
        if (req.ReadingLevelBand is < 1 or > 6) throw new KopruException("Seviye 1 ile 6 arasında olmalı.");
        var s = new Student { Name = name, ReadingLevelBand = req.ReadingLevelBand, Interest = string.IsNullOrWhiteSpace(req.Interest) ? null : req.Interest.Trim() };
        _db.Students.Add(s);
        await _db.SaveChangesAsync(ct);
        var words = _knowledge.SeedFromLevel(s.Id, s.ReadingLevelBand);
        _db.StudentWords.AddRange(words);
        await _db.SaveChangesAsync(ct);
        return _query.Summary(s, words);
    }

    [HttpGet("{id:int}/profile")]
    public Task<StudentProfileDto> Profile(int id, CancellationToken ct) => _query.ProfileAsync(id, withPictograms: false, ct);

    [HttpGet("{id:int}/adapted")]
    public async Task<List<AdaptedListItemDto>> Adapted(int id, CancellationToken ct)
    {
        var rows = await _db.AdaptedTexts.AsNoTracking().Where(a => a.StudentId == id).OrderByDescending(a => a.Id).ToListAsync(ct);
        return rows.Select(r => new AdaptedListItemDto(r.Id, r.SourceTextId, AdaptationService.ReadContent(r).Title, r.NewWordRatio, r.PassedValidation, r.CreatedAt)).ToList();
    }
}

[ApiController]
[Route("api/placement/{studentId:int}")]
public class PlacementController : ControllerBase
{
    private readonly PlacementService _svc;
    public PlacementController(PlacementService svc) { _svc = svc; }

    [HttpPost("start")]
    public Task<PlacementStepDto> Start(int studentId, CancellationToken ct) => _svc.StartAsync(studentId, ct);

    [HttpPost("answer")]
    public Task<PlacementStepDto> Answer(int studentId, PlacementAnswerRequest req, CancellationToken ct) => _svc.AnswerAsync(studentId, req, ct);
}

[ApiController]
[Route("api/reports")]
public class ReportsController : ControllerBase
{
    private readonly ReportService _svc;
    public ReportsController(ReportService svc) { _svc = svc; }

    [HttpGet("students/{id:int}")]
    public Task<StudentReportDto> Student(int id, CancellationToken ct) => _svc.ReportAsync(id, ct);
}
