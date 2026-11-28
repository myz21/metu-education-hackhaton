import type { WordStatus } from "../api";

// Öğrenci kâğıt rengi ve kâğıt eğimi yardımcıları.

const STUDENT_PAPERS: Record<string, string> = {
  ali: "var(--paper-ali)",
  ece: "var(--paper-ece)",
  mert: "var(--paper-mert)",
};

export const studentPaper = (studentId: string) => STUDENT_PAPERS[studentId] ?? "var(--blue)";

/** Aynı kelime her zaman aynı açıyla yapışır: -1.5° ile 1.5° arası. */
export function tiltFor(seed: string): number {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ((Math.abs(h) % 5) - 2) * 0.75;
}

export const percent = (ratio: number) => `%${Math.round(ratio * 100)}`;

/** Bir ondalıklı yüzde, Türkçe virgülle: %9,5 */
export const percentPrecise = (ratio: number) =>
  `%${(Math.round(ratio * 1000) / 10).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;

export const STATUS_LABEL: Record<WordStatus, string> = {
  unknown: "Bilinmiyor",
  learning: "Öğreniliyor",
  learned: "Öğrenildi",
};
