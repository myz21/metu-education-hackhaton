import { useCallback, useEffect, useRef, useState } from "react";
import type { Frame } from "../api/types";
import { drawSkeleton } from "../components/SkeletonOverlay";
import {
  COUNTDOWN_SECONDS, END_CONSECUTIVE_FRAMES, END_VELOCITY, HIP_VISIBILITY_MIN, MAX_RECORD_SECONDS,
  MAX_WAIT_FOR_MOTION_SECONDS, MIN_RECORD_FRAMES, P_L_HIP, P_L_SHOULDER, P_L_WRIST, P_R_HIP, P_R_SHOULDER,
  P_R_WRIST, PREROLL_FRAMES, START_CONSECUTIVE_FRAMES, START_VELOCITY, TARGET_FPS, VELOCITY_SMOOTHING,
} from "./constants";
import { detect, getLiveLandmarkers, type Landmarkers } from "./mediapipe";

export type CameraState = "starting" | "ready" | "error";
export type CapturePhase = "idle" | "countdown" | "waiting" | "recording";
export type CaptureMode = "auto" | "manual";

interface Options {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  mode: CaptureMode;
  onComplete: (frames: Frame[]) => void;
  enabled?: boolean;
}

/** Manual recordings get a more generous safety cap than auto ones. */
const MANUAL_MAX_SECONDS = MAX_RECORD_SECONDS * 2;

/**
 * Live webcam capture + MediaPipe loop + automatic sign segmentation.
 *
 * Auto mode: "start()" → 3-2-1 countdown → wait for motion (wrist speed above threshold for 3
 * frames, or a hand crossing above the hip line) → record → stop when speed stays low for
 * 8 frames or after 4 s. Manual mode: start() / stop() directly.
 */
export function useSignCapture({ videoRef, canvasRef, mode, onComplete, enabled = true }: Options) {
  const [cameraState, setCameraState] = useState<CameraState>("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [phase, setPhaseState] = useState<CapturePhase>("idle");
  const [countdown, setCountdown] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [handsVisible, setHandsVisible] = useState(false);

  const phaseRef = useRef<CapturePhase>("idle");
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const framesRef = useRef<Frame[]>([]);
  const prerollRef = useRef<Frame[]>([]);
  const segRef = useRef({
    velocity: 0,
    prevWrists: null as null | { l: [number, number] | null; r: [number, number] | null; t: number },
    startCount: 0,
    endCount: 0,
    waitStart: 0,
    recStart: 0,
    wasBelowHip: false,
  });
  const countdownTimer = useRef<number | null>(null);

  const setPhase = useCallback((p: CapturePhase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const finish = useCallback(() => {
    const frames = framesRef.current;
    framesRef.current = [];
    setPhase("idle");
    setFrameCount(0);
    if (frames.length === 0) return;
    const t0 = frames[0].t;
    onCompleteRef.current(frames.map((f) => ({ ...f, t: +(f.t - t0).toFixed(3) })));
  }, [setPhase]);

  const beginRecording = useCallback((now: number) => {
    framesRef.current = [...prerollRef.current];
    segRef.current.recStart = now;
    segRef.current.endCount = 0;
    setFrameCount(framesRef.current.length);
    setPhase("recording");
  }, [setPhase]);

  // Camera + processing loop
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let raf = 0;
    let lm: Landmarkers | null = null;
    let lastProc = 0;
    const tStart = performance.now();

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!lm || !video || video.readyState < 2) return;
      const now = performance.now();
      if (now - lastProc < 1000 / TARGET_FPS) return;
      lastProc = now;

      let frame: Frame;
      try {
        frame = detect(lm, video, now, (now - tStart) / 1000).frame;
      } catch (e) {
        console.warn("detect failed", e);
        return;
      }
      if (canvas) {
        if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
        if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
        drawSkeleton(canvas, frame, phaseRef.current === "recording");
      }
      setHandsVisible(!!(frame.leftHand || frame.rightHand));
      segment(frame, now);
    };

    const segment = (frame: Frame, now: number) => {
      const s = segRef.current;
      const hasPose = frame.pose.length === 9;

      // --- velocity (shoulder widths / second), EMA-smoothed
      let speed = 0;
      let aboveHip = false;
      let belowHip = false;
      if (hasPose) {
        const ls = frame.pose[P_L_SHOULDER];
        const rs = frame.pose[P_R_SHOULDER];
        const sw = Math.hypot(ls[0] - rs[0], ls[1] - rs[1]);
        const lw = frame.pose[P_L_WRIST];
        const rw = frame.pose[P_R_WRIST];
        const cur = {
          l: (lw[3] ?? 0) > 0.3 ? ([lw[0], lw[1]] as [number, number]) : null,
          r: (rw[3] ?? 0) > 0.3 ? ([rw[0], rw[1]] as [number, number]) : null,
          t: now,
        };
        if (s.prevWrists && sw > 1e-3) {
          const dt = Math.max(1e-3, (now - s.prevWrists.t) / 1000);
          const d = (a: [number, number] | null, b: [number, number] | null) =>
            a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) / sw / dt : 0;
          speed = Math.max(d(cur.l, s.prevWrists.l), d(cur.r, s.prevWrists.r));
        }
        s.prevWrists = cur;

        const lh = frame.pose[P_L_HIP];
        const rh = frame.pose[P_R_HIP];
        if ((lh[3] ?? 0) >= HIP_VISIBILITY_MIN && (rh[3] ?? 0) >= HIP_VISIBILITY_MIN) {
          const hipY = (lh[1] + rh[1]) / 2;
          const wristYs = [cur.l?.[1], cur.r?.[1]].filter((v): v is number => v != null);
          aboveHip = wristYs.some((y) => y < hipY);
          belowHip = wristYs.length > 0 && wristYs.every((y) => y >= hipY);
        }
      }
      s.velocity = VELOCITY_SMOOTHING * speed + (1 - VELOCITY_SMOOTHING) * s.velocity;

      const ph = phaseRef.current;
      if (ph === "waiting") {
        if (hasPose) {
          prerollRef.current.push(frame);
          if (prerollRef.current.length > PREROLL_FRAMES) prerollRef.current.shift();
        }
        if (belowHip) s.wasBelowHip = true;
        s.startCount = s.velocity > START_VELOCITY ? s.startCount + 1 : 0;
        const crossedHip = s.wasBelowHip && aboveHip;
        if (s.startCount >= START_CONSECUTIVE_FRAMES || crossedHip || now - s.waitStart > MAX_WAIT_FOR_MOTION_SECONDS * 1000) {
          beginRecording(now);
        }
      } else if (ph === "recording") {
        if (hasPose) {
          framesRef.current.push(frame);
          setFrameCount(framesRef.current.length);
        }
        const isAuto = modeRef.current === "auto";
        const cap = (isAuto ? MAX_RECORD_SECONDS : MANUAL_MAX_SECONDS) * 1000;
        if (isAuto) {
          s.endCount = s.velocity < END_VELOCITY ? s.endCount + 1 : 0;
          if (framesRef.current.length >= MIN_RECORD_FRAMES && s.endCount >= END_CONSECUTIVE_FRAMES) {
            finish();
            return;
          }
        }
        if (now - s.recStart > cap) finish();
      }
    };

    (async () => {
      setCameraState("starting");
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Bu tarayıcı kamerayı desteklemiyor");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
          audio: false,
        });
        if (cancelled) return;
        const video = videoRef.current;
        if (!video) throw new Error("Video öğesi yok");
        video.srcObject = stream;
        video.muted = true;
        await video.play();
        lm = await getLiveLandmarkers();
        if (cancelled) return;
        setCameraState("ready");
        raf = requestAnimationFrame(tick);
      } catch (e) {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : String(e);
        setCameraError(msg.includes("Permission") || msg.includes("NotAllowed") ? "Kamera izni verilmedi" : `Kamera açılamadı: ${msg}`);
        setCameraState("error");
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      if (countdownTimer.current) window.clearInterval(countdownTimer.current);
    };
  }, [enabled, videoRef, canvasRef, beginRecording, finish]);

  const start = useCallback(() => {
    if (phaseRef.current !== "idle") return;
    const s = segRef.current;
    s.startCount = 0;
    s.endCount = 0;
    s.wasBelowHip = false;
    prerollRef.current = [];
    if (modeRef.current === "manual") {
      beginRecording(performance.now());
      return;
    }
    setPhase("countdown");
    let n = COUNTDOWN_SECONDS;
    setCountdown(n);
    countdownTimer.current = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        if (countdownTimer.current) window.clearInterval(countdownTimer.current);
        countdownTimer.current = null;
        setCountdown(0);
        segRef.current.waitStart = performance.now();
        setPhase("waiting");
      } else {
        setCountdown(n);
      }
    }, 1000);
  }, [beginRecording, setPhase]);

  const stop = useCallback(() => {
    if (phaseRef.current === "recording") finish();
    else if (phaseRef.current !== "idle") {
      if (countdownTimer.current) window.clearInterval(countdownTimer.current);
      setPhase("idle");
    }
  }, [finish, setPhase]);

  return { cameraState, cameraError, phase, countdown, frameCount, handsVisible, start, stop };
}
