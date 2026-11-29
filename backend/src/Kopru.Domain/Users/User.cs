namespace Kopru.Domain.Users;

public enum UserRole
{
    Teacher,
    Student,
}

/// <summary>Giriş yapabilen kullanıcı. Öğrenci hesabı bir Student kaydına bağlıdır.</summary>
public class User
{
    private User() { }

    public User(string id, string username, string displayName, UserRole role, string? studentId = null)
    {
        Id = id;
        Username = username.Trim().ToLowerInvariant();
        DisplayName = displayName;
        Role = role;
        StudentId = studentId;
    }

    public string Id { get; private set; } = "";
    public string Username { get; private set; } = "";
    public string DisplayName { get; private set; } = "";
    public string PasswordHash { get; private set; } = "";
    public UserRole Role { get; private set; }
    public string? StudentId { get; private set; }

    public void SetPasswordHash(string hash) => PasswordHash = hash;
}
