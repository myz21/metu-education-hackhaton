// Kamera görüntüsünden canlı iskelet çıkarır, canvas'a çizer ve istenince kaydeder. Görev B2.
//
// Kullanım (A'nın SignAnswer ekranına takmak için):
//   const { videoRef, state, start, stop } = useCamera();
//   const canvasRef = useRef<HTMLCanvasElement>(null);
//   const rec = useSignRecorder(videoRef, canvasRef, state === "on");
//   rec.startRecording();            // "Kayıt" başlayınca
//   const frames = rec.stopRecording(); // 3 sn sonra -> submit({ questionId, frames })
//
//   <video ref={videoRef} ... />   <canvas ref={canvasRef} />  (canvas videonun üstünde, aynı aynalamayla)

import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { detectFrame, drawSkeleton, hasHand, hasPose, loadHolistic, type Holistic } from "./holistic";
import type { Frame, SignRecording } from "./types";

export type RecorderStatus = "idle" | "loading" | "ready" | "error";

export interface LiveInfo {
  pose: boolean;
  leftHand: boolean;
  rightHand: boolean;
  /** Saniyede işlenen kare (eğitim videoları ~30 fps) */
  fps: number;
}

const EMPTY: LiveInfo = { pose: false, leftHand: false, rightHand: false, fps: 0 };

/**
 * İskelet canvas'ı için stil: videonun tam üstüne biner, aynı kırpma (cover) ve aynı ayna
 * görüntüsüyle. Satır içi verildiği için A'nın CSS dosyalarına dokunmak gerekmez.
 */
export const SKELETON_CANVAS_STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  transform: "scaleX(-1)",
  pointerEvents: "none",
};

interface TimedFrame {
  t: number;
  frame: Frame;
}

/** Modelin eğitildiği AUTSL videoları 30 fps. */
export const TARGET_FPS = 30;

/**
 * Tarayıcı saniyede kaç kare işleyebildiyse (ör. 12 ya da 45) kaydı 30 fps'e denkleştirir:
 * hareket modele eğitimdeki hızda görünür. En yakın kare seçilir (ara değer üretilmez;
 * kaybolan el [0,0] ile gerçek konum arasında sahte noktalar oluşmasın).
 */
export function resampleTo30Fps(timed: TimedFrame[]): SignRecording {
  if (timed.length < 2) return timed.map((f) => f.frame);
  const t0 = timed[0].t;
  const duration = timed[timed.length - 1].t - t0;
  const n = Math.max(1, Math.round((duration / 1000) * TARGET_FPS) + 1);
  const out: SignRecording = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + (i * 1000) / TARGET_FPS;
    while (j + 1 < timed.length && Math.abs(timed[j + 1].t - t) <= Math.abs(timed[j].t - t)) j++;
    out.push(timed[j].frame);
  }
  return out;
}

/**
 * @param trackLive true ise `live` (vücut/el görünürlüğü, fps) güncellenir. Bu, kullanan bileşeni
 *   saniyede birkaç kez yeniden render eder; render'da zamanlayıcı kuran ekranlarda (ör. SignAnswer'ın
 *   3 sn kayıt zamanlayıcısı) zamanlayıcı sıfırlanıp kayıt hiç bitmeyebilir. Bu yüzden varsayılan false.
 */
export function useSignRecorder(
  videoRef: RefObject<HTMLVideoElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  active: boolean,
  trackLive = false,
) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveInfo>(EMPTY);
  const recordingRef = useRef<TimedFrame[] | null>(null);

  useEffect(() => {
    if (!active) {
      setLive(EMPTY);
      return;
    }
    const canvasAtStart = canvasRef.current;
    let cancelled = false;
    let raf = 0;
    let holistic: Holistic | null = null;
    let lastVideoTime = -1;
    let frameCount = 0;
    let fpsWindowStart = performance.now();
    let shown = EMPTY;

    const loop = () => {
      if (cancelled) return;
      raf = requestAnimationFrame(loop);
      const video = videoRef.current;
      if (!holistic || !video || video.readyState < 2 || video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;

      const t = performance.now();
      const frame = detectFrame(holistic, video, t);
      recordingRef.current?.push({ t, frame });

      const canvas = canvasRef.current;
      if (canvas) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) drawSkeleton(ctx, frame);
      }

      // Durum göstergesi: sadece isteyen ekran için ve sadece değişince setState
      if (!trackLive) return;
      frameCount++;
      const now = performance.now();
      let fps = shown.fps;
      if (now - fpsWindowStart >= 1000) {
        fps = Math.round((frameCount * 1000) / (now - fpsWindowStart));
        frameCount = 0;
        fpsWindowStart = now;
      }
      const next: LiveInfo = {
        pose: hasPose(frame),
        leftHand: hasHand(frame, "left"),
        rightHand: hasHand(frame, "right"),
        fps,
      };
      if (next.pose !== shown.pose || next.leftHand !== shown.leftHand ||
          next.rightHand !== shown.rightHand || next.fps !== shown.fps) {
        shown = next;
        setLive(next);
      }
    };

    setStatus("loading");
    setError(null);
    loadHolistic()
      .then((h) => {
        if (cancelled) return;
        holistic = h;
        setStatus("ready");
        raf = requestAnimationFrame(loop);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      const ctx = canvasAtStart?.getContext("2d");
      ctx?.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    };
  }, [active, videoRef, canvasRef, trackLive]);

  const startRecording = useCallback(() => {
    recordingRef.current = [];
  }, []);

  /** Kaydı bitirir ve kareleri 30 fps'e denkleştirilmiş olarak döndürür (ML servisine gönderilecek format). */
  const stopRecording = useCallback((): SignRecording => {
    const timed = recordingRef.current ?? [];
    recordingRef.current = null;
    return resampleTo30Fps(timed);
  }, []);

  return { status, error, live, startRecording, stopRecording };
}
