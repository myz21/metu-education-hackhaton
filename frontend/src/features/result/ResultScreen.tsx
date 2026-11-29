import { House } from "lucide-react";
import type { CSSProperties } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import type { Word } from "../../api";
import { ButtonLink } from "../../design/components/Button";
import { Pill } from "../../design/components/Pill";
import { WordChip } from "../../design/components/WordChip";
import { Pictogram } from "../../design/components/Pictogram";
import styles from "./ResultScreen.module.css";

interface ResultState {
  correct: number;
  total: number;
  newWords: Word[];
}

export default function ResultScreen() {
  const { studentId } = useParams();
  const state = useLocation().state as ResultState | null;
  if (!state) return <Navigate to={`/student/${studentId}`} replace />;

  const { correct, total, newWords } = state;
  const unique = [...new Map(newWords.map((w) => [w.root, w])).values()];

  return (
    <>
      <section className={`card ${styles.scoreCard}`}>
        <span className={`${styles.score} ${correct === total ? "" : styles.partial}`}>{correct}/{total}</span>
        <h1 className={styles.title}>{correct === total ? "Hepsini bildin!" : "İyi çalıştın!"}</h1>
        <p className={styles.sub}>{total} sorudan {correct} tanesini ilk denemede bildin</p>
        {correct > 0 && <Pill tone="blue">Doğru cevaplardan +{correct * 10} puan</Pill>}
      </section>

      {unique.length > 0 && (
        <section className={`card ${styles.words}`} aria-labelledby="words-heading">
          <h2 id="words-heading">Bu kelimeleri öğreniyorsun</h2>
          <ul className={styles.list}>
            {unique.map((w, i) => (
              <li key={w.root}>
                <Pictogram src={w.pictogramUrl} alt="" label={w.root} size={56} />
                <span className={styles.settle} style={{ "--i": i } as CSSProperties}>
                  <WordChip tone="learning">{w.root}</WordChip>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ButtonLink to={`/student/${studentId}`} size="large" block>
        <House size={24} aria-hidden="true" /> Ödevlerime dön
      </ButtonLink>
    </>
  );
}
