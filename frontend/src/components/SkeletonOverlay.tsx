import { forwardRef } from "react";
import type { Frame } from "../api/types";

// Hand connections (MediaPipe 21-point model).
const HAND_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
// Upper-body edges over our 9-point pose array (0 nose, 1 Ls, 2 Rs, 3 Le, 4 Re, 5 Lw, 6 Rw, 7 Lh, 8 Rh).
const POSE_EDGES: [number, number][] = [
  [1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [1, 7], [2, 8], [7, 8],
];

/**
 * Draws the skeleton for one frame. Coordinates are un-mirrored image coords; the canvas itself
 * is mirrored with CSS together with the video, so the drawing lines up with the selfie view.
 */
export function drawSkeleton(canvas: HTMLCanvasElement, frame: Frame | null, highlight = false) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!frame) return;

  ctx.lineCap = "round";
  if (frame.pose.length === 9) {
    ctx.strokeStyle = highlight ? "rgba(239,68,68,0.9)" : "rgba(59,130,246,0.9)";
    ctx.lineWidth = 5;
    for (const [a, b] of POSE_EDGES) {
      const pa = frame.pose[a];
      const pb = frame.pose[b];
      if ((pa[3] ?? 1) < 0.3 || (pb[3] ?? 1) < 0.3) continue;
      ctx.beginPath();
      ctx.moveTo(pa[0] * w, pa[1] * h);
      ctx.lineTo(pb[0] * w, pb[1] * h);
      ctx.stroke();
    }
  }
  const hands: [typeof frame.leftHand, string][] = [
    [frame.leftHand, "rgba(34,197,94,0.95)"],
    [frame.rightHand, "rgba(250,204,21,0.95)"],
  ];
  for (const [hand, color] of hands) {
    if (!hand) continue;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    for (const [a, b] of HAND_EDGES) {
      ctx.beginPath();
      ctx.moveTo(hand[a][0] * w, hand[a][1] * h);
      ctx.lineTo(hand[b][0] * w, hand[b][1] * h);
      ctx.stroke();
    }
    for (const p of hand) {
      ctx.beginPath();
      ctx.arc(p[0] * w, p[1] * h, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Absolutely positioned canvas meant to sit over a (mirrored) <video>. */
export const SkeletonOverlay = forwardRef<HTMLCanvasElement, { mirrored?: boolean }>(function SkeletonOverlay(
  { mirrored = true },
  ref,
) {
  return (
    <canvas
      ref={ref}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={mirrored ? { transform: "scaleX(-1)" } : undefined}
    />
  );
});
