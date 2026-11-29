import type { CSSProperties, ReactNode } from "react";
import type { WordParts } from "../morph";
import styles from "./WordChip.module.css";

type Tone = "new" | "learning" | "learned" | "plain";

interface Props {
  children?: ReactNode;
  /** Kök ve ek ayrı gösterilsin diye. Verilirse children yerine kullanılır. */
  parts?: WordParts;
  tone?: Tone;
  /** Öğrenci adı gibi renkli hap. Verilirse tone yok sayılır. */
  color?: string;
  selected?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  /** Ek Köprüsü: ekin kategori rengi (verilirse ek bu renkte ve kalın) */
  suffixColor?: string;
}

export function WordChip({ children, parts, tone = "new", color, selected, onClick, ariaLabel, suffixColor }: Props) {
  const className = [
    styles.chip,
    color ? styles.custom : styles[tone],
    onClick ? styles.interactive : "",
    selected ? styles.selected : "",
  ].join(" ");
  const style = color ? ({ "--chip": color } as CSSProperties) : undefined;

  const content = parts ? (
    <>
      <span className={styles.root}>{parts.root}</span>
      {parts.suffix && (
        <span className={styles.suffix} style={suffixColor ? { color: suffixColor, fontWeight: 600, opacity: 1 } : undefined}>
          {parts.suffix}
        </span>
      )}
      {parts.punctuation && <span className={styles.punct}>{parts.punctuation}</span>}
    </>
  ) : (
    <span className={styles.root}>{children}</span>
  );

  if (onClick) {
    return (
      <button type="button" className={className} style={style} onClick={onClick} aria-label={ariaLabel}>
        {content}
      </button>
    );
  }
  return <span className={className} style={style}>{content}</span>;
}
