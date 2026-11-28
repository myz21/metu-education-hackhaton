using Kopru.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Api.Data;

public class KopruDbContext : DbContext
{
    public KopruDbContext(DbContextOptions<KopruDbContext> options) : base(options) { }

    public DbSet<Student> Students => Set<Student>();
    public DbSet<Word> Words => Set<Word>();
    public DbSet<StudentWord> StudentWords => Set<StudentWord>();
    public DbSet<SourceText> SourceTexts => Set<SourceText>();
    public DbSet<AdaptedText> AdaptedTexts => Set<AdaptedText>();
    public DbSet<InteractionEvent> InteractionEvents => Set<InteractionEvent>();
    public DbSet<SignTemplate> SignTemplates => Set<SignTemplate>();
    public DbSet<SignCalibration> SignCalibrations => Set<SignCalibration>();
    public DbSet<LlmCacheEntry> LlmCache => Set<LlmCacheEntry>();
    public DbSet<PictogramCache> PictogramCache => Set<PictogramCache>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Word>().HasIndex(w => w.Lemma).IsUnique();
        b.Entity<StudentWord>().HasKey(sw => new { sw.StudentId, sw.Lemma });
        b.Entity<StudentWord>().Property(x => x.Status).HasConversion<string>();
        b.Entity<StudentWord>().Property(x => x.Source).HasConversion<string>();
        b.Entity<Student>().HasMany(s => s.Words).WithOne().HasForeignKey(w => w.StudentId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<InteractionEvent>().Property(x => x.Type).HasConversion<string>();
        b.Entity<InteractionEvent>().HasIndex(x => new { x.StudentId, x.AdaptedTextId });
        b.Entity<AdaptedText>().HasIndex(x => x.SourceTextId);
        b.Entity<SignTemplate>().Property(x => x.Source).HasConversion<string>();
        b.Entity<SignTemplate>().HasIndex(x => x.Lemma);
        b.Entity<SignCalibration>().HasKey(x => x.Lemma);
        b.Entity<LlmCacheEntry>().HasKey(x => x.Hash);
        b.Entity<PictogramCache>().HasKey(x => x.Lemma);
    }
}
