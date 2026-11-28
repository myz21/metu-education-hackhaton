import { Hand, RotateCcw, Snail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./SignVideo.module.css";

interface Props {
  src?: string;
  word: string;
  /** Yavaş başlasın (öğrenme için) */
  slow?: boolean;
  compact?: boolean;
}

/** Kelimenin TİD videosu. Döngüde, sessiz. Video yoksa ya da açılamazsa dürüst boş durum. */
export function SignVideo({ src, word, slow = false, compact = false }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [isSlow, setSlow] = useState(slow);

  useEffect(() => setFailed(false), [src]);
  useEffect(() => setSlow(slow), [slow]);
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = isSlow ? 0.5 : 1;
  }, [isSlow, src, failed]);

  function replay() {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play().catch(() => undefined);
  }

  const available = !!src && !failed;

  return (
    <div className={styles.player}>
      <span className={styles.head}><span className={styles.dot} aria-hidden="true" /> TİD video</span>
      {available ? (
        <>
          <div className={styles.frame} style={compact ? { aspectRatio: "4 / 3" } : undefined}>
            <video ref={ref} src={src} autoPlay loop muted playsInline aria-label={`${word} işareti`}
              onError={() => setFailed(true)}
              onLoadedMetadata={(e) => { e.currentTarget.playbackRate = isSlow ? 0.5 : 1; }} />
          </div>
          <div className={styles.controls}>
            <button type="button" className={styles.control} aria-pressed={isSlow} onClick={() => setSlow(!isSlow)}>
              <Snail size={16} aria-hidden="true" /> Yavaş
            </button>
            <button type="button" className={styles.control} onClick={replay}>
              <RotateCcw size={16} aria-hidden="true" /> Baştan
            </button>
          </div>
        </>
      ) : (
        <div className={styles.empty}>
          <Hand size={32} aria-hidden="true" />
          <span>Bu kelimenin videosu henüz eklenmedi</span>
        </div>
      )}
    </div>
  );
}
