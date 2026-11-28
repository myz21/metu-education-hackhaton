using Kopru.Api.Dtos;
using Kopru.Api.Services;

namespace Kopru.Tests;

public class PlacementTests
{
    private static void AnswerN(PlacementSession s, params bool[] answers)
    {
        foreach (var correct in answers)
        {
            var lemma = s.CurrentLemma!;
            Assert.Equal(4, s.CurrentOptions.Count);
            Assert.Contains(lemma, s.CurrentOptions);
            var wrong = s.CurrentOptions.First(o => o != lemma);
            s.Answer(lemma, correct ? lemma : wrong);
        }
    }

    [Fact]
    public void Four_of_five_moves_up_a_band()
    {
        var s = new PlacementSession(TestLexicon.Banded(), 2, 1);
        AnswerN(s, true, true, false, true, true);
        Assert.False(s.Done);
        Assert.Equal(3, s.CurrentBand);
        Assert.Equal(2, s.HighestPassedBand);
    }

    [Fact]
    public void Two_of_five_stops()
    {
        var s = new PlacementSession(TestLexicon.Banded(), 2, 2);
        AnswerN(s, true, false, false, true, false);
        Assert.True(s.Done);
        Assert.Equal(1, s.HighestPassedBand);
    }

    [Fact]
    public void Three_of_five_asks_three_more_then_passes_with_five_of_eight()
    {
        var s = new PlacementSession(TestLexicon.Banded(), 1, 3);
        AnswerN(s, true, true, true, false, false);
        Assert.False(s.Done);
        Assert.Equal(1, s.CurrentBand); // still in band 1, extra questions
        AnswerN(s, true, true, false);
        Assert.Equal(2, s.CurrentBand);
        Assert.Equal(1, s.HighestPassedBand);
    }

    [Fact]
    public void Three_of_five_then_four_of_eight_stops()
    {
        var s = new PlacementSession(TestLexicon.Banded(), 1, 4);
        AnswerN(s, true, true, true, false, false);
        AnswerN(s, true, false, false);
        Assert.True(s.Done);
        Assert.Equal(0, s.HighestPassedBand);
    }

    [Fact]
    public void Passing_band_six_finishes()
    {
        var s = new PlacementSession(TestLexicon.Banded(), 6, 5);
        AnswerN(s, true, true, true, true, true);
        Assert.True(s.Done);
        Assert.Equal(6, s.HighestPassedBand);
    }

    [Fact]
    public void Distractors_come_from_same_band_and_words_are_not_repeated()
    {
        var s = new PlacementSession(TestLexicon.Banded(), 3, 6);
        var seen = new HashSet<string>();
        for (int i = 0; i < 5; i++)
        {
            Assert.All(s.CurrentOptions, o => Assert.StartsWith("w3_", o));
            Assert.True(seen.Add(s.CurrentLemma!));
            s.Answer(s.CurrentLemma!, s.CurrentLemma!);
        }
    }
}

public class DtwTests
{
    /// <summary>Synthetic sign: right wrist traces a curve, hand shape opens/closes over time.</summary>
    private static List<FrameDto> Sign(int frames, Func<double, (double wx, double wy, double open)> path, bool mirror = false)
    {
        var list = new List<FrameDto>();
        for (int i = 0; i < frames; i++)
        {
            double t = i / (double)(frames - 1);
            var (wx, wy, open) = path(t);
            double sx = mirror ? -1 : 1;
            double cx = 0.5;
            double X(double x) => cx + sx * (x - cx);
            var pose = new double[9][];
            pose[0] = new[] { 0.5, 0.2, 0, 1 };
            pose[1] = new[] { X(0.6), 0.4, 0, 1 };  // left shoulder (image right when not mirrored)
            pose[2] = new[] { X(0.4), 0.4, 0, 1 };
            pose[3] = new[] { X(0.65), 0.6, 0, 1 };
            pose[4] = new[] { X(0.35), 0.6, 0, 1 };
            pose[5] = new[] { X(0.65), 0.8, 0, 1 };               // left wrist resting
            pose[6] = new[] { X(wx), wy, 0, 1 };                   // right wrist moving
            pose[7] = new[] { X(0.55), 0.9, 0, 1 };
            pose[8] = new[] { X(0.45), 0.9, 0, 1 };
            var hand = new double[21][];
            for (int k = 0; k < 21; k++)
            {
                double ang = k / 20.0 * Math.PI;
                double r = 0.02 + 0.03 * open * (k % 4 + 1) / 4.0;
                hand[k] = new[] { X(wx + r * Math.Cos(ang)), wy - r * Math.Sin(ang), 0 };
            }
            hand[0] = new[] { X(wx), wy, 0 };
            hand[9] = new[] { X(wx), wy - 0.05, 0 };
            list.Add(mirror
                ? new FrameDto { T = t, Pose = Swap(pose), LeftHand = hand, RightHand = null }
                : new FrameDto { T = t, Pose = pose, LeftHand = null, RightHand = hand });
        }
        return list;
    }

    // In a mirrored performance the signer's left side does what the right did.
    private static double[][] Swap(double[][] p) => new[] { p[0], p[2], p[1], p[4], p[3], p[6], p[5], p[8], p[7] };

    private static (double, double, double) Circle(double t) => (0.4 + 0.1 * Math.Cos(2 * Math.PI * t), 0.5 + 0.1 * Math.Sin(2 * Math.PI * t), t);
    private static (double, double, double) Line(double t) => (0.3 + 0.0 * t, 0.7 - 0.4 * t, 1 - t);

    [Fact]
    public void Same_sequence_has_near_zero_distance()
    {
        var a = SignMath.Extract(Sign(40, Circle));
        Assert.True(SignMath.Distance(a, a) < 1e-9);
    }

    [Fact]
    public void Time_stretched_sequence_is_close()
    {
        var a = SignMath.Extract(Sign(30, Circle));
        var b = SignMath.Extract(Sign(45, t => Circle(Math.Pow(t, 1.3))));
        var different = SignMath.Extract(Sign(30, Line));
        var dSame = SignMath.Distance(b, a);
        var dDiff = SignMath.Distance(different, a);
        Assert.True(dSame < 0.1, $"stretched distance {dSame}");
        Assert.True(dDiff > 3 * dSame, $"different {dDiff} vs stretched {dSame}");
    }

    [Fact]
    public void Different_sequence_is_far()
    {
        var a = SignMath.Extract(Sign(40, Circle));
        var b = SignMath.Extract(Sign(40, Line));
        Assert.True(SignMath.Distance(b, a) > 0.2);
    }

    [Fact]
    public void Mirrored_sequence_is_close_thanks_to_mirror_check()
    {
        var a = SignMath.Extract(Sign(40, Circle));
        var m = SignMath.Extract(Sign(40, Circle, mirror: true));
        Assert.True(SignMath.Dtw(m, a) > 0.2, "without mirror check it should be far");
        Assert.True(SignMath.Distance(m, a) < 1e-6);
    }

    [Fact]
    public void Resamples_to_at_most_48_frames()
    {
        Assert.Equal(48, SignMath.Extract(Sign(120, Circle)).Length);
        Assert.Equal(20, SignMath.Extract(Sign(20, Circle)).Length);
    }

    [Fact]
    public void Score_formula()
    {
        Assert.Equal(100, SignMath.Score(0, 0.3));
        Assert.Equal(50, SignMath.Score(0.3, 0.3), 6);
        Assert.Equal(0, SignMath.Score(1, 0.3));
    }
}
