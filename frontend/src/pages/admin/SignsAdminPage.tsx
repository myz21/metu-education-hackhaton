import { useCallback, useMemo, useRef, useState } from "react";
import { api } from "../../api/client";
import type { Frame, VerifyResult } from "../../api/types";
import { useAsync } from "../../api/useAsync";
import { SignVideo } from "../../components/SignVideo";
import { WebcamSignCapture } from "../../components/WebcamSignCapture";
import { Button, Card, ErrorBox, ProgressBar, Spinner } from "../../components/ui";
import { processVideoFile } from "../../signs/mediapipe";

const fmt = (v: number | null | undefined) => (v == null ? "—" : v.toFixed(3));

function VerifyPanel({ r }: { r: VerifyResult }) {
  return (
    <div className={`rounded-xl p-4 ring-4 ${r.accepted ? "bg-green-50 ring-green-400" : "bg-red-50 ring-red-400"}`}>
      <div className="text-2xl font-black">{r.accepted ? "✓ Kabul" : "✗ Ret"} · Puan {Math.round(r.score)}</div>
      <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <span>dHedef</span><b>{fmt(r.dTarget)}</b>
        <span>Eşik (θ)</span><b>{fmt(r.threshold)}</b>
        <span>En yakın diğer kelime</span><b>{r.nearestOtherLemma ?? "—"}</b>
        <span>dDiğer</span><b>{fmt(r.dOther)}</b>
      </div>
    </div>
  );
}

export function SignsAdminPage() {
  const library = useAsync(() => api.signLibrary(), []);
  const templates = useAsync(() => api.templates(), []);
  const calibration = useAsync(() => api.calibration(), []);

  const [lemma, setLemma] = useState("");
  const [customLemma, setCustomLemma] = useState("");
  const [tab, setTab] = useState<"webcam" | "video">("webcam");
  const [pending, setPending] = useState<{ frames: Frame[]; source: "Webcam" | "Video" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<VerifyResult | null>(null);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [thresholdEdits, setThresholdEdits] = useState<Record<string, string>>({});
  const videoRef = useRef<HTMLVideoElement>(null);

  const activeLemma = (customLemma.trim() ? customLemma.trim() : lemma).toLocaleLowerCase("tr-TR");
  const libItem = library.data?.find((l) => l.lemma === activeLemma);

  const reloadAll = useCallback(() => {
    void library.reload();
    void templates.reload();
    void calibration.reload();
  }, [library, templates, calibration]);

  const onFrames = useCallback((frames: Frame[]) => {
    setPending({ frames, source: "Webcam" });
    setTestResult(null);
    setMsg(null);
  }, []);

  const save = async () => {
    if (!pending || !activeLemma) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api.saveTemplate(activeLemma, pending.source, pending.frames);
      setMsg(`✓ "${r.lemma}" için şablon kaydedildi (${r.frameCount} kare).`);
      setPending(null);
      reloadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    if (!pending || !activeLemma) return;
    setBusy(true);
    setErr(null);
    try {
      setTestResult(await api.verifySign(activeLemma, pending.frames));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const onVideoFile = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    setMsg(null);
    setTestResult(null);
    setVideoProgress(0);
    try {
      const frames = await processVideoFile(file, setVideoProgress, videoRef.current ?? undefined);
      if (frames.length < 5) throw new Error("Videoda yeterli vücut/el algılanamadı.");
      setPending({ frames, source: "Video" });
      setMsg(`Video işlendi: ${frames.length} kare. Kaydetmek için "Şablon olarak kaydet".`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setVideoProgress(null);
    }
  };

  const del = async (id: number) => {
    if (!window.confirm("Bu şablon silinsin mi?")) return;
    try {
      await api.deleteTemplate(id);
      reloadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const saveThreshold = async (l: string, clear = false) => {
    try {
      const raw = thresholdEdits[l];
      const val = clear ? null : raw != null && raw !== "" ? Number(raw.replace(",", ".")) : null;
      if (val != null && (!isFinite(val) || val <= 0)) throw new Error("Geçerli bir eşik girin (> 0)");
      await api.setThreshold(l, val);
      setThresholdEdits((t) => {
        const c = { ...t };
        delete c[l];
        return c;
      });
      void calibration.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const lemmaOptions = useMemo(() => {
    const set = new Set<string>();
    library.data?.forEach((l) => set.add(l.lemma));
    templates.data?.forEach((t) => set.add(t.lemma));
    return [...set].sort((a, b) => a.localeCompare(b, "tr"));
  }, [library.data, templates.data]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-black">İşaret şablonları ve kalibrasyon</h1>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Kelime (lemma)
              <select className="rounded-lg border-2 border-slate-200 px-3 py-2 text-base" value={lemma} onChange={(e) => { setLemma(e.target.value); setCustomLemma(""); }}>
                <option value="">Seçin…</option>
                {lemmaOptions.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              veya yeni kelime
              <input className="rounded-lg border-2 border-slate-200 px-3 py-2 text-base" value={customLemma} onChange={(e) => setCustomLemma(e.target.value)} placeholder="ör. kalem" />
            </label>
            <div className="ml-auto flex gap-2">
              <Button variant={tab === "webcam" ? "primary" : "secondary"} onClick={() => setTab("webcam")}>📷 Kamera</Button>
              <Button variant={tab === "video" ? "primary" : "secondary"} onClick={() => setTab("video")}>🎞 Video yükle</Button>
            </div>
          </div>

          {!activeLemma && <p className="mb-3 rounded-lg bg-amber-50 p-3 font-semibold text-amber-900">Önce bir kelime seçin.</p>}

          {tab === "webcam" ? (
            <WebcamSignCapture onFrames={onFrames} readyLabel="Kaydet (3-2-1)" />
          ) : (
            <div className="flex flex-col gap-3">
              <input type="file" accept="video/*" onChange={(e) => onVideoFile(e.target.files?.[0])} disabled={videoProgress !== null} />
              <video ref={videoRef} className="max-h-72 w-full rounded-xl bg-black" muted playsInline />
              {videoProgress !== null && (
                <div><div className="mb-1 text-sm font-semibold">İşleniyor… %{Math.round(videoProgress * 100)}</div><ProgressBar value={videoProgress * 100} /></div>
              )}
            </div>
          )}

          {pending && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-100 p-3">
              <span className="font-semibold">Hazır kayıt: {pending.frames.length} kare ({pending.source === "Webcam" ? "kamera" : "video"})</span>
              <Button variant="success" onClick={save} disabled={busy || !activeLemma}>💾 Şablon olarak kaydet</Button>
              <Button variant="secondary" onClick={test} disabled={busy || !activeLemma}>🧪 Test et</Button>
              <Button variant="ghost" onClick={() => setPending(null)}>Sil</Button>
              {busy && <Spinner />}
            </div>
          )}
          {msg && <p className="mt-3 font-semibold text-green-700">{msg}</p>}
          {err && <div className="mt-3"><ErrorBox message={err} /></div>}
          {testResult && <div className="mt-3"><VerifyPanel r={testResult} /></div>}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-2 text-lg font-extrabold">Sözlük videosu: {activeLemma || "—"}</h2>
          <SignVideo url={libItem?.videoUrl ?? null} />
          <h2 className="mb-2 mt-5 text-lg font-extrabold">Şablonlar</h2>
          {templates.loading && <Spinner />}
          {templates.error && <ErrorBox message={templates.error} onRetry={templates.reload} />}
          <div className="flex max-h-80 flex-col gap-2 overflow-auto">
            {templates.data?.map((g) => (
              <div key={g.lemma} className={`rounded-xl p-2 ring-1 ${g.lemma === activeLemma ? "bg-brand-50 ring-brand-300" : "ring-slate-200"}`}>
                <div className="font-bold">{g.lemma} <span className="text-sm font-semibold text-slate-500">({g.count})</span></div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {g.templates.map((t) => (
                    <span key={t.id} className="flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-xs ring-1 ring-slate-200">
                      #{t.id} {t.source === "Webcam" ? "📷" : "🎞"} {t.frameCount}k
                      <button className="font-bold text-red-600" onClick={() => del(t.id)} aria-label="Sil">✕</button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {templates.data?.length === 0 && <p className="text-slate-500">Henüz şablon yok.</p>}
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Kalibrasyon</h2>
          <Button variant="secondary" onClick={calibration.reload}>↻ Yenile</Button>
        </div>
        {calibration.loading && <Spinner />}
        {calibration.error && <ErrorBox message={calibration.error} onRetry={calibration.reload} />}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b-2 border-slate-200 text-slate-500">
              <tr>
                <th className="p-2">Kelime</th>
                <th className="p-2">Şablon</th>
                <th className="p-2">Şablonlar arası ort.</th>
                <th className="p-2">En yakın diğer</th>
                <th className="p-2">Lemmalar arası min.</th>
                <th className="p-2">Eşik (θ)</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {calibration.data?.map((c) => {
                const separable = c.intraMean != null && c.interMin != null ? c.interMin > c.threshold : null;
                return (
                  <tr key={c.lemma} className="border-b border-slate-100">
                    <td className="p-2 font-bold">{c.lemma}</td>
                    <td className="p-2">{c.templateCount}</td>
                    <td className="p-2">{fmt(c.intraMean)}</td>
                    <td className="p-2">{c.nearestOtherLemma ?? "—"}</td>
                    <td className={`p-2 ${separable === false ? "font-bold text-red-600" : ""}`}>{fmt(c.interMin)}{separable === false && " ⚠"}</td>
                    <td className="p-2">
                      <input
                        className={`w-24 rounded-lg border-2 px-2 py-1 ${c.isManual ? "border-brand-400" : "border-slate-200"}`}
                        value={thresholdEdits[c.lemma] ?? c.threshold.toFixed(3)}
                        onChange={(e) => setThresholdEdits((t) => ({ ...t, [c.lemma]: e.target.value }))}
                      />
                      {c.isManual && <span className="ml-1 text-xs font-bold text-brand-700">elle</span>}
                    </td>
                    <td className="flex gap-1 p-2">
                      <Button variant="secondary" onClick={() => saveThreshold(c.lemma)} disabled={thresholdEdits[c.lemma] == null}>Kaydet</Button>
                      {c.isManual && <Button variant="ghost" onClick={() => saveThreshold(c.lemma, true)}>Otomatik</Button>}
                    </td>
                  </tr>
                );
              })}
              {calibration.data?.length === 0 && (
                <tr><td className="p-2 text-slate-500" colSpan={7}>Kalibrasyon için şablon kaydedin.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
