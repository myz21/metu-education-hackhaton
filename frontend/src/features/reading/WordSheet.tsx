import { Hand } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Word } from "../../api";
import { Button } from "../../design/components/Button";
import { PaperStrip } from "../../design/components/PaperStrip";
import { Pictogram } from "../../design/components/Pictogram";
import styles from "./WordSheet.module.css";

interface Props {
  word: Word | null;
  onClose: () => void;
}

// Yeni kelime kartı: pictogram, kök + ek ve TİD videosu.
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
          <Pictogram src={word.pictogramUrl} alt={word.root} size={160} />
          <h2 id="word-title" className={styles.word}>{word.surface.replace(/[.,!?]/g, "")}</h2>
          {word.suffix && (
            <>
              <p className={styles.parts} aria-label={`${word.root} artı ${word.suffix}`}>
                <PaperStrip seed={word.root}>{word.root}</PaperStrip>
                <span className={styles.plus} aria-hidden="true">+</span>
                <span className={styles.suffix}>{word.suffix.replace("-", "")}</span>
              </p>
              <p className={styles.meaning}>{word.suffix}: {word.suffixMeaning}</p>
            </>
          )}
          <div className={styles.video}>
            {word.signVideoUrl ? (
              <video src={word.signVideoUrl} autoPlay loop muted playsInline aria-label={`${word.root} işareti`} />
            ) : (
              <>
                <Hand size={40} aria-hidden="true" />
                <span>Bu kelimenin TİD videosu henüz eklenmedi</span>
              </>
            )}
          </div>
          <Button size="large" block onClick={onClose}>Anladım</Button>
        </div>
      )}
    </dialog>
  );
}
