import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAsync } from "../../api/useAsync";
import { PictoChoiceGrid } from "../../components/PictoChoiceGrid";
import { Button, ErrorBox, Feedback, ProgressBar, Spinner } from "../../components/ui";

export function QuestionsPage() {
  const { id, adaptedId } = useParams();
  const sid = Number(id);
  const aid = Number(adaptedId);
  const { data, error, loading, reload } = useAsync(() => api.adapted(aid), [aid]);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [correctLemma, setCorrectLemma] = useState<string | null>(null);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [answerError, setAnswerError] = useState<string | null>(null);

  if (loading) return <Spinner label="Sorular yükleniyor…" />;
  if (error || !data) return <ErrorBox message={error ?? "Bulunamadı"} onRetry={reload} />;

  const total = data.questions.length;
  const finished = index >= total;

  const choose = async (lemma: string) => {
    if (chosen) return;
    setChosen(lemma);
    setAnswerError(null);
    try {
      const r = await api.answers(aid, sid, [{ questionIndex: index, chosenLemma: lemma }]);
      const res = r.results[0];
      setCorrectLemma(res.correctLemma);
      setLastCorrect(res.correct);
      if (res.correct) setScore((s) => s + 1);
    } catch (e) {
      setChosen(null);
      setAnswerError(e instanceof Error ? e.message : String(e));
    }
  };

  const next = () => {
    setIndex((i) => i + 1);
    setChosen(null);
    setCorrectLemma(null);
    setLastCorrect(null);
  };

  if (finished) {
    return (
      <div className="flex animate-pop flex-col items-center gap-6 py-10 text-center">
        <span className="text-8xl">{score === total ? "🏆" : score > 0 ? "⭐" : "💪"}</span>
        <h1 className="text-5xl font-black">{score} / {total} doğru</h1>
        <div className="flex gap-2 text-6xl">
          {Array.from({ length: total }).map((_, i) => <span key={i}>{i < score ? "⭐" : "☆"}</span>)}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to={`/student/${sid}/read/${aid}`}><Button big variant="secondary">📖 Metne dön</Button></Link>
          <Link to={`/student/${sid}/wordcheck/${aid}`}><Button big variant="success">✋ Kelime kontrolü ➜</Button></Link>
        </div>
      </div>
    );
  }

  const q = data.questions[index];
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex items-center gap-3">
        <span className="text-lg font-bold text-slate-600">Soru {index + 1}/{total}</span>
        <ProgressBar value={(index / total) * 100} color="bg-green-500" />
      </div>
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <h1 className="text-4xl font-extrabold leading-snug">{q.question}</h1>
      </div>
      <PictoChoiceGrid options={q.options} onChoose={choose} chosen={chosen} correctLemma={correctLemma} disabled={!!chosen} />
      {answerError && <ErrorBox message={answerError} />}
      {lastCorrect !== null && (
        <div className="flex flex-col items-center gap-4">
          <Feedback correct={lastCorrect} text={lastCorrect ? "Doğru!" : "Doğru cevap yeşil"} />
          <Button big onClick={next}>{index + 1 < total ? "Sonraki ➜" : "Bitir ➜"}</Button>
        </div>
      )}
    </div>
  );
}
