namespace Kopru.Api.Dtos;

public record StatusCounts(int New, int Learning, int Learned);

public record StudentSummaryDto(int Id, string Name, int ReadingLevelBand, string? Interest, double EstimatedVocabulary, StatusCounts Counts);

public record CreateStudentRequest(string Name, int ReadingLevelBand, string? Interest);

public record WordProfileDto(string Lemma, double PKnown, string Status, int Band, string? GlossEn, string? PictogramUrl);

public record StudentProfileDto(StudentSummaryDto Student, List<WordProfileDto> Words);

public record AdaptedListItemDto(int Id, int SourceTextId, string Title, double NewWordRatio, bool PassedValidation, DateTime CreatedAt);

// ---- texts / adaptation ----

public record SourceTextDto(int SourceTextId, string OriginalText, List<string> KeyLemmas);
public record TextBody(string Text);
public record AdaptRequest(List<int> StudentIds);

public class TokenDto
{
    public string Text { get; set; } = "";
    public string? Lemma { get; set; }
    public bool IsWord { get; set; }
    public bool IsNew { get; set; }
    public bool IsProperNoun { get; set; }
    public bool IsStopword { get; set; }
    public string? PictogramUrl { get; set; }
    public string? SignVideoUrl { get; set; }
}

public class SentenceDto
{
    public List<TokenDto> Tokens { get; set; } = new();
}

public class NewWordDto
{
    public string Lemma { get; set; } = "";
    public string Surface { get; set; } = "";
    public string? GlossEn { get; set; }
    public string? PictogramUrl { get; set; }
    public string? SignVideoUrl { get; set; }
    public bool HasSignTemplate { get; set; }
}

public class OptionDto
{
    public string Lemma { get; set; } = "";
    public string Label { get; set; } = "";
    public string? GlossEn { get; set; }
    public string? PictogramUrl { get; set; }
}

public class QuestionDto
{
    public string Question { get; set; } = "";
    public string TargetLemma { get; set; } = "";
    public List<OptionDto> Options { get; set; } = new();
}

/// <summary>Persisted question including the answer (never sent to the client).</summary>
public class StoredQuestion : QuestionDto
{
    public string CorrectLemma { get; set; } = "";
}

/// <summary>Shape of AdaptedText.ContentJson.</summary>
public class AdaptedContent
{
    public string Title { get; set; } = "";
    public List<SentenceDto> Sentences { get; set; } = new();
    public List<NewWordDto> NewWords { get; set; } = new();
    public List<StoredQuestion> Questions { get; set; } = new();
}

public class AdaptedTextDto
{
    public int Id { get; set; }
    public int SourceTextId { get; set; }
    public int StudentId { get; set; }
    public string StudentName { get; set; } = "";
    public int ReadingLevelBand { get; set; }
    public string? Interest { get; set; }
    public string Title { get; set; } = "";
    public double NewWordRatio { get; set; }
    public int Attempts { get; set; }
    public bool PassedValidation { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<SentenceDto> Sentences { get; set; } = new();
    public List<NewWordDto> NewWords { get; set; } = new();
    public List<QuestionDto> Questions { get; set; } = new();
}

// ---- interaction ----

public record TapRequest(int AdaptedTextId, int StudentId, string Lemma);
public record TapResponse(string Lemma, double PKnown, string Status);
public record AnswerItem(int QuestionIndex, string ChosenLemma);
public record AnswersRequest(int StudentId, List<AnswerItem> Answers);
public record AnswerResult(int QuestionIndex, bool Correct, string CorrectLemma);
public record AnswersResponse(List<AnswerResult> Results, int CorrectCount, int Total);

public record WordCheckItemDto(string Lemma, string Surface, string? GlossEn, string? PictogramUrl, string? SignVideoUrl, bool HasSignTemplate, List<OptionDto> Options);
public record WordCheckDto(List<WordCheckItemDto> Items);
public record WordCheckAnswerRequest(int StudentId, string Lemma, string ChosenLemma);
public record WordCheckAnswerResponse(bool Correct, double PKnown);

// ---- placement ----

public record PlacementAnswerRequest(string Lemma, string ChosenLemma);
public record PlacementQuestionDto(string Lemma, int Band, List<OptionDto> Options);
public record PlacementProgressDto(int Answered, int CurrentBand, int MaxBand);
public record PlacementSummaryDto(int HighestPassedBand, double EstimatedVocabulary, int Correct, int Total);
public record PlacementStepDto(bool Done, bool? LastCorrect, PlacementQuestionDto? Question, PlacementProgressDto? Progress, PlacementSummaryDto? Summary);

// ---- signs ----

public class FrameDto
{
    public double T { get; set; }
    public double[][]? Pose { get; set; }
    public double[][]? LeftHand { get; set; }
    public double[][]? RightHand { get; set; }
}

public record VerifyRequest(int? StudentId, string Lemma, List<FrameDto> Frames);
public record VerifyResponse(bool Accepted, double Score, double DTarget, string? NearestOtherLemma, double? DOther, double Threshold);
public record CreateTemplateRequest(string Lemma, string Source, List<FrameDto> Frames);
public record TemplateInfoDto(int Id, string Source, int FrameCount, DateTime CreatedAt);
public record TemplateGroupDto(string Lemma, int Count, List<TemplateInfoDto> Templates);
public record CalibrationRowDto(string Lemma, int TemplateCount, double? IntraMean, string? NearestOtherLemma, double? InterMin, double Threshold, bool IsManual);
public record ThresholdBody(double? Threshold);
public record SignLibraryItemDto(string Lemma, string? VideoUrl, int TemplateCount);

// ---- reports ----

public record ComprehensionPointDto(int AdaptedTextId, string Title, DateTime CreatedAt, int Correct, int Total, double Ratio);
public record StrugglingWordDto(string Lemma, double PKnown, string? PictogramUrl);
public record BepDto(List<string> WeeklyGoals, List<string> FocusLemmas);
public record StudentReportDto(StudentSummaryDto Student, List<ComprehensionPointDto> Comprehension, StatusCounts StatusCounts,
    List<StrugglingWordDto> Struggling, List<WordProfileDto> Words, BepDto? Bep, string? BepError);
