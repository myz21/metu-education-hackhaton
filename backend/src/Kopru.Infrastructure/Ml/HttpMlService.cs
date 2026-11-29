using Kopru.Infrastructure.Demo;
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
            // Bildiği kelime sayısı: temel listenin ilk N'i biliniyor sayılır; gönderilmezse ML 150 varsayar
            known_word_count = request.KnownWordCount,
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
        // Resimler frontend'deki dosyalarla aynı sırada olsun (Noto SVG, yerel ARASAAC PNG, ARASAAC sitesi).
        var words = result.Words.Select(w => w with { PictogramUrl = DemoContent.ResolvePicto(w.Root, w.PictogramUrl) }).ToList();
        var questions = result.Questions.Select(q => q with
        {
            Options = q.Options.Select(o => o with { PictogramUrl = DemoContent.ResolvePicto(o.Label, o.PictogramUrl) }).ToList(),
        }).ToList();
        return new MlAdaptation(words, questions);
    }

    public async Task<MlRecognition> RecognizeAsync(MlRecognizeRequest request, CancellationToken ct = default)
    {
        var body = new { frames = request.Frames, candidates = request.Candidates };
        var response = await http.PostAsJsonAsync("recognize", body, Json, ct);
        // ML servisi kaydı reddederse (ör. kişi kadrajda değil) 422 ve Türkçe sebep döner: öğrenciye "tekrar dene"
        if ((int)response.StatusCode == 422)
            throw new UnprocessableException(await ReadDetailAsync(response, ct) ?? "İşaret tanınamadı. Tekrar dene.");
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

    private static async Task<string?> ReadDetailAsync(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            return doc.RootElement.TryGetProperty("detail", out var d) && d.ValueKind == JsonValueKind.String ? d.GetString() : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private record AdaptResponse(List<Word> Words, List<Question> Questions, double NewWordRatio);
}
