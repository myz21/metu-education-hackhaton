import type { Suffix } from "../../api";
import { suffixStyle } from "../../design/suffix";
import styles from "./Suffixes.module.css";

interface Props {
  suffix?: Suffix | null;
  /** Kod yerine gösterilecek metin (ör. ekin yüzeyi "-ye") */
  text?: string;
  size?: "sm" | "md";
}

/** Ekin renkli kısa etiketi. Renk tek başına bilgi taşımasın diye kod (DAT) her zaman yazılır. */
export function SuffixTag({ suffix, text, size = "sm" }: Props) {
  return (
    <span className={`${styles.tag} ${size === "md" ? styles.tagMd : ""}`} style={suffixStyle(suffix)}>
      {text && <span className={styles.tagText}>{text}</span>}
      <span className={styles.tagCode}>{suffix?.code ?? "ek"}</span>
    </span>
  );
}
