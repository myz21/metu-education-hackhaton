// All tunable sign-capture thresholds live here.

/** Target processing rate for the live camera loop. */
export const TARGET_FPS = 18;

/** Countdown before recording (seconds). */
export const COUNTDOWN_SECONDS = 3;

/** Hard cap on one recording (spec: max 4 s). */
export const MAX_RECORD_SECONDS = 4;

/** In auto mode: if no motion starts within this time after the countdown, start recording anyway. */
export const MAX_WAIT_FOR_MOTION_SECONDS = 4;

/**
 * Wrist speed normalised by shoulder width, in "shoulder widths per second",
 * smoothed with an exponential moving average.
 */
export const VELOCITY_SMOOTHING = 0.5; // EMA factor for the newest sample
export const START_VELOCITY = 0.9;
export const START_CONSECUTIVE_FRAMES = 3;
export const END_VELOCITY = 0.35;
export const END_CONSECUTIVE_FRAMES = 8;

/** Do not auto-stop before this many recorded frames. */
export const MIN_RECORD_FRAMES = 10;

/** Pre-roll frames kept before the detected motion start (so the onset is not cut). */
export const PREROLL_FRAMES = 4;

/** Pose visibility below which the hip line is ignored for the "hand above hip" start rule. */
export const HIP_VISIBILITY_MIN = 0.5;

/** Admin video processing step (spec: 15 frames per second). */
export const VIDEO_PROCESS_FPS = 15;

/** MediaPipe pose landmark indices sent to the backend, in this exact order. */
export const POSE_INDICES = [0, 11, 12, 13, 14, 15, 16, 23, 24] as const;
// Positions inside our 9-point pose array:
export const P_NOSE = 0;
export const P_L_SHOULDER = 1;
export const P_R_SHOULDER = 2;
export const P_L_ELBOW = 3;
export const P_R_ELBOW = 4;
export const P_L_WRIST = 5;
export const P_R_WRIST = 6;
export const P_L_HIP = 7;
export const P_R_HIP = 8;

export const WASM_PATH = "/mediapipe/wasm";
export const HAND_MODEL_PATH = "/models/hand_landmarker.task";
export const POSE_MODEL_PATH = "/models/pose_landmarker_lite.task";
