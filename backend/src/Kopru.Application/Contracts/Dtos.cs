using Kopru.Domain.Students;
using Kopru.Domain.Texts;

namespace Kopru.Application.Contracts;

// Frontend'deki src/api/types.ts ile birebir aynı alanlar. JSON camelCase.

public record StudentDto(string Id, string Name, int KnownWordCount);

public record AdaptedTextDto(StudentDto Student, List<Word> Words, List<Question> Questions, double NewWordRatio);

public record AdaptationResultDto(string TextId, string Title, string Original, double NewWordLimit, List<AdaptedTextDto> Adaptations);

/// <summary>Ödev. Completed ise Comprehension ilk denemede doğru cevaplanan soruların oranıdır.</summary>
public record AssignmentDto(string Id, string Title, AdaptedTextDto Text, DateTimeOffset AssignedAt, bool Completed,
    double? Comprehension);

public record AnswerResultDto(bool Correct, string Selected, double? Confidence = null);

public record PracticeResultDto(string Recognized, bool Correct, double Confidence);

/// <param name="Kind">idle, reading, answering, done</param>
public record StudentActivityDto(string Kind, string? Title = null, int? Question = null, int? Total = null);

public record StudentSummaryDto(
    StudentDto Student,
    StudentActivityDto Activity,
    double? LastComprehension,
    string? StruggleWord,
    int LearnedThisWeek,
    int Level,
    int StreakDays);

/// <param name="Sign">Tanıma modelindeki işaret adı; null ise pratik ve oyunda gösterilmez</param>
public record WordMasteryDto(string Root, WordStatus Status, string? PictogramUrl, string? SignVideoUrl, string? Sign);

public record AssignmentHistoryDto(string Title, string Date, double Comprehension, int NewWords);

public record StudentDetailDto(StudentDto Student, List<WordMasteryDto> Words, List<AssignmentHistoryDto> History, List<string> SuggestedWords);

public record StudentProgressDto(List<WordMasteryDto> LearnedThisWeek);

public record BadgeDto(string Id, string Title, string Description, bool Earned, string? EarnedOn);

public record RewardsDto(int Xp, int Level, int LevelXp, int LevelGoal, int StreakDays, int BestGameScore, List<BadgeDto> Badges);

public record GameResultDto(int XpGained, List<BadgeDto> NewBadges, RewardsDto Rewards);

/// <param name="Role">teacher ya da student</param>
public record SessionDto(string Token, string Role, string Name, string? StudentId);

// İstekler
public record LoginRequest(string Username, string Password);

public record GameResultRequest(int Score, int Hits, int Misses);

/// <param name="TargetWords">Öğretmenin metinde geçmesini istediği kelimeler (zorlanılan kelimeler)</param>
public record AdaptTextRequest(string Title, string Text, List<string> StudentIds, double NewWordLimit, List<string>? TargetWords = null);

public record SubmitAnswerRequest(string QuestionId, string Selected);

public record SubmitSignAnswerRequest(string QuestionId, float[][][] Frames);

public record WordTapRequest(string Root);

public record PracticeRequest(string Root, float[][][] Frames);

internal static class Mapping
{
    public static StudentDto ToDto(this Student s) => new(s.Id, s.Name, s.KnownWordCount);

    public static WordMasteryDto ToDto(this WordMastery w) => new(w.Root, w.Status, w.PictogramUrl, w.SignVideoUrl, w.Sign);
}
