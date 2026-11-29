import { ArrowRight, Check, CircleCheck, CircleX, Hand, RotateCcw, X } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { AnswerResult } from "../../api";
import { useAssignment, useSubmitAnswer } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import styles from "./QuestionScreen.module.css";
import { SignAnswer } from "./SignAnswer";

export default function QuestionScreen() {
  const { studentId, assignmentId = "" } = useParams();
  const { data: assignment, isPending, isError } = useAssignment(assignmentId);
  const submit = useSubmitAnswer(assignmentId);
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<(AnswerResult | undefined)[]>([]);
  const [attempts, setAttempts] = useState<number[]>([]);
  // Puan ve anlama oranı ilk denemeye göre (backend ile aynı kural)
  const [firstCorrect, setFirstCorrect] = useState<boolean[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>([]);
  const result = results[index];

  const onAnswered = useCallback(
    (r: AnswerResult) => {
      const at = <T,>(arr: T[], v: T) => { const next = [...arr]; next[index] = v; return next; };
      setResults((prev) => at(prev, r));
      setAttempts((prev) => at(prev, (prev[index] ?? 0) + 1));
      setFirstCorrect((prev) => (prev[index] === undefined ? at(prev, r.correct) : prev));
      if (r.correct) setRevealed((prev) => at(prev, true));
    },
    [index],
  );

  // İlk yanlışta doğru cevap gösterilmez: çocuk bir daha dener. İkinci yanlışta açılır.
  const isRevealed = !!result && (result.correct || revealed[index] || (attempts[index] ?? 0) >= 2);

  function retry() {
    setResults((prev) => { const next = [...prev]; next[index] = undefined; return next; });
  }

  function reveal() {
    setRevealed((prev) => { const next = [...prev]; next[index] = true; return next; });
  }

  if (isPending) return <Loading />;
  if (isError || !assignment) return <ErrorNote>Sorular açılamadı.</ErrorNote>;

  const questions = assignment.text.questions;
  const question = questions[index];
  const isLast = index === questions.length - 1;

  function optionState(sign: string) {
    if (!result) return undefined;
    if (!isRevealed) return sign === result.selected ? "wrong" : "dim";
    if (sign === question.answer) return "correct";
    if (sign === result.selected) return "wrong";
    return "dim";
  }

  function next() {
    if (!isLast) {
      setIndex(index + 1);
      return;
    }
    const correct = firstCorrect.filter(Boolean).length;
    navigate(`/student/${studentId}/result/${assignmentId}`, {
      state: { correct, total: questions.length, newWords: assignment!.text.words.filter((w) => w.isNew) },
    });
  }

  return (
    <>
      <section className={`card ${styles.questionCard}`}>
        <div className={styles.steps}>
          <Pill tone="blue">Soru {index + 1} / {questions.length}</Pill>
          <span className={styles.bits} aria-hidden="true">
            {questions.map((q, i) => (
              <span key={q.id} className={styles.bit} data-state={i < index ? "done" : i === index ? "current" : "todo"} />
            ))}
          </span>
        </div>
        <h1 className={styles.question}>{question.text}</h1>
      </section>

      {!result && (
        <>
          <SignAnswer key={question.id} assignmentId={assignmentId} questionId={question.id} onAnswered={onAnswered} />
          <p className={styles.or}>ya da resme dokun</p>
        </>
      )}

      <div className={styles.options} role="group" aria-label="Seçenekler">
        {question.options.map((o) => {
          const state = optionState(o.sign);
          return (
            <button key={o.sign} type="button" className={`tile ${styles.option}`} data-state={state}
              disabled={!!result || submit.isPending}
              onClick={() => submit.mutate({ questionId: question.id, selected: o.sign }, { onSuccess: onAnswered })}>
              {(state === "correct" || state === "wrong") && (
                <span className={styles.badge} aria-hidden="true">
                  {state === "correct" ? <Check size={22} /> : <X size={22} />}
                </span>
              )}
              <Pictogram src={o.pictogramUrl} alt="" label={o.label} size={96} />
              {o.label}
            </button>
          );
        })}
      </div>

      {result?.confidence !== undefined && (
        <p className={`card ${styles.recognized}`} role="status">
          <Hand size={22} aria-hidden="true" />
          <span>
            Kamera <strong>{question.options.find((o) => o.sign === result.selected)?.label ?? result.selected}</strong> işaretini gördü
          </span>
        </p>
      )}

      {result && !isRevealed && (
        <>
          <p className={styles.feedback} data-correct="false" role="status">
            <CircleX size={32} aria-hidden="true" /> Olmadı, bir daha dene
          </p>
          <div className={`${styles.next} ${styles.twoButtons}`}>
            <Button size="large" variant="quiet" block onClick={reveal}>Cevabı göster</Button>
            <Button size="large" block onClick={retry}><RotateCcw size={22} aria-hidden="true" /> Tekrar dene</Button>
          </div>
        </>
      )}

      {result && isRevealed && (
        <>
          <p className={styles.feedback} data-correct={result.correct} role="status">
            {result.correct ? <CircleCheck size={32} aria-hidden="true" /> : <CircleX size={32} aria-hidden="true" />}
            {result.correct ? "Doğru!" : `Doğrusu: ${question.options.find((o) => o.sign === question.answer)?.label}`}
          </p>
          <div className={styles.next}>
            <Button size="large" block onClick={next}>
              {isLast ? "Bitir" : "Sonraki soru"} <ArrowRight size={24} aria-hidden="true" />
            </Button>
          </div>
        </>
      )}
    </>
  );
}
