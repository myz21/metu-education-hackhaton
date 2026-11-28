namespace Kopru.Api.Models;

public enum WordStatus { New, Learning, Learned }
public enum WordSource { Seed, Placement, Inferred, Interaction }
public enum InteractionType { Tap, QuestionAnswer, SignCheck, PlacementAnswer, WordCheckChoice }
public enum SignSource { Webcam, Video }

public class Student
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public int ReadingLevelBand { get; set; }
    public string? Interest { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<StudentWord> Words { get; set; } = new();
}

public class Word
{
    public int Id { get; set; }
    public string Lemma { get; set; } = "";
    public int Band { get; set; }
    public string GlossEn { get; set; } = "";
    public bool IsConcrete { get; set; }
    public int? PictogramId { get; set; }
}

public class StudentWord
{
    public int StudentId { get; set; }
    public string Lemma { get; set; } = "";
    public double PKnown { get; set; }
    public WordStatus Status { get; set; }
    public int SeenCount { get; set; }
    public int SuccessCount { get; set; }
    public int FailCount { get; set; }
    public DateTime? LastSeenAt { get; set; }
    public WordSource Source { get; set; }
}

public class SourceText
{
    public int Id { get; set; }
    public string OriginalText { get; set; } = "";
    public string KeyLemmasJson { get; set; } = "[]";
    public string? ImagePath { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AdaptedText
{
    public int Id { get; set; }
    public int SourceTextId { get; set; }
    public int StudentId { get; set; }
    public string ContentJson { get; set; } = "{}";
    public double NewWordRatio { get; set; }
    public int Attempts { get; set; }
    public bool PassedValidation { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class InteractionEvent
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public int? AdaptedTextId { get; set; }
    public InteractionType Type { get; set; }
    public string Lemma { get; set; } = "";
    public bool? Correct { get; set; }
    public double? Score { get; set; }
    /// <summary>Question index for QuestionAnswer events.</summary>
    public int? QuestionIndex { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class SignTemplate
{
    public int Id { get; set; }
    public string Lemma { get; set; } = "";
    public SignSource Source { get; set; }
    public string FramesJson { get; set; } = "[]";
    public int FrameCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class SignCalibration
{
    public string Lemma { get; set; } = "";
    public double Threshold { get; set; }
}

public class LlmCacheEntry
{
    public string Hash { get; set; } = "";
    public string Model { get; set; } = "";
    public string ResponseText { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class PictogramCache
{
    public string Lemma { get; set; } = "";
    public int? PictogramId { get; set; }
    public string Locale { get; set; } = "tr";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
