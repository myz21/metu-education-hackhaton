using System.Net.Http.Json;
using System.Text.Json;
using Kopru.Application.Abstractions;
using Kopru.Domain.Texts;

namespace Kopru.Infrastructure.Ml;

/// <summary>
/// Python FastAPI servisine HTTP ile bağlanan Adapter. JSON alan adları snake_case
/// (Python tarafının alışkanlığı). Sözleşme: contracts/ klasörü.
/// </summary>
public class HttpMlService(HttpClient http) : IMlService
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
    };

    public async Task<MlAdaptation> AdaptAsync(MlAdaptRequest request, CancellationToken ct = default)
    {
        var body = new
        {
            text = request.Text,
            known_roots = request.KnownRoots,
            new_word_limit = request.NewWordLimit,
            target_words = request.TargetWords ?? [],
            suffix_states = request.SuffixStates is null ? null : new
            {
                mastered = request.SuffixStates.Mastered,
                practicing = request.SuffixStates.Practicing,
                locked = request.SuffixStates.Locked,
            },
        };
        var response = await http.PostAsJsonAsync("adapt", body, Json, ct);
        response.EnsureSuccessStatusCode();
        var result = await response.Content.ReadFromJsonAsync<AdaptResponse>(Json, ct)
            ?? throw new InvalidOperationException("ML servisi boş cevap döndü.");
        return new MlAdaptation(result.Words, result.Questions);
    }

    public async Task<MlRecognition> RecognizeAsync(MlRecognizeRequest request, CancellationToken ct = default)
    {
        var body = new { frames = request.Frames, candidates = request.Candidates };
        var response = await http.PostAsJsonAsync("recognize", body, Json, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<MlRecognition>(Json, ct)
            ?? throw new InvalidOperationException("ML servisi boş cevap döndü.");
    }

    public async Task<MlSequenceRecognition> RecognizeSequenceAsync(MlSequenceRequest request, CancellationToken ct = default)
    {
        var body = new { frames = request.Frames, positions = request.Positions };
        var response = await http.PostAsJsonAsync("recognize_sequence", body, Json, ct);
        if (response.StatusCode == System.Net.HttpStatusCode.UnprocessableEntity)
            throw new UnprocessableException("İşaretler tanınamadı. Tekrar dene ya da kartlara dokun.");
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<MlSequenceRecognition>(Json, ct)
            ?? throw new InvalidOperationException("ML servisi boş cevap döndü.");
    }

    private record AdaptResponse(List<Word> Words, List<Question> Questions, double NewWordRatio);
}
