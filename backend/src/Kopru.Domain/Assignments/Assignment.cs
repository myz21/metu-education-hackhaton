using Kopru.Domain.Common;
using Kopru.Domain.Texts;

namespace Kopru.Domain.Assignments;

/// <param name="Attempt">Kaçıncı deneme (1 = ilk)</param>
/// <param name="FirstAttemptCorrect">İlk denemede doğru muydu. Anlama oranı ve puan buna göre hesaplanır.</param>
public record Answer(string QuestionId, string Selected, bool Correct, DateTimeOffset At, int Attempt = 1, bool FirstAttemptCorrect = false);

/// <summary>Bir öğrenciye gönderilmiş okuma ödevi. Uyarlanmış metnin bir kopyasını taşır.</summary>
public class Assignment : AggregateRoot
{
    private Assignment() { }

    public Assignment(string id, string studentId, string textId, string title, List<Word> words, List<Question> questions,
        DateTimeOffset? assignedAt = null)
    {
        AssignedAt = assignedAt ?? DateTimeOffset.UtcNow;
        Id = id;
        StudentId = studentId;
        TextId = textId;
        Title = title;
        Words = words;
        Questions = questions;
    }

    public string Id { get; private set; } = "";
    public string StudentId { get; private set; } = "";
    public string TextId { get; private set; } = "";
    public string Title { get; private set; } = "";
    /// <summary>Öğretmenin ödevi gönderdiği an.</summary>
    public DateTimeOffset AssignedAt { get; private set; }
    public List<Word> Words { get; private set; } = [];
    public List<Question> Questions { get; private set; } = [];
    public List<Answer> Answers { get; private set; } = [];
    public int TapCount { get; private set; }

    public bool IsComplete => Questions.All(q => Answers.Any(a => a.QuestionId == q.Id));

    public double NewWordRatio => Words.Count == 0 ? 0 : (double)Words.Count(w => w.IsNew) / Words.Count;

    public Question GetQuestion(string questionId) =>
        Questions.FirstOrDefault(q => q.Id == questionId)
        ?? throw new KeyNotFoundException($"Soru bulunamadı: {questionId}");

    /// <summary>
    /// Cevabı kaydeder. Öğrenci aynı soruyu tekrar deneyebilir: son deneme saklanır ama kelime takibini,
    /// puanı ve anlama oranını sadece ilk deneme etkiler (tekrar deneme öğrenmeyi şişirmesin).
    /// </summary>
    public Answer Submit(string questionId, string selected)
    {
        var question = GetQuestion(questionId);
        var previous = Answers.FirstOrDefault(a => a.QuestionId == questionId);
        var wasComplete = IsComplete;
        var correct = question.Answer == selected;

        var answer = previous is null
            ? new Answer(questionId, selected, correct, DateTimeOffset.UtcNow, 1, correct)
            : previous with { Selected = selected, Correct = correct, At = DateTimeOffset.UtcNow, Attempt = previous.Attempt + 1 };
        if (previous is not null) Answers.Remove(previous);
        Answers.Add(answer);

        Raise(new AnswerSubmitted(Id, StudentId, question.TargetRoot, correct, IsFirstAttempt: previous is null));
        if (!wasComplete && IsComplete) Raise(new AssignmentCompleted(Id, StudentId));
        return answer;
    }

    /// <summary>İlk denemede doğru cevaplanan soruların oranı.</summary>
    public double Comprehension =>
        Questions.Count == 0 ? 0 : (double)Answers.Count(a => a.FirstAttemptCorrect) / Questions.Count;

    public void RecordWordTap(string root)
    {
        TapCount++;
        Raise(new WordTapped(Id, StudentId, root));
    }
}

public record AnswerSubmitted(string AssignmentId, string StudentId, string TargetRoot, bool Correct, bool IsFirstAttempt = true) : IDomainEvent;

public record AssignmentCompleted(string AssignmentId, string StudentId) : IDomainEvent;

public record WordTapped(string AssignmentId, string StudentId, string Root) : IDomainEvent;
