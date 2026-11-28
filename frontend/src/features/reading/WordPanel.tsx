import { BookA, Hand, X } from "lucide-react";
import type { Word } from "../../api";
import { ButtonLink } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { SignVideo } from "../../design/components/SignVideo";
import styles from "./WordPanel.module.css";

interface Props {
  word: Word;
  studentId: string;
  onClose?: () => void;
  headingId?: string;
}

/** Kelime analizi: kök + ek, resim, TİD videosu ve pratiğe geçiş. Okumada ve sözlükte aynı. */
export function WordPanel({ word, studentId, onClose, headingId = "word-title" }: Props) {
  const surface = word.surface.replace(/[.,!?]/g, "");
  const suffix = word.suffix?.replace("-", "");

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <Pictogram src={word.pictogramUrl} alt="" size={48} />
        <div className={styles.titleBlock}>
          <h2 id={headingId}>{surface}</h2>
          {word.isNew && <Pill tone="amber">Yeni kelime</Pill>}
        </div>
        {onClose && (
          <button type="button" className={styles.close} onClick={onClose} aria-label="Kapat">
            <X size={22} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={styles.morph}>
        <span className={`${styles.part} ${styles.root}`}><small>Kök</small>{word.root}</span>
        {suffix && (
          <>
            <span className={styles.plus} aria-hidden="true">+</span>
            <span className={`${styles.part} ${styles.suffix}`}><small>Ek</small>{suffix}</span>
          </>
        )}
      </div>
      {word.suffix && <p className={styles.meaning}>{word.suffix}: {word.suffixMeaning}</p>}

      <div className={styles.media}>
        <div className={styles.picto}>
          <span className={styles.label}>Resim</span>
          <Pictogram src={word.pictogramUrl} alt={word.root} size={112} />
        </div>
        <SignVideo src={word.signVideoUrl} word={word.root} />
      </div>

      <div className={styles.actions}>
        <ButtonLink to={`/student/${studentId}/words`} variant="secondary">
          <BookA size={20} aria-hidden="true" /> Sözlüğüm
        </ButtonLink>
        <ButtonLink to={`/student/${studentId}/practice/${encodeURIComponent(word.root)}`} variant="tid">
          <Hand size={20} aria-hidden="true" /> Pratik
        </ButtonLink>
      </div>
    </div>
  );
}
