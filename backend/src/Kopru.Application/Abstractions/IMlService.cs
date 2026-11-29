using Kopru.Domain.Texts;

namespace Kopru.Application.Abstractions;

/// <summary>
/// Python yapay zekâ servisi (Adapter). Uygulama katmanı servisin HTTP ile mi
/// yoksa sahte mi çalıştığını bilmez. Sözleşme: contracts/ klasörü.
/// </summary>
public interface IMlService
{
    Task<MlAdaptation> AdaptAsync(MlAdaptRequest request, CancellationToken ct = default);
    Task<MlRecognition> RecognizeAsync(MlRecognizeRequest request, CancellationToken ct = default);

    /// <summary>Ek Köprüsü: önceden bilinen bir cümlenin işaretlerini sırayla doğrular (sürekli çeviri değil).</summary>
    Task<MlSequenceRecognition> RecognizeSequenceAsync(MlSequenceRequest request, CancellationToken ct = default);
}

public record MlAdaptRequest(
    string Text,
    IReadOnlyCollection<string> KnownRoots,
    double NewWordLimit,
    int KnownWordCount,
    IReadOnlyCollection<string>? TargetWords = null,
    MlSuffixStates? SuffixStates = null);

/// <summary>Ek Köprüsü: Mastered ekler serbest, Practicing hedef (ilki metinde en az 3 kez), Locked kaçınılır.</summary>
public record MlSuffixStates(IReadOnlyCollection<string> Mastered, IReadOnlyCollection<string> Practicing, IReadOnlyCollection<string> Locked);

public record MlAdaptation(List<Word> Words, List<Question> Questions);

/// <param name="Frames">Kare başına 75 noktanın (x, y) koordinatları.</param>
public record MlRecognizeRequest(float[][][] Frames, IReadOnlyList<string> Candidates);

public record MlRecognition(string Prediction, double Confidence, Dictionary<string, double> Scores);

/// <param name="Positions">Her pozisyonun aday işaretleri (AUTSL adları), cümle sırasıyla</param>
public record MlSequenceRequest(float[][][] Frames, IReadOnlyList<IReadOnlyList<string>> Positions);

public record MlSegment(int Start, int End, string Prediction, double Confidence);

public record MlSequenceRecognition(List<MlSegment> Segments);
