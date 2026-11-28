import { ArrowRight, CircleAlert, CircleCheck, Eye, EyeOff, Lightbulb, RotateCcw, Snail, Sparkles } from "lucide-react";
import { useCallback, useState } from "react";
import { useParams } from "react-router-dom";
import type { PracticeResult } from "../../api";
import { usePracticeSign, useWords } from "../../api/queries";
import { Button, ButtonLink } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { SignVideo } from "../../design/components/SignVideo";
import { StatusMark } from "../../design/components/StatusMark";
import { StepProgress } from "../../design/components/StepProgress";
import { STATUS_LABEL, percent } from "../../design/paper";
import { SignRecorder } from "../../sign/SignRecorder";
import type { SignRecording } from "../../sign/types";
import { analyzeRecording, type RecordingCheck } from "./analyze";
import { practiceDeck } from "./deck";
import styles from "./PracticeWord.module.css";

/** Tek bir kelimenin işaretini kamerayla dene. Analiz kartı en altta. */
export default function PracticeWord() {
  const { studentId = "", root: encoded = "" } = useParams();
  const root = decodeURIComponent(encoded);
  const { data: words } = useWords(studentId);
  const practice = usePracticeSign(studentId);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [check, setCheck] = useState<RecordingCheck | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showVideo, setShowVideo] = useState(true);
  const [slow, setSlow] = useState(false);

  const deck = practiceDeck(words ?? []);
  const index = deck.findIndex((w) => w.root === root);
  const word = words?.find((w) => w.root === root);
  const next = index >= 0 && index + 1 < deck.length ? deck[index + 1] : undefined;
  const video = word?.signVideoUrl;

  const onRecorded = useCallback(
    (frames: SignRecording) => {
      setCheck(analyzeRecording(frames));
      return practice.mutateAsync({ root, frames }).then(setResult);
    },
    [practice, root],
  );

  function retry() {
    setResult(null);
    setCheck(null);
    setAttempt((a) => a + 1);
  }

  function watchSlow() {
    setShowVideo(true);
    setSlow(true);
  }

  return (
    <>
      <StepProgress current={Math.max(index + 1, 1)} total={Math.max(deck.length, 1)} label="TİD pratik" tone="teal" />

      <section className={`card ${styles.target}`} aria-labelledby="target-word">
        <div className={styles.targetTop}>
          <Pill tone="teal">Kelime {Math.max(index + 1, 1)}</Pill>
          {word && <Pill tone="neutral"><StatusMark status={word.status} /> {STATUS_LABEL[word.status]}</Pill>}
        </div>
        <h1 id="target-word" className={styles.word}>{root}</h1>
        <p className={styles.instruction}>Bu kelimenin işaretini kameraya yap.</p>

        <div className={styles.hints}>
          <span className={styles.hintLabel}><Lightbulb size={16} aria-hidden="true" /> İpuçları</span>
          <Pill tone="amber">kök: {root}</Pill>
          {video && <Pill tone="teal">videosu var</Pill>}
        </div>

        <div className={styles.expected}>
          <Pictogram src={word?.pictogramUrl} alt="" size={56} />
          <div className={styles.expectedText}>
            <span>Beklenen TİD cevabı</span>
            <strong>{root.toLocaleUpperCase("tr")}</strong>
          </div>
          <Button variant="secondary" onClick={() => setShowVideo(!showVideo)} aria-expanded={showVideo}>
            {showVideo ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            {showVideo ? "Gizle" : "Göster"}
          </Button>
        </div>

        {showVideo && <SignVideo key={`${root}-${slow}`} src={video} word={root} slow={slow} compact />}
      </section>

      <section className={styles.camera} aria-label="Kamera">
        <SignRecorder key={attempt} onRecorded={onRecorded} startLabel="Kamerayı aç" showLive />
      </section>

      <div className={styles.tools}>
        <button type="button" className={`tile ${styles.tool}`} onClick={watchSlow}>
          <Snail size={22} aria-hidden="true" />
          <span><strong>Öğretmen videosu</strong> Yavaş izle</span>
        </button>
        <button type="button" className={`tile ${styles.tool}`} onClick={retry} disabled={!result && !check}>
          <RotateCcw size={22} aria-hidden="true" />
          <span><strong>Yeniden dene</strong> Sıfırla</span>
        </button>
      </div>

      <section className={`card ${styles.analysis}`} aria-labelledby="analysis-heading" aria-live="polite">
        <div className={styles.analysisHead}>
          <span className={styles.analysisIcon} aria-hidden="true"><Sparkles size={20} /></span>
          <h2 id="analysis-heading">Yapay zekâ TİD analizi</h2>
          {result ? (
            result.correct ? <Pill tone="green"><CircleCheck size={14} aria-hidden="true" /> Doğrulandı</Pill>
              : <Pill tone="coral">Tekrar dene</Pill>
          ) : (
            <Pill tone="neutral">{practice.isPending ? "Tanınıyor" : "Bekliyor"}</Pill>
          )}
        </div>

        {!result && !practice.isPending && (
          <p className={styles.waiting}>İşaretini yapınca analiz burada görünecek.</p>
        )}

        {result && (
          <>
            <div className={styles.verdict}>
              <p className={result.correct ? styles.good : styles.retry}>
                {result.correct ? "Harika!" : "Bir daha dene."}
              </p>
              <p>
                {result.correct
                  ? <>"{root}" işaretini tanıdım.</>
                  : <>İşaretin "{result.recognized}" kelimesine benzedi.</>}
              </p>
              <div className={styles.match}>
                <span>Eşleşme</span>
                <span className={styles.matchBar} aria-hidden="true">
                  <span style={{ width: `${Math.round(result.confidence * 100)}%` }} data-good={result.correct} />
                </span>
                <strong>{percent(result.confidence)}</strong>
              </div>
            </div>
          </>
        )}

        {check && (
          <ul className={styles.tips}>
            {check.tips.map((t) => (
              <li key={t.text} data-tone={t.tone}>
                {t.tone === "good" ? <CircleCheck size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}
                {t.text}
              </li>
            ))}
          </ul>
        )}

        {result && (
          next ? (
            <ButtonLink to={`/student/${studentId}/practice/${encodeURIComponent(next.root)}`} size="large" block>
              Sonraki kelime: {next.root} <ArrowRight size={22} aria-hidden="true" />
            </ButtonLink>
          ) : (
            <ButtonLink to={`/student/${studentId}/practice`} size="large" block>
              Pratik listesine dön <ArrowRight size={22} aria-hidden="true" />
            </ButtonLink>
          )
        )}
      </section>
    </>
  );
}
