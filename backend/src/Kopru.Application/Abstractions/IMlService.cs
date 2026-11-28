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
}

public record MlAdaptRequest(
    string Text,
    IReadOnlyCollection<string> KnownRoots,
    double NewWordLimit,
    int KnownWordCount,
    IReadOnlyCollection<string>? TargetWords = null);

public record MlAdaptation(List<Word> Words, List<Question> Questions);

/// <param name="Frames">Kare başına 75 noktanın (x, y) koordinatları.</param>
public record MlRecognizeRequest(float[][][] Frames, IReadOnlyList<string> Candidates);

public record MlRecognition(string Prediction, double Confidence, Dictionary<string, double> Scores);
