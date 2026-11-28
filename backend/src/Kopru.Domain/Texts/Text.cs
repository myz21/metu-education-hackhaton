using Kopru.Domain.Common;

namespace Kopru.Domain.Texts;

/// <summary>Öğretmenin yüklediği metin ve her öğrenci için uyarlanmış hâlleri.</summary>
public class Text : AggregateRoot
{
    private Text() { }

    public Text(string id, string title, string original, double newWordLimit, List<Adaptation> adaptations)
    {
        Id = id;
        Title = title;
        Original = original;
        NewWordLimit = newWordLimit;
        Adaptations = adaptations;
    }

    public string Id { get; private set; } = "";
    public string Title { get; private set; } = "";
    public string Original { get; private set; } = "";
    public double NewWordLimit { get; private set; }
    public List<Adaptation> Adaptations { get; private set; } = [];
    public DateTimeOffset? PublishedAt { get; private set; }

    public void Publish()
    {
        if (PublishedAt is not null) return;
        PublishedAt = DateTimeOffset.UtcNow;
        Raise(new TextPublished(Id));
    }
}

/// <summary>Bir metnin bir öğrenciye uyarlanmış hâli.</summary>
public record Adaptation(string StudentId, List<Word> Words, List<Question> Questions)
{
    public double NewWordRatio => Words.Count == 0 ? 0 : (double)Words.Count(w => w.IsNew) / Words.Count;
}

public record TextPublished(string TextId) : IDomainEvent;
