using Kopru.Application.Abstractions;
using Kopru.Application.Contracts;
using Kopru.Domain.Students;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Application.Rewards;

/// <summary>Puan, seviye, seri ve rozetler. Puanı kazandıran olaylar EventHandlers altında.</summary>
public class RewardsService(IAppDbContext db, ICurrentUser currentUser)
{
    public async Task<RewardsDto> GetAsync(string studentId, CancellationToken ct) => ToDto(await LoadAsync(studentId, ct));

    /// <summary>Yakala oyunu bitti: en iyi skor ve puan güncellenir.</summary>
    public async Task<GameResultDto> RecordGameAsync(string studentId, GameResultRequest request, CancellationToken ct)
    {
        if (request.Score < 0 || request.Hits < 0 || request.Misses < 0)
            throw new UnprocessableException("Oyun sonucu geçersiz.");
        var student = await LoadAsync(studentId, ct);
        var before = student.Xp;
        var newBadges = student.RecordGame(request.Score, Clock.Today);
        await db.SaveChangesAsync(ct);

        var dto = ToDto(student);
        return new GameResultDto(student.Xp - before, dto.Badges.Where(b => newBadges.Contains(b.Id)).ToList(), dto);
    }

    public static RewardsDto ToDto(Student s) => new(
        s.Xp,
        s.Level,
        s.Xp % Student.XpPerLevel,
        Student.XpPerLevel,
        s.StreakDays,
        s.BestGameScore,
        BadgeCatalog.All.Select(b =>
        {
            var earned = s.Badges.FirstOrDefault(e => e.Id == b.Id);
            return new BadgeDto(b.Id, b.Title, b.Description, earned is not null, earned?.EarnedOn.ToString("yyyy-MM-dd"));
        }).ToList());

    private async Task<Student> LoadAsync(string studentId, CancellationToken ct)
    {
        currentUser.EnsureCanAccessStudent(studentId);
        return await db.Students.Include(s => s.Words).FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException($"Öğrenci bulunamadı: {studentId}");
    }
}
