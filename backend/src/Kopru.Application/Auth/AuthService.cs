using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Auth;

/// <summary>Kullanıcı adı ve şifreyle giriş. Başarılıysa imzalı bir oturum anahtarı (JWT) döner.</summary>
public class AuthService(IAppDbContext db, IPasswordHasher hasher, ITokenService tokens)
{
    public async Task<SessionDto> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var username = (request.Username ?? "").Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Username == username, ct);
        // Kullanıcı yok ve şifre yanlış aynı mesajı alır: hangi kullanıcı adlarının var olduğu sızmasın
        if (user is null || !hasher.Verify(user, request.Password ?? ""))
            throw new UnauthorizedException("Kullanıcı adı ya da şifre yanlış.");

        return new SessionDto(
            tokens.CreateToken(user),
            user.Role == UserRole.Teacher ? "teacher" : "student",
            user.DisplayName,
            user.StudentId);
    }
}
