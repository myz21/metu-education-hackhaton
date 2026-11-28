using Kopru.Application.Abstractions;
using Kopru.Domain.Users;
using Microsoft.AspNetCore.Identity;

namespace Kopru.Infrastructure.Auth;

/// <summary>ASP.NET Core Identity'nin PBKDF2 tabanlı şifre hash'i. Şifre düz metin olarak hiç saklanmaz.</summary>
public class IdentityPasswordHasher : IPasswordHasher
{
    private readonly PasswordHasher<User> _hasher = new();

    public string Hash(User user, string password) => _hasher.HashPassword(user, password);

    public bool Verify(User user, string password) =>
        !string.IsNullOrEmpty(user.PasswordHash) &&
        _hasher.VerifyHashedPassword(user, user.PasswordHash, password) != PasswordVerificationResult.Failed;
}
