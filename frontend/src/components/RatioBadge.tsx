interface Props {
  ratio: number;
  passed: boolean;
  maxRatio?: number;
}

/** "%8 yeni ✓" (green) or "%13 yeni" (orange, threshold exceeded). */
export function RatioBadge({ ratio, passed, maxRatio = 0.1 }: Props) {
  const ok = passed && ratio <= maxRatio + 1e-9;
  const pctText = `%${Math.round(ratio * 100)} yeni`;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${
        ok ? "bg-green-100 text-green-800 ring-2 ring-green-500" : "bg-orange-100 text-orange-800 ring-2 ring-orange-500"
      }`}
      title={ok ? "Yeni kelime oranı sınırın altında" : "Yeni kelime oranı sınırı aşıyor"}
    >
      {pctText} {ok ? "✓" : "⚠"}
    </span>
  );
}
