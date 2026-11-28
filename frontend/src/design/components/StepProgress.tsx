import type { CSSProperties } from "react";
import styles from "./StepProgress.module.css";

interface Props {
  current: number; // 1'den başlar
  total: number;
  label: string;
  /** TİD adımlarında turkuaz */
  tone?: "blue" | "teal";
}

/** "Adım 1 / 3 · Okuma" gibi akış göstergesi */
export function StepProgress({ current, total, label, tone = "blue" }: Props) {
  const style = { "--accent": tone === "teal" ? "var(--teal)" : "var(--blue)" } as CSSProperties;
  return (
    <div className={styles.steps} style={style}>
      <span className={styles.label}>
        <span className={styles.dot} aria-hidden="true" /> Adım {current} / {total} · {label}
      </span>
      <span className={styles.bits} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={styles.bit} data-state={i + 1 < current ? "done" : i + 1 === current ? "current" : "todo"} />
        ))}
      </span>
    </div>
  );
}
