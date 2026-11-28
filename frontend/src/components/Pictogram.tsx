import { useState } from "react";

interface Props {
  url: string | null | undefined;
  alt: string;
  size?: number;
  className?: string;
  /** Render an empty (invisible) box of the same size, used for stopwords to keep alignment. */
  empty?: boolean;
}

/** Pictogram image with a soft placeholder when missing or failing to load. */
export function Pictogram({ url, alt, size = 56, className = "", empty = false }: Props) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size };

  if (empty) return <div style={style} className={className} aria-hidden />;

  if (!url || failed) {
    return (
      <div
        style={style}
        className={`flex items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 ${className}`}
        title="Resim yok"
        aria-label={`${alt} (resim yok)`}
      >
        <svg viewBox="0 0 24 24" width={size * 0.45} height={size * 0.45} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="9" cy="9" r="2" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      style={style}
      className={`object-contain ${className}`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
