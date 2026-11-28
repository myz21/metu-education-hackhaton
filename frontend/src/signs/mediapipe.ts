import { FilesetResolver, HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";
import type { HandLandmarkerResult, PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import type { Frame, Point3, Point4 } from "../api/types";
import { HAND_MODEL_PATH, POSE_INDICES, POSE_MODEL_PATH, VIDEO_PROCESS_FPS, WASM_PATH } from "./constants";

export interface Landmarkers {
  hand: HandLandmarker;
  pose: PoseLandmarker;
}

export interface DetectionResult {
  frame: Frame;
  hands: HandLandmarkerResult;
  pose: PoseLandmarkerResult;
}

type Vision = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
let visionPromise: Promise<Vision> | null = null;

function getVision() {
  if (!visionPromise) visionPromise = FilesetResolver.forVisionTasks(WASM_PATH);
  return visionPromise;
}

async function createWithDelegate(delegate: "GPU" | "CPU"): Promise<Landmarkers> {
  const vision = await getVision();
  const hand = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: HAND_MODEL_PATH, delegate },
    runningMode: "VIDEO",
    numHands: 2,
  });
  const pose = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: POSE_MODEL_PATH, delegate },
    runningMode: "VIDEO",
    numPoses: 1,
  });
  return { hand, pose };
}

/** Creates a fresh pair of VIDEO-mode landmarkers (GPU, falling back to CPU). */
export async function createLandmarkers(): Promise<Landmarkers> {
  try {
    return await createWithDelegate("GPU");
  } catch (e) {
    console.warn("GPU delegate failed, falling back to CPU", e);
    return await createWithDelegate("CPU");
  }
}

let livePromise: Promise<Landmarkers> | null = null;
/** Shared instance for the live webcam loop (timestamps come from performance.now(), always increasing). */
export function getLiveLandmarkers(): Promise<Landmarkers> {
  if (!livePromise) {
    livePromise = createLandmarkers().catch((e) => {
      livePromise = null;
      throw e;
    });
  }
  return livePromise;
}

/**
 * Runs both models on one video frame and converts to the backend Frame format.
 *
 * Coordinates are raw normalised image coordinates of the UN-MIRRORED camera frame
 * (mirroring is display-only, via CSS).
 *
 * Handedness: MediaPipe's HandLandmarker assumes a mirrored (selfie) image. We feed it the
 * un-mirrored frame, so its "Left" label corresponds to the signer's anatomical RIGHT hand and
 * vice versa. We swap the labels here so that `leftHand` / `rightHand` mean the signer's own hands.
 * Template recording (webcam and dictionary videos) and verification all go through this same
 * function, so the mapping is consistent everywhere; the backend's mirror check also covers
 * left-handed signers.
 */
export function detect(lm: Landmarkers, source: HTMLVideoElement, timestampMs: number, t: number): DetectionResult {
  const hands = lm.hand.detectForVideo(source, timestampMs);
  const pose = lm.pose.detectForVideo(source, timestampMs);

  const posePts: Point4[] = [];
  const p = pose.landmarks?.[0];
  if (p) {
    for (const idx of POSE_INDICES) {
      const q = p[idx];
      posePts.push([q.x, q.y, q.z, q.visibility ?? 0]);
    }
  }

  let leftHand: Point3[] | null = null;
  let rightHand: Point3[] | null = null;
  hands.landmarks?.forEach((pts, i) => {
    const label = hands.handedness?.[i]?.[0]?.categoryName ?? hands.handednesses?.[i]?.[0]?.categoryName;
    const arr = pts.map((q) => [q.x, q.y, q.z] as Point3);
    // Swap (see comment above): MediaPipe "Left" on an un-mirrored image = signer's right hand.
    if (label === "Left") {
      if (!rightHand) rightHand = arr;
      else if (!leftHand) leftHand = arr;
    } else {
      if (!leftHand) leftHand = arr;
      else if (!rightHand) rightHand = arr;
    }
  });

  return { frame: { t, pose: posePts, leftHand, rightHand }, hands, pose };
}

function waitEvent(el: HTMLElement, ev: string) {
  return new Promise<void>((resolve, reject) => {
    const ok = () => { cleanup(); resolve(); };
    const fail = () => { cleanup(); reject(new Error("Video yüklenemedi")); };
    const cleanup = () => {
      el.removeEventListener(ev, ok);
      el.removeEventListener("error", fail);
    };
    el.addEventListener(ev, ok, { once: true });
    el.addEventListener("error", fail, { once: true });
  });
}

/**
 * Processes an uploaded TİD dictionary video: steps `currentTime` at 1/15 s, runs MediaPipe in
 * VIDEO mode with monotonically increasing timestamps on a fresh landmarker pair, and returns
 * frames in the backend format. Frames with no pose are skipped.
 */
export async function processVideoFile(
  file: File,
  onProgress?: (fraction: number) => void,
  videoEl?: HTMLVideoElement,
): Promise<Frame[]> {
  const url = URL.createObjectURL(file);
  const video = videoEl ?? document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.src = url;
  const lm = await createLandmarkers();
  try {
    if (video.readyState < 1) await waitEvent(video, "loadedmetadata");
    const duration = video.duration;
    if (!isFinite(duration) || duration <= 0) throw new Error("Video süresi okunamadı");
    const step = 1 / VIDEO_PROCESS_FPS;
    const frames: Frame[] = [];
    let i = 0;
    for (let t = 0; t < duration; t += step, i++) {
      const seeked = waitEvent(video, "seeked");
      video.currentTime = Math.min(t, duration - 0.001);
      await seeked;
      const ts = Math.round(t * 1000) + 1 + i; // strictly increasing
      const r = detect(lm, video, ts, t);
      if (r.frame.pose.length === 9) frames.push(r.frame);
      onProgress?.(Math.min(1, t / duration));
    }
    onProgress?.(1);
    return frames;
  } finally {
    lm.hand.close();
    lm.pose.close();
    URL.revokeObjectURL(url);
  }
}
