import { useEffect, useRef, useState } from "react";
import type { Frame } from "../api/types";
import { useSignCapture, type CaptureMode } from "../signs/useSignCapture";
import { SkeletonOverlay } from "./SkeletonOverlay";
import { Button, Spinner } from "./ui";

interface Props {
  onFrames: (frames: Frame[]) => void;
  onCameraError?: (msg: string) => void;
  busy?: boolean;
  readyLabel?: string;
  initialMode?: CaptureMode;
  allowModeSwitch?: boolean;
}

/** Mirrored webcam view with skeleton overlay, countdown and auto/manual recording controls. */
export function WebcamSignCapture({
  onFrames, onCameraError, busy = false, readyLabel = "Hazırım", initialMode = "auto", allowModeSwitch = true,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<CaptureMode>(initialMode);
  const cap = useSignCapture({ videoRef, canvasRef, mode, onComplete: onFrames });

  useEffect(() => {
    if (cap.cameraState === "error" && cap.cameraError) onCameraError?.(cap.cameraError);
  }, [cap.cameraState, cap.cameraError, onCameraError]);

  const recording = cap.phase === "recording";

  return (
    <div className="flex flex-col gap-3">
      <div
        className={`relative mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-2xl bg-slate-900 ring-8 transition ${
          recording ? "ring-red-500" : cap.phase === "waiting" ? "ring-amber-400" : "ring-transparent"
        }`}
      >
        <video ref={videoRef} className="h-full w-full object-cover" style={{ transform: "scaleX(-1)" }} playsInline muted />
        <SkeletonOverlay ref={canvasRef} />

        {cap.cameraState === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70">
            <div className="rounded-xl bg-white px-4 py-3"><Spinner label="Kamera ve model yükleniyor…" /></div>
          </div>
        )}
        {cap.cameraState === "error" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 p-6 text-center text-xl font-bold text-white">
            📷✗ {cap.cameraError}
          </div>
        )}
        {cap.phase === "countdown" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span key={cap.countdown} className="animate-pop text-[10rem] font-black text-white drop-shadow-lg">{cap.countdown}</span>
          </div>
        )}
        {cap.phase === "waiting" && (
          <div className="absolute left-0 right-0 top-3 mx-auto w-fit rounded-full bg-amber-400 px-4 py-2 text-lg font-extrabold text-amber-950">
            ✋ Şimdi işareti yap!
          </div>
        )}
        {recording && (
          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 font-bold text-white">
            <span className="h-3 w-3 animate-pulse rounded-full bg-white" /> Kaydediliyor ({cap.frameCount})
          </div>
        )}
        {cap.cameraState === "ready" && cap.phase === "idle" && (
          <div
            className={`absolute bottom-3 right-3 rounded-full px-3 py-1 text-sm font-bold ${
              cap.handsVisible ? "bg-green-500 text-white" : "bg-slate-700/80 text-slate-200"
            }`}
          >
            {cap.handsVisible ? "✋ El görünüyor" : "El görünmüyor"}
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60">
            <div className="rounded-xl bg-white px-4 py-3"><Spinner label="Kontrol ediliyor…" /></div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {mode === "auto" ? (
          <Button big onClick={cap.start} disabled={cap.cameraState !== "ready" || cap.phase !== "idle" || busy}>
            ▶ {readyLabel}
          </Button>
        ) : recording ? (
          <Button big variant="danger" onClick={cap.stop}>■ Bitir</Button>
        ) : (
          <Button big variant="success" onClick={cap.start} disabled={cap.cameraState !== "ready" || busy}>● Başla</Button>
        )}
        {mode === "auto" && cap.phase !== "idle" && (
          <Button variant="secondary" onClick={cap.stop}>{recording ? "■ Şimdi bitir" : "İptal"}</Button>
        )}
        {allowModeSwitch && (
          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={mode === "manual"}
              disabled={cap.phase !== "idle"}
              onChange={(e) => setMode(e.target.checked ? "manual" : "auto")}
            />
            Elle mod (Başla / Bitir)
          </label>
        )}
      </div>
    </div>
  );
}
