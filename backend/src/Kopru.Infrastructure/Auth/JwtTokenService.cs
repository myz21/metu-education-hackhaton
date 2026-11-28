using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Kopru.Application.Abstractions;
using Kopru.Domain.Users;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace Kopru.Infrastructure.Auth;

public static class KopruClaims
{
    public const string StudentId = "student_id";
}

/// <summary>Girişte imzalı oturum anahtarı (JWT) üretir. Anahtar ayarlardan gelir: Jwt:Key.</summary>
public class JwtTokenService(IConfiguration config) : ITokenService
{
    public static SymmetricSecurityKey SigningKey(IConfiguration config)
    {
        var key = config["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(key) || key.Length < 32)
            throw new InvalidOperationException("Jwt:Key ayarı en az 32 karakter olmalı (ortam değişkeni: Jwt__Key).");
        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
    }

    public string CreateToken(User user)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(ClaimTypes.Name, user.DisplayName),
            new(ClaimTypes.Role, user.Role == UserRole.Teacher ? "teacher" : "student"),
        };
        if (user.StudentId is not null) claims.Add(new Claim(KopruClaims.StudentId, user.StudentId));

        var token = new JwtSecurityToken(
            issuer: config["Jwt:Issuer"] ?? "kopru",
            audience: config["Jwt:Issuer"] ?? "kopru",
            claims: claims,
            expires: DateTime.UtcNow.AddHours(12),
            signingCredentials: new SigningCredentials(SigningKey(config), SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
