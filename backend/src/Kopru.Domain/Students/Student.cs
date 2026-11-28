using Kopru.Domain.Common;

namespace Kopru.Domain.Students;

public class Student : AggregateRoot
{
    private Student() { }

    public Student(string id, string name, int knownWordCount)
    {
        Id = id;
        Name = name;
        KnownWordCount = knownWordCount;
    }

    public string Id { get; private set; } = "";
    public string Name { get; private set; } = "";
    public int KnownWordCount { get; private set; }
    public List<WordMastery> Words { get; private set; } = [];
    public List<ReadingRecord> History { get; private set; } = [];

    public IEnumerable<string> KnownRoots =>
        Words.Where(w => w.Status == WordStatus.Learned).Select(w => w.Root);

    public WordMastery WordFor(string root, string? pictogramUrl = null, string? signVideoUrl = null)
    {
        var word = Words.FirstOrDefault(w => w.Root == root);
        if (word is null)
        {
            word = new WordMastery(Id, root, WordStatus.Unknown, pictogramUrl, signVideoUrl);
            Words.Add(word);
        }
        else word.FillMedia(pictogramUrl, signVideoUrl);
        return word;
    }

    public void RecordAnswer(string root, bool correct)
    {
        if (WordFor(root).RecordAnswer(correct)) KnownWordCount++;
    }

    public void AddReading(ReadingRecord record) => History.Add(record);

    /// <summary>En çok dokunulan, henüz öğrenilmemiş kelime.</summary>
    public string? StruggleWord =>
        Words.Where(w => w.Status != WordStatus.Learned && w.TapCount > 0)
            .OrderByDescending(w => w.TapCount)
            .Select(w => w.Root)
            .FirstOrDefault();
}
