import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import type { Frame, VerifyResult } from "../../api/types";
import { useAsync } from "../../api/useAsync";
import { PictoChoiceGrid } from "../../components/PictoChoiceGrid";
import { SignVideo } from "../../components/SignVideo";
import { WebcamSignCapture } from "../../components/WebcamSignCapture";
import { Button, ErrorBox, Feedback, ProgressBar, Spinner } from "../../components/ui";

type ItemResult = "ok" | "fail" | "skip";

export function WordCheckPage() {
  const { id, adaptedId } = useParams();
  const sid = Number(id);
  const aid = Number(adaptedId);
  const { data, error, loading, reload } = useAsync(() => api.wordcheck(aid, sid), [aid, sid]);

  const [index, setIndex] = useState(0);
  const [cameraFailed, setCameraFailed] = useState<string | null>(null);
  const [results, setResults] = useState<ItemResult[]>([]);
  // sign state
  const [verifying, setVerifying] = useState(false);
  const [verify, setVerify] = useState<VerifyResult | null>(null);
  const [fails, setFails] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  // pictogram fallback state
  const [chosen, setChosen] = useState<string | null>(null);
  const [choiceCorrect, setChoiceCorrect] = useState<boolean | null>(null);

  const items = data?.items ?? [];
  const item = items[index];
  const useSign = !!item && item.hasSignTemplate && !cameraFailed;

  const onCameraError = useCallback((msg: string) => setCameraFailed(msg), []);

  const onFrames = useCallback(
    async (frames: Frame[]) => {
      if (!item) return;
      if (frames.length < 5) {
        setVerifyError("Hareket algılanamadı. Kameraya biraz daha yakın dur ve tekrar dene.");
        return;
      }
      setVerifying(true);
      setVerifyError(null);
      try {
        const r = await api.verifySign(item.lemma, frames, sid);
        setVerify(r);
        if (!r.accepted) setFails((f) => f + 1);
      } catch (e) {
        setVerifyError(e instanceof Error ? e.message : String(e));
      } finally {
        setVerifying(false);
      }
    },
    [item, sid],
  );

  const choose = async (lemma: string) => {
    if (!item || chosen) return;
    setChosen(lemma);
    try {
      const r = await api.wordcheckAnswer(aid, sid, item.lemma, lemma);
      setChoiceCorrect(r.correct);
    } catch (e) {
      setChosen(null);
      setVerifyError(e instanceof Error ? e.message : String(e));
    }
  };

  const next = (r: ItemResult) => {
    setResults((rs) => [...rs, r]);
    setIndex((i) => i + 1);
    setVerify(null);
    setFails(0);
    setShowVideo(false);
    setVerifyError(null);
    setChosen(null);
    setChoiceCorrect(null);
  };

  if (loading) return <Spinner label="Hazırlanıyor…" />;
  if (error || !data) return <ErrorBox message={error ?? "Bulunamadı"} onRetry={reload} />;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-6 py-10 text-center">
        <span className="text-8xl">🌟</span>
        <h1 className="text-4xl font-black">Bu metinde kontrol edilecek yeni kelime yok.</h1>
        <Link to={`/student/${sid}`}><Button big>🏠 Ana sayfa</Button></Link>
      </div>
    );
  }

  if (index >= items.length) {
    const ok = results.filter((r) => r === "ok").length;
    return (
      <div className="flex animate-pop flex-col items-center gap-6 py-10 text-center">
        <span className="text-8xl">{ok === items.length ? "🏆" : "⭐"}</span>
        <h1 className="text-5xl font-black">{ok} / {items.length} kelime</h1>
        <div className="flex flex-wrap justify-center gap-3">
          {items.map((it, i) => (
            <span
              key={it.lemma}
              className={`rounded-xl px-4 py-2 text-2xl font-bold ${results[i] === "ok" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}
            >
              {results[i] === "ok" ? "✓" : "○"} {it.lemma}
            </span>
          ))}
        </div>
        <Link to={`/student/${sid}`}><Button big>🏠 Ana sayfa</Button></Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <span className="text-lg font-bold text-slate-600">Kelime {index + 1}/{items.length}</span>
        <ProgressBar value={(index / items.length) * 100} color="bg-amber-500" />
      </div>

      {cameraFailed && item.hasSignTemplate && (
        <div className="rounded-xl bg-amber-100 p-3 text-center font-semibold text-amber-900">
          📷 {cameraFailed} — resim seçme moduna geçildi.
        </div>
      )}

      {/* Only the written word — no picture. */}
      <div className="rounded-3xl bg-white py-8 text-center shadow-sm">
        <span className="text-7xl font-black tracking-wide">{item.surface || item.lemma}</span>
      </div>

      {useSign ? (
        <>
          <p className="text-center text-2xl font-bold text-slate-700">Bu kelimenin işaretini yap ✋</p>
          <WebcamSignCapture key={item.lemma} onFrames={onFrames} onCameraError={onCameraError} busy={verifying} />
          {verifyError && <ErrorBox message={verifyError} />}
          {verify && (
            <div className="flex flex-col items-center gap-3">
              <Feedback correct={verify.accepted} />
              <div className="w-full max-w-md">
                <div className="mb-1 flex justify-between text-sm font-bold text-slate-600"><span>Puan</span><span>{Math.round(verify.score)}</span></div>
                <ProgressBar value={verify.score} color={verify.accepted ? "bg-green-500" : "bg-red-400"} />
              </div>
            </div>
          )}
          {fails >= 2 && !verify?.accepted && (
            <div className="flex flex-col items-center gap-3">
              {!showVideo ? (
                <Button variant="secondary" big onClick={() => setShowVideo(true)}>🎬 İşaret videosunu izle</Button>
              ) : (
                <div className="w-full max-w-md"><SignVideo url={item.signVideoUrl} /></div>
              )}
            </div>
          )}
          <div className="flex justify-center gap-3">
            {verify?.accepted ? (
              <Button big variant="success" onClick={() => next("ok")}>Sonraki ➜</Button>
            ) : (
              fails >= 1 && <Button variant="ghost" onClick={() => next("fail")}>Geç ➜</Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-center text-2xl font-bold text-slate-700">Doğru resme dokun 👆</p>
          <PictoChoiceGrid
            options={item.options}
            onChoose={choose}
            chosen={chosen}
            correctLemma={choiceCorrect === null ? null : choiceCorrect ? chosen : item.lemma}
            disabled={!!chosen}
            showLabels={false}
          />
          {verifyError && <ErrorBox message={verifyError} />}
          {choiceCorrect !== null && (
            <div className="flex flex-col items-center gap-3">
              <Feedback correct={choiceCorrect} text={choiceCorrect ? "Doğru!" : "Doğru resim yeşil"} />
              <Button big onClick={() => next(choiceCorrect ? "ok" : "fail")}>Sonraki ➜</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
