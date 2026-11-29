using Kopru.Application.Abstractions;
using Kopru.Infrastructure.Demo;
using Microsoft.EntityFrameworkCore;

namespace Kopru.Infrastructure.Ml;

/// <summary>
/// Python servisi hazır olana kadar kullanılan sahte ML servisi.
/// Uyarlama: demo metinlerinden (data/seed/demo_texts.json) öğrencinin seviyesine en yakın uyarlama; bilinmeyen
/// metinde yayınlanmış demo metni. Tanıma: sorunun doğru cevabı.
/// </summary>
public class MockMlService(IAppDbContext db) : IMlService
{
    public async Task<MlAdaptation> AdaptAsync(MlAdaptRequest request, CancellationToken ct = default)
    {
        await Task.Delay(800, ct);
        var adaptation = DemoTexts.Find(request.Text, request.KnownWordCount)
            ?? DemoTexts.Nearest(DemoTexts.Published, request.KnownWordCount);
        return new MlAdaptation(DemoTexts.WordsOf(adaptation), DemoTexts.QuestionsOf(adaptation));
    }

    public async Task<MlRecognition> RecognizeAsync(MlRecognizeRequest request, CancellationToken ct = default)
    {
        await Task.Delay(600, ct);
        var assignments = await db.Assignments.AsNoTracking().ToListAsync(ct);
        var question = assignments.SelectMany(a => a.Questions)
            .FirstOrDefault(q => q.Options.Select(o => o.Sign).SequenceEqual(request.Candidates));
        var prediction = question?.Answer ?? request.Candidates[0];
        var scores = request.Candidates.ToDictionary(c => c, c => c == prediction ? 0.94 : 0.02);
        return new MlRecognition(prediction, 0.94, scores);
    }

    /// <summary>Sahte dizi tanıma: her pozisyonda hedef işaret (ilk aday).</summary>
    public async Task<MlSequenceRecognition> RecognizeSequenceAsync(MlSequenceRequest request, CancellationToken ct = default)
    {
        await Task.Delay(600, ct);
        var step = Math.Max(1, request.Frames.Length / Math.Max(1, request.Positions.Count));
        return new MlSequenceRecognition(request.Positions.Select((p, i) => new MlSegment(i * step, (i + 1) * step, p[0], 0.9)).ToList());
    }
}
