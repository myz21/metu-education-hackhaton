using System.Security.Claims;
using Kopru.Application.Abstractions;
using Kopru.Infrastructure.Auth;

namespace Kopru.Api.Endpoints;

/// <summary>JWT'deki rol ve öğrenci kimliğini uygulama katmanına verir.</summary>
public class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? User => accessor.HttpContext?.User;

    public bool IsTeacher => User?.IsInRole("teacher") ?? false;

    public string? StudentId => User?.FindFirst(KopruClaims.StudentId)?.Value;
}
