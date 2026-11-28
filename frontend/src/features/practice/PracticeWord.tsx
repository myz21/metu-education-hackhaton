import { ArrowLeft, CircleCheck, Hand, RotateCcw } from "lucide-react";
import { useCallback, useState } from "react";
import { useParams } from "react-router-dom";
import type { PracticeResult } from "../../api";
import { usePracticeSign, useWords } from "../../api/queries";
import { Button, ButtonLink } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { SignRecorder } from "../../sign/SignRecorder";
import { SignVideo } from "../../sign/SignVideo";
import type { SignRecording } from "../../sign/types";
import styles from "./Practice.module.css";

/** Tek bir kelimenin işaretini kamerayla dene. */
export default function PracticeWord() {
  const { studentId = "", root: encoded = "" } = useParams();
  const root = decodeURIComponent(encoded);
  const { data: words } = useWords(studentId);
  const practice = usePracticeSign(studentId);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const word = words?.find((w) => w.root === root);

  const onRecorded = useCallback(
    (frames: SignRecording) => practice.mutateAsync({ root, frames }).then(setResult),
    [practice, root],
  );

  function retry() {
    setResult(null);
    setAttempt((a) => a + 1);
  }

  return (
    <>
      <section className={`card ${styles.target}`}>
        <div className={styles.targetHead}>
          <Pictogram src={word?.pictogramUrl} alt={root} size={96} />
          <div>
            <h1>{root}</h1>
            <p className={styles.instruction}>Bu kelimenin işaretini kameraya yap.</p>
          </div>
        </div>
        {word?.signVideoUrl ? (
          <div style={{ maxWidth: 480, marginInline: "auto" }}>
            <SignVideo src={word.signVideoUrl} label={root} />
          </div>
        ) : (
          <p className={styles.video}>
            <Hand size={24} aria-hidden="true" /> Bu kelimenin videosu yok. Bildiğin gibi dene.
          </p>
        )}
      </section>

      {!result && <SignRecorder key={attempt} onRecorded={onRecorded} startLabel="Kamerayı aç" />}

      {result && (
        <>
          <div className={`card ${styles.feedback} ${result.correct ? styles.good : styles.retry}`} role="status">
            {result.correct ? <CircleCheck size={32} aria-hidden="true" /> : <RotateCcw size={32} aria-hidden="true" />}
            <div>
              <strong>{result.correct ? "Harika!" : "Bir daha dene"}</strong>
              <p>
                {result.correct
                  ? `"${root}" işaretini tanıdım.`
                  : "İşaretin başka bir kelimeye benzedi. Ellerin kadrajda olsun."}
              </p>
            </div>
          </div>
          <div className={styles.after}>
            <Button variant="secondary" size="large" onClick={retry}>
              <RotateCcw size={20} aria-hidden="true" /> Tekrar
            </Button>
            <ButtonLink to={`/student/${studentId}/practice`} size="large">
              <ArrowLeft size={20} aria-hidden="true" /> Başka kelime
            </ButtonLink>
          </div>
        </>
      )}
    </>
  );
}
