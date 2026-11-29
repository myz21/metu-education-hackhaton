import { useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import type { Word } from "../../api";
import { WordPanel } from "./WordPanel";
import styles from "./WordSheet.module.css";

interface Props {
  word: Word | null;
  onClose: () => void;
}

// Kelime kartı penceresi (sözlükte). İçerik okumadaki kelime analiziyle aynı: WordPanel.
export function WordSheet({ word, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const { studentId = "" } = useParams();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (word && !dialog.open) dialog.showModal();
    if (!word && dialog.open) dialog.close();
  }, [word]);

  // İçteki köprü kartının kapanma olayı React'te buraya da ulaşır. Sadece bu pencere kapanınca kapat.
  return (
    <dialog ref={ref} className={styles.sheet} onClose={(e) => e.target === ref.current && onClose()} aria-labelledby="word-title"
      onClick={(e) => e.target === ref.current && onClose()}>
      {word && (
        <div className={styles.body}>
          <WordPanel word={word} studentId={studentId} onClose={onClose} />
        </div>
      )}
    </dialog>
  );
}
