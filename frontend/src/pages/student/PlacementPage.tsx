import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import type { PlacementStep } from "../../api/types";
import { PictoChoiceGrid } from "../../components/PictoChoiceGrid";
import { Button, ErrorBox, ProgressBar, Spinner } from "../../components/ui";

export function PlacementPage() {
  const { id } = useParams();
  const sid = Number(id);
  const [step, setStep] = useState<PlacementStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [flash, setFlash] = useState<boolean | null>(null);
  const [started, setStarted] = useState(false);

  const start = async () => {
    setError(null);
    setStarted(true);
    try {
      setStep(await api.placementStart(sid));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => { setStep(null); setStarted(false); }, [sid]);

  const choose = async (lemma: string) => {
    if (!step?.question || chosen) return;
    setChosen(lemma);
    try {
      const next = await api.placementAnswer(sid, step.question.lemma, lemma);
      setFlash(next.lastCorrect);
      // Short visual flash, then next question.
      window.setTimeout(() => {
        setFlash(null);
        setChosen(null);
        setStep(next);
      }, 700);
    } catch (e) {
      setChosen(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  if (!started) {
    return (
      <div className="flex flex-col items-center gap-6 py-10 text-center">
        <span className="text-8xl">🎯</span>
        <h1 className="text-4xl font-black">Kelime oyunu</h1>
        <p className="max-w-xl text-2xl text-slate-600">Kelimeyi oku. Doğru resme dokun.</p>
        <Button big onClick={start}>▶ Başla</Button>
      </div>
    );
  }

  if (error) return <ErrorBox message={error} onRetry={start} />;
  if (!step) return <Spinner label="Hazırlanıyor…" />;

  if (step.done && step.summary) {
    return (
      <div className="flex animate-pop flex-col items-center gap-6 py-10 text-center">
        <span className="text-8xl">🎉</span>
        <h1 className="text-5xl font-black">Harika!</h1>
        <p className="text-3xl">
          Yaklaşık <b className="text-brand-700">{Math.round(step.summary.estimatedVocabulary)}</b> kelime biliyorsun.
        </p>
        <p className="text-lg text-slate-500">
          {step.summary.correct}/{step.summary.total} doğru · Seviye {step.summary.highestPassedBand}
        </p>
        <Link to={`/student/${sid}`}><Button big>🏠 Ana sayfa</Button></Link>
      </div>
    );
  }

  const q = step.question!;
  const prog = step.progress;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      {prog && (
        <div className="flex items-center gap-3">
          <span className="font-bold text-slate-600">Seviye {prog.currentBand}/{prog.maxBand}</span>
          <ProgressBar value={((prog.currentBand - 1) / prog.maxBand) * 100 + (100 / prog.maxBand) * Math.min(1, (prog.answered % 5) / 5)} color="bg-amber-500" />
          <span className="font-bold text-slate-600">{prog.answered}</span>
        </div>
      )}
      <div
        className={`rounded-3xl bg-white py-10 text-center shadow-sm ring-8 transition ${
          flash === true ? "ring-green-400" : flash === false ? "ring-red-400" : "ring-transparent"
        }`}
      >
        <span className="text-7xl font-black tracking-wide">{q.lemma}</span>
        {flash !== null && <span className={`ml-4 text-6xl font-black ${flash ? "text-green-600" : "text-red-600"}`}>{flash ? "✓" : "✗"}</span>}
      </div>
      <PictoChoiceGrid options={q.options} onChoose={choose} chosen={chosen} disabled={!!chosen} showLabels={false} />
    </div>
  );
}
