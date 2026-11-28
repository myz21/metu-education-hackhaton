using Kopru.Application.Auth;
using Kopru.Application.Contracts;

namespace Kopru.Api.Endpoints;

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/auth/login", (LoginRequest request, AuthService auth, CancellationToken ct) => auth.LoginAsync(request, ct))
            .WithTags("Auth")
            .AllowAnonymous();
    }
}
