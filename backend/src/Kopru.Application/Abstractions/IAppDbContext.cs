using Kopru.Domain.Assignments;
using Kopru.Domain.Students;
using Kopru.Domain.Suffixes;
using Kopru.Domain.Texts;
using Kopru.Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Abstractions;

/// <summary>Kalıcı veri. EF Core'un DbContext'i Repository ve Unit of Work rolünü görür.</summary>
public interface IAppDbContext
{
    DbSet<Student> Students { get; }
    DbSet<Text> Texts { get; }
    DbSet<Assignment> Assignments { get; }
    DbSet<Suffix> Suffixes { get; }
    DbSet<SuffixExercise> SuffixExercises { get; }
    DbSet<User> Users { get; }

    Task<int> SaveChangesAsync(CancellationToken ct = default);
}
