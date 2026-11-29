import type { CSSProperties } from "react";
import type { Suffix, SuffixCategory, SuffixStatus, Word } from "../api";

// Ek Köprüsü renk sistemi. Renk körlüğüne dayanıklı (Okabe-Ito tabanlı, beyaz zeminde okunur koyulukta).
// Renk tek başına bilgi taşımaz: ekin yanında her zaman kısa kodu (DAT, PAST) da durur.
export const CATEGORY_COLOR: Record<SuffixCategory, { ink: string; tint: string }> = {
  isim_cekim: { ink: "#005f96", tint: "#e0f0fa" }, // mavi: hâl ve çoğul ekleri
  fiil_zaman: { ink: "#b34700", tint: "#fce8da" }, // turuncu-kırmızı: zaman
  fiil_olumsuz: { ink: "#9c3d73", tint: "#f7e3ee" }, // erik: olumsuzluk
  iyelik: { ink: "#00704f", tint: "#ddf3ec" }, // yeşil: iyelik
  soru: { ink: "#7a5c00", tint: "#fbf0cc" }, // koyu sarı: soru
};

const NEUTRAL = { ink: "#475569", tint: "#f1f5f9" };

export const SUFFIX_STATUS_LABEL: Record<SuffixStatus, string> = {
  locked: "Kilitli",
  introduced: "Tanıştı",
  practicing: "Çalışıyor",
  mastered: "Öğrendi",
};

/** Eki renklendiren CSS değişkenleri: --sfx (yazı/kenar), --sfx-tint (zemin) */
export function suffixStyle(suffix?: Pick<Suffix, "category"> | null): CSSProperties {
  const c = suffix ? CATEGORY_COLOR[suffix.category] : NEUTRAL;
  return { "--sfx": c.ink, "--sfx-tint": c.tint } as CSSProperties;
}

export interface MorphPiece {
  text: string;
  /** Kök için yok; ek için envanter kodu (envanterde olmayan ekte null) */
  code?: string | null;
  isSuffix: boolean;
}

/**
 * Kelimeyi ML'in verdiği karakter aralıklarıyla kök ve eklere böler: "hastaneye." → hastane | ye
 * Aralık yoksa (eski veri) tek ek parçası olarak `suffix` alanı kullanılır.
 */
export function morphPieces(word: Pick<Word, "surface" | "root" | "suffix" | "suffixes">): MorphPiece[] {
  const bare = word.surface.replace(/[.,!?;:]+$/, "");
  const suffixes = (word.suffixes ?? []).filter((s) => s.end <= bare.length && s.start < s.end);
  if (suffixes.length === 0) {
    const s = word.suffix?.replace(/^-/, "");
    if (s && bare.toLocaleLowerCase("tr").endsWith(s) && bare.length > s.length)
      return [{ text: bare.slice(0, -s.length), isSuffix: false }, { text: bare.slice(-s.length), isSuffix: true, code: null }];
    return [{ text: bare, isSuffix: false }];
  }
  const pieces: MorphPiece[] = [];
  const first = suffixes[0].start;
  if (first > 0) pieces.push({ text: bare.slice(0, first).replace(/'$/, ""), isSuffix: false });
  let pos = first;
  for (const s of suffixes) {
    if (s.start > pos) pieces.push({ text: bare.slice(pos, s.start), isSuffix: true, code: null });
    pieces.push({ text: bare.slice(s.start, s.end), isSuffix: true, code: s.code ?? null });
    pos = s.end;
  }
  if (pos < bare.length) pieces.push({ text: bare.slice(pos), isSuffix: true, code: null });
  return pieces;
}

/** Kelimede envanterdeki eklerden biri var mı (okuma ekranında kart açılabilsin diye) */
export const hasTrackedSuffix = (word: Pick<Word, "suffixes">) => (word.suffixes ?? []).some((s) => !!s.code);

const KALIN = "aıou";
const UNLU = "aeıioöuü";

/** Uyumla alıştırması için: kelimenin ünlüleri kalın/ince olarak işaretlenir. */
export function vowelPieces(text: string): { text: string; vowel?: "kalin" | "ince" }[] {
  return [...text].map((ch) => {
    const low = ch.toLocaleLowerCase("tr");
    if (!UNLU.includes(low)) return { text: ch };
    return { text: ch, vowel: KALIN.includes(low) ? "kalin" : "ince" };
  });
}
