using Kopru.Api.Dtos;

namespace Kopru.Api.Services;

/// <summary>
/// Landmark feature extraction + DTW (spec 4.11). Feature vector layout per frame (92 dims):
/// [0..7]   position: leftWrist, rightWrist, leftElbow, rightElbow (x,y) relative to shoulder midpoint / shoulder width
/// [8..49]  left hand: 21 points (x,y) relative to its wrist / palm size (wrist → middle MCP, point 9)
/// [50..91] right hand: same
/// </summary>
public static class SignMath
{
    public const int PosDims = 8;
    public const int HandDims = 42;
    public const int Dims = PosDims + 2 * HandDims;
    public const int MaxFrames = 48;
    public const double HandWeight = 0.6;
    public const double PosWeight = 0.4;

    // Indices into the 9-point pose array: 0 nose, 1 L-shoulder(11), 2 R-shoulder(12), 3 L-elbow(13), 4 R-elbow(14),
    // 5 L-wrist(15), 6 R-wrist(16), 7 L-hip(23), 8 R-hip(24)
    private static readonly int[] PosPoints = { 5, 6, 3, 4 };

    public static double[][] Extract(IReadOnlyList<FrameDto> frames)
    {
        var raw = new List<double[]>();
        double[]? lastLeft = null, lastRight = null;
        foreach (var f in frames)
        {
            if (f.Pose == null || f.Pose.Length < 7) continue;
            var ls = f.Pose[1]; var rs = f.Pose[2];
            if (ls == null || rs == null || ls.Length < 2 || rs.Length < 2) continue;
            double ox = (ls[0] + rs[0]) / 2, oy = (ls[1] + rs[1]) / 2;
            double scale = Math.Sqrt(Sq(ls[0] - rs[0]) + Sq(ls[1] - rs[1]));
            if (scale < 1e-3) continue;

            var v = new double[Dims];
            for (int k = 0; k < PosPoints.Length; k++)
            {
                var p = f.Pose[PosPoints[k]];
                if (p == null || p.Length < 2) continue;
                v[2 * k] = (p[0] - ox) / scale;
                v[2 * k + 1] = (p[1] - oy) / scale;
            }
            var left = HandShape(f.LeftHand) ?? lastLeft;
            var right = HandShape(f.RightHand) ?? lastRight;
            if (left != null) { Array.Copy(left, 0, v, PosDims, HandDims); lastLeft = left; }
            if (right != null) { Array.Copy(right, 0, v, PosDims + HandDims, HandDims); lastRight = right; }
            raw.Add(v);
        }
        return Resample(Smooth(raw.ToArray()), MaxFrames);
    }

    private static double[]? HandShape(double[][]? hand)
    {
        if (hand == null || hand.Length < 21) return null;
        var w = hand[0]; var m = hand[9];
        if (w == null || m == null) return null;
        double palm = Math.Sqrt(Sq(m[0] - w[0]) + Sq(m[1] - w[1]));
        if (palm < 1e-6) return null;
        var v = new double[HandDims];
        for (int i = 0; i < 21; i++)
        {
            if (hand[i] == null || hand[i].Length < 2) return null;
            v[2 * i] = (hand[i][0] - w[0]) / palm;
            v[2 * i + 1] = (hand[i][1] - w[1]) / palm;
        }
        return v;
    }

    public static double[][] Smooth(double[][] seq, int window = 3)
    {
        if (seq.Length < 2) return seq;
        int half = window / 2;
        var res = new double[seq.Length][];
        for (int i = 0; i < seq.Length; i++)
        {
            int a = Math.Max(0, i - half), b = Math.Min(seq.Length - 1, i + half);
            var v = new double[seq[i].Length];
            for (int j = a; j <= b; j++)
                for (int d = 0; d < v.Length; d++) v[d] += seq[j][d];
            for (int d = 0; d < v.Length; d++) v[d] /= (b - a + 1);
            res[i] = v;
        }
        return res;
    }

    /// <summary>Linear resampling down to at most <paramref name="max"/> frames.</summary>
    public static double[][] Resample(double[][] seq, int max)
    {
        if (seq.Length <= max || seq.Length < 2) return seq;
        var res = new double[max][];
        for (int i = 0; i < max; i++)
        {
            double pos = i * (seq.Length - 1) / (double)(max - 1);
            int lo = (int)Math.Floor(pos), hi = Math.Min(lo + 1, seq.Length - 1);
            double t = pos - lo;
            var v = new double[seq[lo].Length];
            for (int d = 0; d < v.Length; d++) v[d] = seq[lo][d] * (1 - t) + seq[hi][d] * t;
            res[i] = v;
        }
        return res;
    }

    /// <summary>Flip x and swap left/right (for left-handed signers).</summary>
    public static double[][] Mirror(double[][] seq) => seq.Select(MirrorFrame).ToArray();

    private static double[] MirrorFrame(double[] f)
    {
        var m = new double[f.Length];
        // position block: swap (LW,RW) and (LE,RE), negate x
        int[] swap = { 1, 0, 3, 2 };
        for (int k = 0; k < 4; k++)
        {
            m[2 * swap[k]] = -f[2 * k];
            m[2 * swap[k] + 1] = f[2 * k + 1];
        }
        for (int i = 0; i < HandDims; i += 2)
        {
            m[PosDims + HandDims + i] = -f[PosDims + i];          // left → right
            m[PosDims + HandDims + i + 1] = f[PosDims + i + 1];
            m[PosDims + i] = -f[PosDims + HandDims + i];          // right → left
            m[PosDims + i + 1] = f[PosDims + HandDims + i + 1];
        }
        return m;
    }

    public static double FrameDistance(double[] a, double[] b)
    {
        double pos = 0, hand = 0;
        for (int d = 0; d < PosDims; d++) pos += Sq(a[d] - b[d]);
        for (int d = PosDims; d < Dims; d++) hand += Sq(a[d] - b[d]);
        // RMS per 2D point so the two groups are on a comparable scale
        double dp = Math.Sqrt(pos / (PosDims / 2.0));
        double dh = Math.Sqrt(hand / (HandDims * 2 / 2.0));
        return HandWeight * dh + PosWeight * dp;
    }

    /// <summary>DTW with a Sakoe-Chiba band (20% of length), normalized by warping-path length.</summary>
    public static double Dtw(double[][] a, double[][] b, double bandRatio = 0.2)
    {
        int n = a.Length, m = b.Length;
        if (n == 0 || m == 0) return double.PositiveInfinity;
        int w = Math.Max((int)Math.Ceiling(bandRatio * Math.Max(n, m)), Math.Abs(n - m));
        var D = new double[n + 1, m + 1];
        var L = new int[n + 1, m + 1];
        for (int i = 0; i <= n; i++) for (int j = 0; j <= m; j++) D[i, j] = double.PositiveInfinity;
        D[0, 0] = 0;
        for (int i = 1; i <= n; i++)
        {
            int jFrom = Math.Max(1, i - w), jTo = Math.Min(m, i + w);
            for (int j = jFrom; j <= jTo; j++)
            {
                double best = D[i - 1, j - 1]; int len = L[i - 1, j - 1];
                if (D[i - 1, j] < best) { best = D[i - 1, j]; len = L[i - 1, j]; }
                if (D[i, j - 1] < best) { best = D[i, j - 1]; len = L[i, j - 1]; }
                if (double.IsPositiveInfinity(best)) continue;
                D[i, j] = best + FrameDistance(a[i - 1], b[j - 1]);
                L[i, j] = len + 1;
            }
        }
        return double.IsPositiveInfinity(D[n, m]) ? D[n, m] : D[n, m] / L[n, m];
    }

    /// <summary>min(DTW(a,b), DTW(mirror(a),b)).</summary>
    public static double Distance(double[][] query, double[][] template) =>
        Math.Min(Dtw(query, template), Dtw(Mirror(query), template));

    public static double Score(double dTarget, double threshold) =>
        Math.Clamp(100 * (1 - dTarget / (2 * threshold)), 0, 100);

    private static double Sq(double x) => x * x;
}
