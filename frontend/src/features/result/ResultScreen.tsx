import { House } from "lucide-react";
import type { CSSProperties } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import type { Word } from "../../api";
import { ButtonLink } from "../../design/components/Button";
import { PaperStrip } from "../../design/components/PaperStrip";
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
      <p className={styles.score}>
        <strong>{correct} / {total}</strong>
        <span>doğru</span>
      </p>
      <h1 className={styles.title}>{correct === total ? "Hepsini bildin!" : "İyi çalıştın!"}</h1>

      {unique.length > 0 && (
        <section className={`paper-sheet ${styles.words}`} aria-labelledby="words-heading">
          <h2 id="words-heading">Bu kelimeleri öğreniyorsun</h2>
          <ul className={styles.list}>
            {unique.map((w, i) => (
              <li key={w.root}>
                <Pictogram src={w.pictogramUrl} alt="" size={56} />
                <span className={styles.settle} style={{ "--i": i } as CSSProperties}>
                  <PaperStrip tone="learning" seed={w.root}>{w.root}</PaperStrip>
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
