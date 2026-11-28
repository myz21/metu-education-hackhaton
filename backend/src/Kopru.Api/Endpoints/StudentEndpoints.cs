using Kopru.Application.Assignments;
using Kopru.Application.Contracts;
using Kopru.Application.Rewards;
using Kopru.Application.Students;

namespace Kopru.Api.Endpoints;

public static class StudentEndpoints
{
    public static void MapStudentEndpoints(this RouteGroupBuilder api)
    {
        var students = api.MapGroup("/students").WithTags("Students");
        students.MapGet("/", (StudentQueries q, CancellationToken ct) => q.GetStudentsAsync(ct)).RequireAuthorization("Teacher");
        students.MapGet("/{studentId}", (string studentId, StudentQueries q, CancellationToken ct) => q.GetStudentDetailAsync(studentId, ct));
        students.MapGet("/{studentId}/progress", (string studentId, StudentQueries q, CancellationToken ct) => q.GetProgressAsync(studentId, ct));
        students.MapGet("/{studentId}/words", (string studentId, StudentQueries q, CancellationToken ct) => q.GetWordsAsync(studentId, ct));
        students.MapPost("/{studentId}/practice", (string studentId, PracticeRequest request, PracticeService s, CancellationToken ct) =>
            s.PracticeAsync(studentId, request, ct));
        students.MapGet("/{studentId}/rewards", (string studentId, RewardsService s, CancellationToken ct) => s.GetAsync(studentId, ct));
        students.MapPost("/{studentId}/games", (string studentId, GameResultRequest request, RewardsService s, CancellationToken ct) =>
            s.RecordGameAsync(studentId, request, ct));
        students.MapGet("/{studentId}/assignments", (string studentId, AssignmentService s, CancellationToken ct) => s.GetForStudentAsync(studentId, ct));

        api.MapGet("/classes/current/overview", (StudentQueries q, CancellationToken ct) => q.GetClassOverviewAsync(ct))
            .WithTags("Students")
            .RequireAuthorization("Teacher");
    }
}
