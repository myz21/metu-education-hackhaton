using Kopru.Application.Assignments;
using Kopru.Application.Contracts;

namespace Kopru.Api.Endpoints;

public static class AssignmentEndpoints
{
    public static void MapAssignmentEndpoints(this RouteGroupBuilder api)
    {
        var assignments = api.MapGroup("/assignments/{assignmentId}").WithTags("Assignments");
        assignments.MapGet("/", (string assignmentId, AssignmentService s, CancellationToken ct) => s.GetAsync(assignmentId, ct));
        assignments.MapPost("/word-taps", async (string assignmentId, WordTapRequest request, AssignmentService s, CancellationToken ct) =>
        {
            await s.ReportWordTapAsync(assignmentId, request.Root, ct);
            return Results.NoContent();
        });
        assignments.MapPost("/answers", (string assignmentId, SubmitAnswerRequest request, AssignmentService s, CancellationToken ct) =>
            s.SubmitAnswerAsync(assignmentId, request, ct));
        assignments.MapPost("/answers/sign", (string assignmentId, SubmitSignAnswerRequest request, AssignmentService s, CancellationToken ct) =>
            s.SubmitSignAnswerAsync(assignmentId, request, ct));
    }
}
