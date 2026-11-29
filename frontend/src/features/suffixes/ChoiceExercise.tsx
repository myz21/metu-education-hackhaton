import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ExerciseOption, Suffix } from "../../api";
import { useAnswerSuffixExercise, useSuffixExercise, useSuffixes } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { suffixStyle, vowelPieces } from "../../design/suffix";
import styles from "./Exercise.module.css";
import { formHint, slotMessage } from "./feedback";
import { MotionVisual } from "./MotionVisual";
import { SuffixTag } from "./SuffixTag";

// Seçenekler hep aynı sırada: görseller (kutuya / içinde / dışına, dün / şimdi / yarın) öğrenilsin
const ORDER = ["DAT", "LOC", "ABL", "PAST", "PROG", "FUT"];

/** Anlamını seç (işlev) ve Uyumla (biçim). Rota: /student/:studentId/suffixes/:code/:type */
export default function ChoiceExercise() {
  const { studentId = "", code = "", type = "meaning" } = useParams();
  const kind = type === "harmony" ? "harmony" : "meaning";
  const [round, setRound] = useState(0);
  const { data: ex, isPending, isError } = useSuffixExercise(studentId, kind, code, round);
  const { data: inventory } = useSuffixes();
  const answer = useAnswerSuffixExercise(studentId);
  const [chosen, setChosen] = useState<ExerciseOption | null>(null);

  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));
  const target = byCode.get(code);
  const result = answer.data?.results[0];

  function choose(o: ExerciseOption) {
    if (!ex || answer.data || answer.isPending) return;
    setChosen(o);
    answer.mutate({ exerciseId: ex.id, answer: { optionId: o.id } });
  }

  function next() {
    setChosen(null);
    answer.reset();
    setRound((r) => r + 1);
  }

  const back = (
    <Link to={`/student/${studentId}/suffixes`} className={styles.back}>
      <ArrowLeft size={18} aria-hidden="true" /> Eklerim
    </Link>
  );
  if (isPending) return <>{back}<Loading /></>;
  if (isError || !ex) return <>{back}<ErrorNote>Alıştırma açılamadı.</ErrorNote></>;

  const options = kind === "meaning"
    ? [...(ex.options ?? [])].sort((a, b) => ORDER.indexOf(a.code) - ORDER.indexOf(b.code))
    : ex.options ?? [];
  const correctOption = result && (result.errorType === "correct" ? chosen : options.find((o) => o.surface === result.expectedWord));

  return (
    <div className={styles.page} style={suffixStyle(target)}>
      {back}
      <section className={`card ${styles.prompt}`}>
        <div className={styles.promptHead}>
          {target && <SuffixTag suffix={target} text={target.childLabel} size="md" />}
          <span className={styles.kind}>{kind === "meaning" ? "Anlamını seç" : "Uyumla"}</span>
        </div>
        {ex.pictogramUrl && <Pictogram src={ex.pictogramUrl} alt={ex.root ?? ""} size={96} />}

        {kind === "meaning" ? (
          <p className={styles.sentence}>
            {ex.before}{" "}
            <span className={styles.word}>
              {ex.root}
              {correctOption ? <mark className={styles.glow}>{correctOption.suffix}</mark> : <span className={styles.blank} aria-label="boşluk">___</span>}
            </span>{" "}
            {ex.after}
          </p>
        ) : (
          <p className={styles.sentence}>
            <Vowels text={ex.root ?? ""} /> <span className={styles.plus}>+</span> {target?.childLabel}
          </p>
        )}
        {kind === "harmony" && (
          <p className={styles.legend}>
            <span className={styles.kalin}>a ı o u</span> kalın · <span className={styles.ince}>e i ö ü</span> ince
          </p>
        )}
      </section>

      <div className={kind === "meaning" ? styles.options : styles.optionsTwo}>
        {options.map((o) => {
          const state = !result ? "" : o.id === chosen?.id ? (result.errorType === "correct" ? styles.right : styles.wrong)
            : o.surface === result.expectedWord ? styles.right : "";
          const sfx = byCode.get(o.code);
          return (
            <button key={o.id} type="button" className={`tile ${styles.option} ${state}`} style={suffixStyle(sfx)}
              disabled={!!answer.data || answer.isPending} onClick={() => choose(o)}>
              {state === styles.right && <span className={styles.badgeOk} aria-hidden="true"><Check size={20} /></span>}
              {state === styles.wrong && <span className={styles.badgeNo} aria-hidden="true"><X size={20} /></span>}
              {kind === "meaning" ? (
                <>
                  <MotionVisual code={o.code} />
                  <span className={styles.optSuffix}>-{o.suffix}</span>
                  <span className={styles.optLabel}>{sfx?.childLabel}</span>
                </>
              ) : (
                <span className={styles.optWord}><Vowels text={o.surface} /></span>
              )}
            </button>
          );
        })}
      </div>

      {answer.isError && <ErrorNote>Cevap gönderilemedi.</ErrorNote>}
      {result && (
        <div className={`${styles.feedback} ${result.errorType === "correct" ? styles.fbOk : styles.fbNo}`} role="status">
          {result.errorType === "correct" ? <Check size={24} aria-hidden="true" /> : <X size={24} aria-hidden="true" />}
          <p>{feedbackText(kind, result.errorType, chosen, ex.root ?? "", result.expectedWord, byCode, target)}</p>
        </div>
      )}
      {result && (
        <Button size="large" block onClick={next}>
          Sonraki <ArrowRight size={20} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

function feedbackText(kind: string, error: string, chosen: ExerciseOption | null, root: string, correct: string,
  byCode: Map<string, Suffix>, target?: Suffix) {
  if (error === "correct") return kind === "meaning" ? `Doğru! -${chosen?.suffix}: ${target?.childLabel}.` : "Doğru! Uyum tamam.";
  if (kind === "harmony") return `${formHint(root, correct, chosen?.surface ?? "")} Doğrusu: ${correct}.`;
  return slotMessage("wrongFunction", { given: chosen ? byCode.get(chosen.code) : undefined, givenSuffix: chosen?.suffix, expected: target });
}

/** Ünlüleri kalın/ince olarak renklendirir (renk + alt çizgi biçimi). */
function Vowels({ text }: { text: string }) {
  return (
    <>
      {vowelPieces(text).map((p, i) =>
        p.vowel ? <span key={i} className={p.vowel === "kalin" ? styles.kalin : styles.ince}>{p.text}</span> : <span key={i}>{p.text}</span>)}
    </>
  );
}
