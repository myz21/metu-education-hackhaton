// Köprü logosu: "KÖ" + "PR" yazan kemerli köprü bloğu + "Ü".
// Kaynak tasarım: _local içindeki logo zip dosyası (Main.dc.html). PNG kopyası: public/brand/kopru-logo.png

interface MarkProps {
  size?: number; // genişlik px
  rotate?: boolean;
}

/** Sadece köprü işareti (PR bloğu ve damla). Küçük alanlar ve favicon için. */
export function LogoMark({ size = 40, rotate = true }: MarkProps) {
  return (
    <svg viewBox="0 0 240 180" width={size} height={(size * 180) / 240} aria-hidden="true"
      style={{ transform: rotate ? "rotate(-4deg)" : undefined, flex: "none", overflow: "visible" }}>
      <path fill="var(--brand-drop)" stroke="var(--brand-ink)" strokeWidth="6" strokeLinejoin="round"
        d="M94 100 Q120 88 146 100 Q152 118 140 128 Q132 146 126 164 Q120 174 114 164 Q109 146 101 129 Q88 118 94 100 Z" />
      <path fill="var(--brand-bridge)" stroke="var(--brand-ink)" strokeWidth="7" strokeLinejoin="round"
        d="M14 22 Q14 8 28 8 H212 Q226 8 226 22 V148 Q226 158 216 158 H192 Q182 158 182 148 V128 Q120 62 58 128 V148 Q58 158 48 158 H24 Q14 158 14 148 Z" />
      <text x="120" y="82" textAnchor="middle" fontFamily="var(--font-brand)" fontWeight="900" fontSize="78"
        letterSpacing="-3" fill="var(--brand-ink)">PR</text>
    </svg>
  );
}

interface Props {
  /** Yazı yüksekliği px. Köprü bloğu buna göre ölçeklenir. */
  size?: number;
  /** Harf rengi: açık zeminde koyu, koyu zeminde beyaz */
  color?: string;
}

/** Tam logo: KÖ [PR köprüsü] Ü */
export function Logo({ size = 28, color = "var(--ink)" }: Props) {
  return (
    <span role="img" aria-label="Köprü" style={{
      display: "inline-flex", alignItems: "center", gap: size * 0.03, flex: "none",
      fontFamily: "var(--font-brand)", fontWeight: 900, fontSize: size, lineHeight: 1, color,
    }}>
      <span aria-hidden="true" style={{ letterSpacing: "-0.015em" }}>KÖ</span>
      <span aria-hidden="true" style={{ display: "inline-flex", marginTop: size * 0.26 }}>
        <LogoMark size={size * 1.82} />
      </span>
      <span aria-hidden="true">Ü</span>
    </span>
  );
}
