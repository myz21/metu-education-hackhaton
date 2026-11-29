import styles from "./Exercise.module.css";

const TIME_INDEX: Record<string, number> = { PAST: 0, PROG: 1, FUT: 2 };
const TIME_LABEL = ["dün", "şimdi", "yarın"];

/**
 * Ekin işlevini gösteren küçük hareketli görsel. Yönelme: top kutuya giriyor; bulunma: kutunun içinde duruyor;
 * ayrılma: kutudan çıkıyor. Zaman ekleri: dün / şimdi / yarın zaman çizgisi.
 */
export function MotionVisual({ code }: { code: string }) {
  if (code in TIME_INDEX) {
    const at = TIME_INDEX[code];
    return (
      <svg className={styles.visual} viewBox="0 0 120 56" role="img" aria-label={`Zaman: ${TIME_LABEL[at]}`}>
        <line x1="10" y1="22" x2="110" y2="22" className={styles.line} />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <circle cx={15 + i * 45} cy="22" r={i === at ? 9 : 5} className={i === at ? styles.dotOn : styles.dot} />
            <text x={15 + i * 45} y="50" textAnchor="middle" className={i === at ? styles.timeOn : styles.time}>
              {TIME_LABEL[i]}
            </text>
          </g>
        ))}
      </svg>
    );
  }
  const motion = code === "DAT" ? styles.into : code === "ABL" ? styles.outof : code === "LOC" ? styles.inside : "";
  if (!motion) return null;
  const label = code === "DAT" ? "Top kutuya giriyor" : code === "ABL" ? "Top kutudan çıkıyor" : "Top kutunun içinde";
  return (
    <svg className={styles.visual} viewBox="0 0 120 56" role="img" aria-label={label}>
      <path d="M62 14 L62 50 L106 50 L106 14" className={styles.box} />
      <circle cx="84" cy="38" r="9" className={`${styles.ball} ${motion}`} />
    </svg>
  );
}
