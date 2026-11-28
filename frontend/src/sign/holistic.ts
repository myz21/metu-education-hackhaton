// MediaPipe Holistic (tarayıcı) ile iskelet noktası çıkarma. Görev B2.
//
// Python tarafıyla (tid/core.py) birebir aynı olmalı:
//   - aynı model (holistic_landmarker.task) ve aynı MediaPipe sürümü (1.2.3)
//   - kare başına 75 nokta: 33 vücut + 21 sol el + 21 sağ el, sadece (x, y)
//   - bulunamayan bileşen [0, 0] ile doldurulur
//   - MediaPipe'a AYNALANMAMIŞ kare verilir (ekranda ayna görüntüsü CSS ile yapılır)
//
// Paket npm yerine CDN'den yükleniyor: package.json'a dokunmamak için (A ile çakışma olmasın).

import type { Frame } from "./types";

const MEDIAPIPE_VERSION = "1.2.3"; // ml/.venv'deki Python mediapipe sürümüyle aynı
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/holistic_landmarker/holistic_landmarker/float16/latest/holistic_landmarker.task";

export const N_POSE = 33;
export const N_HAND = 21;
export const N_POINTS = N_POSE + 2 * N_HAND; // 75

export interface Landmark {
  x: number;
  y: number;
}

export interface HolisticResult {
  poseLandmarks: Landmark[][];
  leftHandLandmarks: Landmark[][];
  rightHandLandmarks: Landmark[][];
}

export type ImageSource = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap;

export interface Holistic {
  detectForVideo(image: ImageSource, timestampMs: number): HolisticResult;
  close(): void;
}

let holisticPromise: Promise<Holistic> | null = null;

/** Holistic modelini bir kez yükler (~15 MB wasm + 13 MB model, tarayıcı önbelleğe alır). */
export function loadHolistic(): Promise<Holistic> {
  holisticPromise ??= create().catch((err) => {
    holisticPromise = null; // bir sonraki denemede tekrar yüklensin
    throw err;
  });
  return holisticPromise;
}

async function create(): Promise<Holistic> {
  const vision = await import(/* @vite-ignore */ `${CDN}/vision_bundle.mjs`);
  const fileset = await vision.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO",
  });
  try {
    // GPU daha hızlı: saniyede daha çok kare = eğitim videolarına (30 fps) daha yakın kayıt
    return (await vision.HolisticLandmarker.createFromOptions(fileset, options("GPU"))) as Holistic;
  } catch {
    return (await vision.HolisticLandmarker.createFromOptions(fileset, options("CPU"))) as Holistic;
  }
}

// VIDEO modu, aynı landmarker için her çağrıda artan zaman damgası ister. Model tek
// (singleton) olduğu için kamera ve video dosyası aynı sayaçtan geçmeli.
let lastTimestamp = 0;

/** Kareyi işler ve 75 noktayı döndürür. `timestampMs` geriye giderse bir sonraki değere çekilir. */
export function detectFrame(holistic: Holistic, image: ImageSource, timestampMs: number): Frame {
  const ts = Math.max(Math.round(timestampMs), lastTimestamp + 1);
  lastTimestamp = ts;
  return frameKeypoints(holistic.detectForVideo(image, ts));
}

/** Video dosyası işlerken başlangıç noktası: kare zamanları buna eklenir. */
export function nextTimestampBase(): number {
  return lastTimestamp + 1;
}

function xy(groups: Landmark[][] | undefined, n: number): number[][] {
  const pts = groups?.[0];
  if (!pts || pts.length === 0) return Array.from({ length: n }, () => [0, 0]);
  return pts.slice(0, n).map((p) => [p.x, p.y]);
}

/** Holistic sonucu -> tek kare (75 x [x, y]). tid/core.py:frame_keypoints ile aynı sıra. */
export function frameKeypoints(result: HolisticResult): Frame {
  return [
    ...xy(result.poseLandmarks, N_POSE),
    ...xy(result.leftHandLandmarks, N_HAND),
    ...xy(result.rightHandLandmarks, N_HAND),
  ];
}

export function hasPose(frame: Frame): boolean {
  return frame.slice(0, N_POSE).some(([x, y]) => x !== 0 || y !== 0);
}

export function hasHand(frame: Frame, side: "left" | "right"): boolean {
  const start = side === "left" ? N_POSE : N_POSE + N_HAND;
  return frame.slice(start, start + N_HAND).some(([x, y]) => x !== 0 || y !== 0);
}

// ---------------------------------------------------------------------------
// Çizim (tid/kamera_demo.py ile aynı bağlantılar)
// ---------------------------------------------------------------------------
const POSE_EDGES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
];
const HAND_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10],
  [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18],
  [18, 19], [19, 20], [0, 17],
];

/** Kareyi canvas'a çizer. Canvas, video ile aynı boyutta ve aynı CSS aynalamasıyla durmalı. */
export function drawSkeleton(ctx: CanvasRenderingContext2D, frame: Frame) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  const parts: [number, number, [number, number][], string][] = [
    [0, N_POSE, POSE_EDGES, "rgba(255,255,255,0.9)"],
    [N_POSE, N_HAND, HAND_EDGES, "#ffb703"], // sol el
    [N_POSE + N_HAND, N_HAND, HAND_EDGES, "#00d4ff"], // sağ el
  ];
  ctx.lineWidth = Math.max(2, w / 220);
  for (const [start, n, edges, color] of parts) {
    const pts = frame.slice(start, start + n);
    if (!pts.some(([x, y]) => x !== 0 || y !== 0)) continue;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    for (const [a, b] of edges) {
      ctx.beginPath();
      ctx.moveTo(pts[a][0] * w, pts[a][1] * h);
      ctx.lineTo(pts[b][0] * w, pts[b][1] * h);
      ctx.stroke();
    }
    for (const [x, y] of pts) {
      ctx.beginPath();
      ctx.arc(x * w, y * h, ctx.lineWidth * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
