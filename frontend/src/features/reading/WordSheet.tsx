import { Hand, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Word } from "../../api";
import { Button } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { SignVideo } from "../../sign/SignVideo";
import styles from "./WordSheet.module.css";

interface Props {
  word: Word | null;
  onClose: () => void;
}

// Yeni kelime kartı: kök + ek, pictogram ve TİD videosu.
export function WordSheet({ word, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (word && !dialog.open) dialog.showModal();
    if (!word && dialog.open) dialog.close();
  }, [word]);

  return (
    <dialog ref={ref} className={styles.sheet} onClose={onClose} aria-labelledby="word-title"
      onClick={(e) => e.target === ref.current && onClose()}>
      {word && (
        <div className={styles.body}>
          <div className={styles.head}>
            <h2 id="word-title">{word.surface.replace(/[.,!?]/g, "")}</h2>
            <button type="button" className={styles.close} onClick={onClose} aria-label="Kapat">
              <X size={22} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.morph}>
            <span className={`${styles.part} ${styles.root}`}><small>Kök</small>{word.root}</span>
            {word.suffix && (
              <>
                <span className={styles.plus} aria-hidden="true">+</span>
                <span className={`${styles.part} ${styles.suffix}`}><small>Ek</small>{word.suffix.replace("-", "")}</span>
              </>
            )}
          </div>
          {word.suffix && <p className={styles.meaning}>{word.suffix}: {word.suffixMeaning}</p>}

          <div className={styles.media}>
            <div className={styles.picto}>
              <span className={styles.label}>Resim</span>
              <Pictogram src={word.pictogramUrl} alt={word.root} size={112} />
            </div>
            <div className={styles.video}>
              <span className={styles.label}>TİD video</span>
              <div className={styles.videoBody}>
                {word.signVideoUrl ? (
                  <SignVideo src={word.signVideoUrl} label={word.root} />
                ) : (
                  <>
                    <Hand size={32} aria-hidden="true" />
                    <span>Bu kelimenin videosu henüz eklenmedi</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <Button size="large" block onClick={onClose}>Anladım</Button>
        </div>
      )}
    </dialog>
  );
}
