// Copies MediaPipe WASM files and downloads the hand/pose .task models into public/.
import { cpSync, existsSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const wasmSrc = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const wasmDst = join(root, "public", "mediapipe", "wasm");
const modelsDir = join(root, "public", "models");

const MODELS = {
  "hand_landmarker.task":
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  "pose_landmarker_lite.task":
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
};

if (!existsSync(wasmSrc)) {
  console.error("node_modules/@mediapipe/tasks-vision/wasm bulunamadı. Önce `npm install` çalıştırın.");
  process.exit(1);
}
mkdirSync(wasmDst, { recursive: true });
cpSync(wasmSrc, wasmDst, { recursive: true });
console.log("WASM kopyalandı ->", wasmDst);

mkdirSync(modelsDir, { recursive: true });
for (const [name, url] of Object.entries(MODELS)) {
  const dst = join(modelsDir, name);
  if (existsSync(dst) && statSync(dst).size > 100_000) {
    console.log("Zaten var:", name);
    continue;
  }
  process.stdout.write(`İndiriliyor ${name} ... `);
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`HATA ${res.status}`);
    process.exit(1);
  }
  writeFileSync(dst, Buffer.from(await res.arrayBuffer()));
  console.log("tamam");
}
