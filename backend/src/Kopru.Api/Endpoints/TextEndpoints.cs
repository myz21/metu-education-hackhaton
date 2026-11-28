using Kopru.Application.Contracts;
using Kopru.Application.Texts;

namespace Kopru.Api.Endpoints;

public static class TextEndpoints
{
    public static void MapTextEndpoints(this RouteGroupBuilder api)
    {
        var texts = api.MapGroup("/texts").WithTags("Texts").RequireAuthorization("Teacher");
        texts.MapPost("/", (AdaptTextRequest request, TextService s, CancellationToken ct) => s.AdaptAsync(request, ct));
        texts.MapGet("/{textId}", (string textId, TextService s, CancellationToken ct) => s.GetAsync(textId, ct));
        texts.MapPost("/{textId}/publish", async (string textId, TextService s, CancellationToken ct) =>
        {
            await s.PublishAsync(textId, ct);
            return Results.NoContent();
        });
    }
}
