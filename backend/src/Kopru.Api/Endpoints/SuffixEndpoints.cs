using Kopru.Application.Contracts;
using Kopru.Application.Suffixes;
using Kopru.Domain.Suffixes;

namespace Kopru.Api.Endpoints;

/// <summary>
/// Ek Köprüsü uç noktaları (docs/ek-koprusu-plan.md). Öğrencinin kendi işleri giriş yapan herkese açık;
/// köprü düzenleme, ek açma, sıralama ve raporlar öğretmene özel (StudentEndpoints ile aynı kalıp).
/// </summary>
public static class SuffixEndpoints
{
    public static void MapSuffixEndpoints(this RouteGroupBuilder api)
    {
        var suffixes = api.MapGroup("/suffixes").WithTags("Suffixes");
        suffixes.MapGet("/", (SuffixService s, CancellationToken ct) => s.GetSuffixesAsync(ct));
        suffixes.MapPut("/{code}/bridge", (string code, TidBridge bridge, SuffixService s, CancellationToken ct) =>
            s.UpdateBridgeAsync(code, bridge, ct)).RequireAuthorization("Teacher");

        var students = api.MapGroup("/students/{studentId}").WithTags("Suffixes");
        students.MapGet("/suffixes", (string studentId, SuffixService s, CancellationToken ct) => s.GetStudentSuffixesAsync(studentId, ct));
        students.MapPost("/suffixes/{code}/unlock", (string studentId, string code, SuffixService s, CancellationToken ct) =>
            s.UnlockAsync(studentId, code, ct)).RequireAuthorization("Teacher");
        students.MapPost("/suffixes/{code}/introduce", (string studentId, string code, SuffixService s, CancellationToken ct) =>
            s.IntroduceAsync(studentId, code, ct));
        students.MapPut("/suffixes/order", (string studentId, ReorderSuffixesRequest request, SuffixService s, CancellationToken ct) =>
            s.ReorderAsync(studentId, request.Codes, ct)).RequireAuthorization("Teacher");
        students.MapGet("/suffix-report", (string studentId, SuffixService s, CancellationToken ct) => s.GetReportAsync(studentId, ct))
            .RequireAuthorization("Teacher");

        api.MapGet("/classes/current/suffix-report", (SuffixService s, CancellationToken ct) => s.GetClassReportAsync(ct))
            .WithTags("Suffixes")
            .RequireAuthorization("Teacher");

        var exercises = api.MapGroup("/suffix-exercises").WithTags("Suffixes");
        exercises.MapPost("/generate", (GenerateSuffixExerciseRequest request, SuffixExerciseService s, CancellationToken ct) =>
            s.GenerateAsync(request, ct));
        exercises.MapPost("/{exerciseId}/answer", (string exerciseId, SuffixAnswerRequest request, SuffixExerciseService s, CancellationToken ct) =>
            s.AnswerAsync(exerciseId, request, ct));
        exercises.MapPost("/{exerciseId}/signs", (string exerciseId, SignSequenceRequest request, SuffixExerciseService s, CancellationToken ct) =>
            s.RecognizeSignsAsync(exerciseId, request, ct));
    }
}
