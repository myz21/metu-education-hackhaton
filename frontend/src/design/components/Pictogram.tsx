import { ImageOff } from "lucide-react";
import styles from "./Pictogram.module.css";

interface Props {
  src?: string;
  alt: string;
  size?: number | string;
  className?: string;
}

export function Pictogram({ src, alt, size = 64, className }: Props) {
  const style = { width: size };
  if (!src)
    return (
      <span className={`${styles.tile} ${styles.empty} ${className ?? ""}`} style={style} aria-hidden="true">
        <ImageOff size="40%" />
      </span>
    );
  return (
    <span className={`${styles.tile} ${className ?? ""}`} style={style}>
      <img src={src} alt={alt} loading="lazy" />
    </span>
  );
}
