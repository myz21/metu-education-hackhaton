using Kopru.Application.Abstractions;
using Kopru.Domain.Assignments;
using Kopru.Domain.Common;
using Kopru.Domain.Students;
using Kopru.Domain.Suffixes;
using Kopru.Domain.Texts;
using Kopru.Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Kopru.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options, IServiceProvider services)
    : DbContext(options), IAppDbContext
{
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Text> Texts => Set<Text>();
    public DbSet<Assignment> Assignments => Set<Assignment>();
    public DbSet<Suffix> Suffixes => Set<Suffix>();
    public DbSet<SuffixExercise> SuffixExercises => Set<SuffixExercise>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Student>(e =>
        {
            e.HasKey(x => x.Id);
            e.Ignore(x => x.DomainEvents);
            e.Property(x => x.History).AsJson();
            e.Property(x => x.Badges).AsJson();
            e.HasMany(x => x.Words).WithOne().HasForeignKey(w => w.StudentId);
            e.HasMany(x => x.Suffixes).WithOne().HasForeignKey(s => s.StudentId);
            e.Property(x => x.SuffixAttempts).AsJson();
        });

        b.Entity<StudentSuffixState>(e =>
        {
            e.HasKey(x => new { x.StudentId, x.SuffixCode });
            e.Property(x => x.Status).HasConversion<string>();
            e.Property(x => x.ErrorCounts).AsJson();
            e.Property(x => x.Recent).AsJson();
        });

        b.Entity<Suffix>(e =>
        {
            e.HasKey(x => x.Code);
            e.Property(x => x.Allomorphs).AsJson();
            e.Property(x => x.MorphTags).AsJson();
            e.Property(x => x.Prerequisites).AsJson();
            e.Property(x => x.ContrastSet).AsJson();
            e.Property(x => x.Bridge).AsJson();
        });

        b.Entity<SuffixExercise>(e =>
        {
            e.HasKey(x => x.Id);
            e.Ignore(x => x.DomainEvents);
            e.Property(x => x.Type).HasConversion<string>();
        });

        b.Entity<WordMastery>(e =>
        {
            e.HasKey(x => new { x.StudentId, x.Root });
            e.Property(x => x.Status).HasConversion<string>();
        });

        b.Entity<Text>(e =>
        {
            e.HasKey(x => x.Id);
            e.Ignore(x => x.DomainEvents);
            e.Property(x => x.Adaptations).AsJson();
        });

        b.Entity<User>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Username).IsUnique();
            e.Property(x => x.Role).HasConversion<string>();
        });

        b.Entity<Assignment>(e =>
        {
            e.HasKey(x => x.Id);
            e.Ignore(x => x.DomainEvents);
            e.Property(x => x.Words).AsJson();
            e.Property(x => x.Questions).AsJson();
            e.Property(x => x.Answers).AsJson();
        });
    }

    /// <summary>Kaydettikten sonra biriken domain olaylarını dinleyicilerine (Observer) dağıtır.</summary>
    public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        var roots = ChangeTracker.Entries<AggregateRoot>().Select(e => e.Entity).Where(e => e.DomainEvents.Count > 0).ToList();
        var events = roots.SelectMany(r => r.DomainEvents).ToList();
        roots.ForEach(r => r.ClearDomainEvents());

        var result = await base.SaveChangesAsync(ct);

        foreach (var domainEvent in events)
        {
            var handlerType = typeof(IDomainEventHandler<>).MakeGenericType(domainEvent.GetType());
            foreach (var handler in services.GetServices(handlerType))
                await (Task)handlerType.GetMethod("HandleAsync")!.Invoke(handler, [domainEvent, ct])!;
        }
        return result;
    }
}
