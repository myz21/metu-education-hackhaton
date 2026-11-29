/**
 * Köprü yazı logosu: "KÖ" + turkuaz köprü rozetinde "PR" + "Ü".
 * Rozetin altındaki kemer köprüyü, ondan sarkan mercan damla akan suyu anlatır.
 * `size` harf yüksekliğidir (px).
 */
export function Logo({ size = 30, onDark = false }: { size?: number; onDark?: boolean }) {
  const letter: React.CSSProperties = {
    fontFamily: "var(--font-display)",
    fontWeight: 900,
    fontSize: size,
    lineHeight: 1,
    letterSpacing: "-0.02em",
    color: onDark ? "#fff" : "var(--ink)",
  };
  const w = Math.round((size * 240) / 132);
  const h = Math.round((size * 180) / 132);

  return (
    <span
      role="img"
      aria-label="Köprü"
      style={{ display: "inline-flex", alignItems: "center", gap: Math.max(1, size * 0.04), flex: "none" }}
    >
      <span aria-hidden="true" style={letter}>KÖ</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 240 180"
        width={w}
        height={h}
        style={{ transform: "rotate(-4deg)", marginTop: Math.round(size * 0.26), flex: "none" }}
      >
        <path
          fill="var(--orange)"
          stroke="#16121c"
          strokeWidth="7"
          strokeLinejoin="round"
          d="M94 100 Q120 88 146 100 Q152 118 140 128 Q132 146 126 164 Q120 174 114 164 Q109 146 101 129 Q88 118 94 100 Z"
        />
        <path
          fill="var(--teal)"
          stroke="#16121c"
          strokeWidth="8"
          strokeLinejoin="round"
          d="M14 22 Q14 8 28 8 H212 Q226 8 226 22 V148 Q226 158 216 158 H192 Q182 158 182 148 V128 Q120 62 58 128 V148 Q58 158 48 158 H24 Q14 158 14 148 Z"
        />
        <text
          x="120"
          y="82"
          textAnchor="middle"
          fontFamily="Montserrat, sans-serif"
          fontWeight="900"
          fontSize="78"
          letterSpacing="-3"
          fill="#16121c"
        >
          PR
        </text>
      </svg>
      <span aria-hidden="true" style={letter}>Ü</span>
    </span>
  );
}
