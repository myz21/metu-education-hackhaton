import type { WordStatus } from "../api";

// Öğrenci rengi, yüzde ve durum etiketi yardımcıları.

const STUDENT_PAPERS: Record<string, string> = {
  ali: "var(--paper-ali)",
  ece: "var(--paper-ece)",
  mert: "var(--paper-mert)",
};

export const studentPaper = (studentId: string) => STUDENT_PAPERS[studentId] ?? "var(--blue)";


export const percent = (ratio: number) => `%${Math.round(ratio * 100)}`;

/** Bir ondalıklı yüzde, Türkçe virgülle: %9,5 */
export const percentPrecise = (ratio: number) =>
  `%${(Math.round(ratio * 1000) / 10).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;

export const STATUS_LABEL: Record<WordStatus, string> = {
  unknown: "Bilinmiyor",
  learning: "Öğreniliyor",
  learned: "Öğrenildi",
};
