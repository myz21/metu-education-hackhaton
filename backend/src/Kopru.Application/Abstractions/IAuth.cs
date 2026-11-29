using Kopru.Domain.Users;

namespace Kopru.Application.Abstractions;

/// <summary>İsteği yapan kullanıcı (JWT'den okunur).</summary>
public interface ICurrentUser
{
    bool IsTeacher { get; }
    string? StudentId { get; }
}

public interface IPasswordHasher
{
    string Hash(User user, string password);
    bool Verify(User user, string password);
}

public interface ITokenService
{
    string CreateToken(User user);
}

public static class AccessExtensions
{
    /// <summary>Öğretmen her öğrenciye, öğrenci sadece kendine erişir.</summary>
    public static void EnsureCanAccessStudent(this ICurrentUser user, string studentId)
    {
        if (user.IsTeacher || user.StudentId == studentId) return;
        throw new ForbiddenException("Bu öğrencinin verisini göremezsin.");
    }
}

public static class Clock
{
    /// <summary>Günlük seri için bugünün tarihi (sunucu saatiyle).</summary>
    public static DateOnly Today => DateOnly.FromDateTime(DateTime.Now);
}
