import type { CSSProperties } from "react";

/** Videoların kaynağı. Video indirilmez, bakanlığın sunucusundan oynatılır (ml/tid_sozluk.py). */
export const SIGN_VIDEO_SOURCE = "Kaynak: T.C. Aile ve Sosyal Hizmetler Bakanlığı, Güncel TİD Sözlüğü";

const videoStyle: CSSProperties = { width: "100%", display: "block", borderRadius: "var(--radius-sm)", background: "#000" };
const sourceStyle: CSSProperties = { margin: "var(--space-1) 0 0", fontSize: "0.75rem", opacity: 0.75, textAlign: "center" };

interface Props {
  src: string;
  /** Kelime (erişilebilirlik etiketi için) */
  label: string;
}

/** TİD işaret videosu, altında kaynak notuyla. Kelime kartı ve pratik ekranında kullanılır. */
export function SignVideo({ src, label }: Props) {
  return (
    <figure style={{ margin: 0, width: "100%" }}>
      <video src={src} style={videoStyle} autoPlay loop muted playsInline aria-label={`${label} işareti`} />
      <figcaption style={sourceStyle}>
        <a href="https://tidsozluk.aile.gov.tr" target="_blank" rel="noreferrer" style={{ color: "inherit" }}>
          {SIGN_VIDEO_SOURCE}
        </a>
      </figcaption>
    </figure>
  );
}
