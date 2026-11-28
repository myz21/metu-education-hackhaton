// B'nin geliştirme/test sayfası: http://localhost:5173/src/sign/test.html
// Kamera -> MediaPipe (tarayıcı) -> 75 nokta -> doğrudan ML servisi (/ml/recognize).
// Backend ve A'nın ekranlarından bağımsızdır; B2 kodunu tek başına denemek için.

import { StrictMode, useEffect, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { detectFrame, drawSkeleton, hasHand, loadHolistic, nextTimestampBase, N_POSE } from "./holistic";
import type { SignRecording } from "./types";
import { useCamera } from "./useCamera";
import { useSignRecorder } from "./useSignRecorder";

const ML_URL = new URLSearchParams(location.search).get("ml") ?? "http://127.0.0.1:8000";
const RECORD_MS = 3000;
const FILE_FPS = 30; // AUTSL videoları 30 fps

interface Recognition {
  prediction: string;
  confidence: number;
  scores: Record<string, number>;
}

interface Outcome {
  source: string;
  frames: number;
  handFrames: number;
  result?: Recognition;
  error?: string;
}

async function recognize(frames: SignRecording, candidates: string[]): Promise<Recognition> {
  const res = await fetch(`${ML_URL}/ml/recognize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(candidates.length ? { frames, candidates } : { frames }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.detail ?? JSON.stringify(body)}`);
  return body as Recognition;
}

function countHandFrames(frames: SignRecording) {
  return frames.filter((f) => hasHand(f, "left") || hasHand(f, "right")).length;
}

function download(frames: SignRecording, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ frames })], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

const s = {
  page: { maxWidth: 980, margin: "0 auto", padding: 16, display: "grid", gap: 16 } as CSSProperties,
  stage: { position: "relative", width: "100%", aspectRatio: "4 / 3", background: "#000", borderRadius: 12, overflow: "hidden" } as CSSProperties,
  media: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" } as CSSProperties,
  row: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } as CSSProperties,
  btn: { padding: "10px 16px", borderRadius: 8, border: 0, background: "#2f6fed", color: "#fff", fontSize: 16, cursor: "pointer" } as CSSProperties,
  btn2: { padding: "10px 16px", borderRadius: 8, border: "1px solid #444", background: "transparent", color: "#eef0f3", fontSize: 16, cursor: "pointer" } as CSSProperties,
  chip: (on: boolean): CSSProperties => ({ padding: "4px 10px", borderRadius: 999, background: on ? "#1f7a3f" : "#5a2328", fontSize: 14 }),
  big: { position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 120, fontWeight: 700, textShadow: "0 0 12px #000" } as CSSProperties,
  input: { flex: 1, minWidth: 220, padding: 10, borderRadius: 8, border: "1px solid #444", background: "#1d2026", color: "#eef0f3", fontSize: 16 } as CSSProperties,
  panel: { background: "#1d2026", borderRadius: 12, padding: 16 } as CSSProperties,
};

function TestPage() {
  const { videoRef, state, start, stop } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileVideoRef = useRef<HTMLVideoElement>(null);
  const fileCanvasRef = useRef<HTMLCanvasElement>(null);
  const rec = useSignRecorder(videoRef, canvasRef, state === "on", true);

  const [candidatesText, setCandidatesText] = useState("kitap kalem ev okul");
  const [phase, setPhase] = useState<"idle" | "countdown" | "recording" | "sending">("idle");
  const [count, setCount] = useState(3);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileProgress, setFileProgress] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [lastFrames, setLastFrames] = useState<SignRecording>([]);
  const [target, setTarget] = useState("kitap");
  const [history, setHistory] = useState<{ target: string; prediction: string; confidence: number }[]>([]);

  const candidates = candidatesText.split(/[\s,]+/).map((c) => c.trim()).filter(Boolean);

  const send = async (frames: SignRecording, source: string) => {
    setLastFrames(frames);
    const base = { source, frames: frames.length, handFrames: countHandFrames(frames) };
    try {
      const result = await recognize(frames, candidates);
      setOutcome({ ...base, result });
      if (target) setHistory((h) => [{ target, prediction: result.prediction, confidence: result.confidence }, ...h]);
    } catch (err) {
      setOutcome({ ...base, error: err instanceof Error ? err.message : String(err) });
    }
  };

  const correct = history.filter((h) => h.prediction === h.target).length;

  /** Kameranın üstünde büyük sonuç: hedefe göre DOĞRU / YANLIŞ */
  const verdict = outcome && phase === "idle" && (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "16px 20px",
      background: outcome.error ? "#7a1f25ee" : !target ? "#000c" :
        outcome.result?.prediction === target ? "#1f7a3fee" : "#7a1f25ee" }}>
      {outcome.error ? (
        <div style={{ fontSize: 20 }}>⚠ Tanınamadı: {outcome.error}</div>
      ) : outcome.result && (
        <div style={{ fontSize: 32, fontWeight: 700 }}>
          {target ? (outcome.result.prediction === target ? "✅ DOĞRU: " : "❌ YANLIŞ: ") : "Tahmin: "}
          {outcome.result.prediction} %{Math.round(outcome.result.confidence * 100)}
          {target && outcome.result.prediction !== target && (
            <span style={{ fontSize: 20, fontWeight: 400 }}> (hedef: {target})</span>
          )}
        </div>
      )}
    </div>
  );

  // Geri sayım -> kayıt -> gönder
  useEffect(() => {
    if (phase === "countdown") {
      if (count === 0) {
        rec.startRecording();
        setPhase("recording");
        return;
      }
      const id = setTimeout(() => setCount((c) => c - 1), 1000);
      return () => clearTimeout(id);
    }
    if (phase === "recording") {
      const id = setTimeout(async () => {
        setPhase("sending");
        await send(rec.stopRecording(), "kamera");
        setPhase("idle");
      }, RECORD_MS);
      return () => clearTimeout(id);
    }
    // send her render'da yeniden oluşuyor; zamanlayıcıyı sadece faz/sayaç değişince kur
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, count]);

  // Video dosyası: kareleri 30 fps ile tek tek atlayarak işle (Python'daki video_keypoints gibi)
  const processFile = async () => {
    const video = fileVideoRef.current;
    if (!video) return;
    setOutcome(null);
    setFileProgress("MediaPipe yükleniyor…");
    const holistic = await loadHolistic();
    if (video.readyState < 1) await new Promise((r) => video.addEventListener("loadedmetadata", r, { once: true }));
    const frames: SignRecording = [];
    const base = nextTimestampBase();
    const total = Math.floor(video.duration * FILE_FPS);
    for (let i = 0; i < total; i++) {
      video.currentTime = i / FILE_FPS;
      await new Promise((r) => video.addEventListener("seeked", r, { once: true }));
      const frame = detectFrame(holistic, video, base + (i * 1000) / FILE_FPS);
      frames.push(frame);
      const canvas = fileCanvasRef.current;
      if (canvas) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) drawSkeleton(ctx, frame);
      }
      setFileProgress(`Kare ${i + 1}/${total}`);
    }
    setFileProgress(null);
    await send(frames, "video dosyası");
  };

  const mirror: CSSProperties = { transform: "scaleX(-1)" };
  const recording = phase === "recording";

  return (
    <div style={s.page}>
      <div>
        <h1 style={{ margin: "8px 0" }}>İşaret tanıma testi (B2)</h1>
        <p style={{ margin: 0, opacity: 0.7 }}>
          Kamera → MediaPipe (tarayıcı) → 75 nokta → ML servisi ({ML_URL}/ml/recognize)
        </p>
      </div>

      <div style={s.row}>
        <span>MediaPipe: <b>{{ idle: "kamera kapalı", loading: "yükleniyor…", ready: "hazır", error: "HATA" }[rec.status]}</b></span>
        <span style={s.chip(rec.live.pose)}>Vücut</span>
        <span style={s.chip(rec.live.leftHand)}>Sol el</span>
        <span style={s.chip(rec.live.rightHand)}>Sağ el</span>
        <span style={{ opacity: 0.7 }}>{rec.live.fps} kare/sn</span>
      </div>
      {rec.error && <div style={{ ...s.panel, background: "#5a2328" }}>MediaPipe yüklenemedi: {rec.error}</div>}

      {!fileUrl && (
        <div style={s.stage}>
          <video ref={videoRef} autoPlay playsInline muted style={{ ...s.media, ...mirror }} />
          <canvas ref={canvasRef} style={{ ...s.media, ...mirror }} />
          {phase === "countdown" && count > 0 && <div style={s.big}>{count}</div>}
          {recording && (
            <div style={{ position: "absolute", top: 12, left: 12, background: "#d62828", padding: "6px 12px", borderRadius: 8, fontWeight: 700 }}>
              ● KAYIT
            </div>
          )}
          {state !== "on" && (
            <div style={{ ...s.big, fontSize: 20 }}>{state === "starting" ? "Kamera açılıyor…" : "Kamera kapalı"}</div>
          )}
          {phase === "sending" && <div style={{ ...s.big, fontSize: 28 }}>Tanınıyor…</div>}
          {verdict}
        </div>
      )}

      {fileUrl && (
        <div style={s.stage}>
          <video ref={fileVideoRef} src={fileUrl} muted playsInline preload="auto" style={s.media} />
          <canvas ref={fileCanvasRef} style={s.media} />
          {fileProgress && <div style={{ position: "absolute", top: 12, left: 12, background: "#0008", padding: "6px 12px", borderRadius: 8 }}>{fileProgress}</div>}
          {verdict}
        </div>
      )}

      {state === "on" && rec.live.fps > 0 && rec.live.fps < 15 && (
        <div style={{ ...s.panel, background: "#5a4a10" }}>
          ⚠ Tarayıcı saniyede sadece {rec.live.fps} kare işleyebiliyor. Kayıt 30 fps'e denkleştiriliyor ama hızlı hareketler kaçabilir.
        </div>
      )}

      <div style={s.row}>
        <label htmlFor="adaylar">Adaylar (boş = 226 kelime):</label>
        <input id="adaylar" style={s.input} value={candidatesText} onChange={(e) => setCandidatesText(e.target.value)} />
      </div>

      <div style={s.row}>
        <label htmlFor="hedef">Yapacağım işaret:</label>
        <select id="hedef" style={{ ...s.input, flex: "0 1 220px" }} value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">(seçme, sadece tahmini göster)</option>
          {candidates.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {history.length > 0 && (
          <span>Skor: <b>{correct}/{history.length}</b> doğru</span>
        )}
      </div>

      <div style={s.row}>
        {!fileUrl && state !== "on" && <button style={s.btn} onClick={start}>Kamerayı aç</button>}
        {!fileUrl && state === "on" && (
          <>
            <button style={s.btn} disabled={phase !== "idle" || rec.status !== "ready"}
              onClick={() => { setOutcome(null); setCount(3); setPhase("countdown"); }}>
              {phase === "idle" ? "Hazırım (3 sn kayıt)" : phase === "sending" ? "Tanınıyor…" : "Kayıtta…"}
            </button>
            <button style={s.btn2} onClick={stop}>Kamerayı kapat</button>
          </>
        )}
        <label style={s.btn2}>
          Video dosyası seç
          <input type="file" accept="video/*" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            stop();
            setOutcome(null);
            setFileUrl(URL.createObjectURL(f));
          }} />
        </label>
        {fileUrl && (
          <>
            <button style={s.btn} disabled={!!fileProgress} onClick={processFile}>Videoyu işle ve tanı</button>
            <button style={s.btn2} onClick={() => { setFileUrl(null); setOutcome(null); }}>Kameraya dön</button>
          </>
        )}
        {lastFrames.length > 0 && (
          <button style={s.btn2} onClick={() => download(lastFrames, "kayit.json")}>Son kaydı indir (JSON)</button>
        )}
      </div>

      {outcome && (
        <div style={s.panel}>
          {outcome.result ? (
            <>
              <div style={{ fontSize: 40, fontWeight: 700 }}>
                {outcome.result.prediction} <span style={{ fontSize: 24, opacity: 0.8 }}>%{Math.round(outcome.result.confidence * 100)}</span>
              </div>
              <ol style={{ margin: "8px 0", paddingLeft: 24 }}>
                {Object.entries(outcome.result.scores).map(([w, p]) => (
                  <li key={w}>{w} — %{(p * 100).toFixed(1)}</li>
                ))}
              </ol>
            </>
          ) : (
            <div style={{ color: "#ff8a8a" }}>{outcome.error}</div>
          )}
          <div style={{ opacity: 0.7, fontSize: 14 }}>
            Kaynak: {outcome.source} · {outcome.frames} kare · elin göründüğü kare: {outcome.handFrames}
            {outcome.frames > 0 && outcome.handFrames < outcome.frames / 3 && " · ⚠ eller çoğu karede görünmüyor"}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div style={s.panel}>
          <b>Denemeler</b>
          <ol style={{ margin: "8px 0 0", paddingLeft: 24 }}>
            {history.map((h, i) => (
              <li key={history.length - i}>
                {h.prediction === h.target ? "✅" : "❌"} hedef <b>{h.target}</b> → tahmin <b>{h.prediction}</b> %{Math.round(h.confidence * 100)}
              </li>
            ))}
          </ol>
        </div>
      )}

      <details style={{ opacity: 0.8 }}>
        <summary>İpuçları</summary>
        <ul>
          <li>Belden yukarın ve iki elin kadrajda olsun; ışık önden gelsin.</li>
          <li>Ellerin aşağıdayken başla, işareti yap, elleri indir. Kayıt 3 saniye.</li>
          <li>Sarı = sol el, mavi = sağ el (MediaPipe'ın gördüğü). Ekran ayna görüntüsüdür.</li>
          <li>Çizgiler yoksa: MediaPipe yükleniyor olabilir (ilk açılışta ~30 MB indirir) ya da internet yok.</li>
          <li>Vücut noktaları: ilk {N_POSE} nokta; tahminden önce kişi kadrajda olmalı.</li>
        </ul>
      </details>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TestPage />
  </StrictMode>,
);
