import type { CSSProperties, ReactNode } from "react";
import { tiltFor } from "../paper";
import styles from "./PaperStrip.module.css";

type Tone = "new" | "learning" | "learned";

interface Props {
  children: ReactNode;
  tone?: Tone;
  /** Öğrenci kâğıdı gibi özel renk. Verilirse `tone` yok sayılır. */
  color?: string;
  seed?: string;
  lifted?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

export function PaperStrip({ children, tone = "new", color, seed, lifted, onClick, ariaLabel }: Props) {
  const tilt = tiltFor(seed ?? String(children));
  const className = [
    styles.strip,
    color ? styles.custom : styles[tone],
    onClick ? styles.interactive : "",
    lifted ? styles.lifted : "",
  ].join(" ");
  const style = { "--tilt": `${tilt}deg`, ...(color ? { "--strip": color } : {}) } as CSSProperties;

  const inner = (
    <>
      <span className={styles.shadow} aria-hidden="true">
        <span className={styles.paper} />
      </span>
      <span className={styles.label}>{children}</span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={className} style={style} onClick={onClick} aria-label={ariaLabel}>
        {inner}
      </button>
    );
  }
  return (
    <span className={className} style={style}>
      {inner}
    </span>
  );
}
