using Kopru.Domain.Common;
using Kopru.Domain.Texts;

namespace Kopru.Domain.Assignments;

public record Answer(string QuestionId, string Selected, bool Correct, DateTimeOffset At);

/// <summary>Bir öğrenciye gönderilmiş okuma ödevi. Uyarlanmış metnin bir kopyasını taşır.</summary>
public class Assignment : AggregateRoot
{
    private Assignment() { }

    public Assignment(string id, string studentId, string textId, string title, List<Word> words, List<Question> questions)
    {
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
    public List<Word> Words { get; private set; } = [];
    public List<Question> Questions { get; private set; } = [];
    public List<Answer> Answers { get; private set; } = [];
    public int TapCount { get; private set; }

    public bool IsComplete => Questions.All(q => Answers.Any(a => a.QuestionId == q.Id));

    public double NewWordRatio => Words.Count == 0 ? 0 : (double)Words.Count(w => w.IsNew) / Words.Count;

    public Question GetQuestion(string questionId) =>
        Questions.FirstOrDefault(q => q.Id == questionId)
        ?? throw new KeyNotFoundException($"Soru bulunamadı: {questionId}");

    public Answer Submit(string questionId, string selected)
    {
        var question = GetQuestion(questionId);
        if (Answers.Any(a => a.QuestionId == questionId))
            throw new InvalidOperationException("Bu soru zaten cevaplandı.");

        var answer = new Answer(questionId, selected, question.Answer == selected, DateTimeOffset.UtcNow);
        Answers.Add(answer);
        Raise(new AnswerSubmitted(Id, StudentId, question.TargetRoot, answer.Correct));
        if (IsComplete) Raise(new AssignmentCompleted(Id, StudentId));
        return answer;
    }

    public void RecordWordTap(string root)
    {
        TapCount++;
        Raise(new WordTapped(Id, StudentId, root));
    }
}

public record AnswerSubmitted(string AssignmentId, string StudentId, string TargetRoot, bool Correct) : IDomainEvent;

public record AssignmentCompleted(string AssignmentId, string StudentId) : IDomainEvent;

public record WordTapped(string AssignmentId, string StudentId, string Root) : IDomainEvent;
