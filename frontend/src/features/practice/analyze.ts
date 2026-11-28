// Kaydın kendisinden çıkarılan, gerçek veriye dayalı ipuçları.
// Model ne dediğinden bağımsız: eller ve vücut kayıt boyunca görünüyor muydu?

import { hasHand, hasPose } from "../../sign/holistic";
import type { SignRecording } from "../../sign/types";

export interface RecordingCheck {
  frames: number;
  handRatio: number; // en az bir elin göründüğü karelerin oranı
  bothRatio: number; // iki elin birlikte göründüğü karelerin oranı
  poseRatio: number;
  tips: { tone: "good" | "warn"; text: string }[];
}

export function analyzeRecording(frames: SignRecording): RecordingCheck {
  const n = frames.length;
  const count = (f: (fr: SignRecording[number]) => boolean) => (n ? frames.filter(f).length / n : 0);
  const handRatio = count((fr) => hasHand(fr, "left") || hasHand(fr, "right"));
  const bothRatio = count((fr) => hasHand(fr, "left") && hasHand(fr, "right"));
  const poseRatio = count(hasPose);

  const tips: RecordingCheck["tips"] = [];
  if (n < 20) tips.push({ tone: "warn", text: "Kayıt çok kısa kaldı. Hazırım'a basınca işarete hemen başla." });
  if (poseRatio < 0.6) tips.push({ tone: "warn", text: "Yüzün ve omuzların her zaman görünmedi. Kameraya biraz uzaklaş." });
  if (handRatio < 0.6) tips.push({ tone: "warn", text: "Ellerin çoğu zaman kadrajda değildi. Ellerini göğüs hizasında tut." });
  else tips.push({ tone: "good", text: "Ellerin kayıt boyunca görünüyordu." });
  if (handRatio >= 0.6 && bothRatio < 0.3) {
    tips.push({ tone: "warn", text: "Çoğunlukla tek elin göründü. İşaret iki elle yapılıyorsa iki elin de kadrajda olsun." });
  }
  return { frames: n, handRatio, bothRatio, poseRatio, tips };
}
