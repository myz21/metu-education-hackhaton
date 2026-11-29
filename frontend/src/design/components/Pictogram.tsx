import { useState } from "react";
import styles from "./Pictogram.module.css";

interface Props {
  src?: string;
  alt: string;
  /** Resim yoksa (ya da yüklenemezse) baş harfi gösterilecek kelime. Verilmezse alt kullanılır. */
  label?: string;
  size?: number | string;
  className?: string;
}

// Resmi olmayan kelimede (çoğu soyut: dikkat, erken) kırık resim yerine kelimenin baş harfi.
export function Pictogram({ src, alt, label, size = 64, className }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const style = { width: size };
  const word = (label ?? alt).trim();

  if (!src || failed === src)
    return (
      <span className={`${styles.tile} ${styles.letter} ${className ?? ""}`} style={style} aria-hidden="true">
        {word && <span>{word.charAt(0).toLocaleUpperCase("tr")}</span>}
      </span>
    );
  return (
    <span className={`${styles.tile} ${className ?? ""}`} style={style}>
      <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} />
    </span>
  );
}
