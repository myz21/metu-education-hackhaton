import type { Suffix, SuffixErrorType } from "../../api";

// Hata türüne özel, görsel geri bildirim metinleri. Ses yok: renk, ikon ve metin.

const KALIN = "aıou";
const UNLU = "aeıioöuü";
const SERT = "fstkçşhp";

const lastVowel = (s: string) => [...s.toLocaleLowerCase("tr")].reverse().find((c) => UNLU.includes(c));

/** Uyumla: doğru ve seçilen biçimi karşılaştırıp kuralı söyler. */
export function formHint(root: string, correct: string, chosen: string): string {
  const r = root.toLocaleLowerCase("tr");
  const endsVowel = UNLU.includes(r[r.length - 1] ?? "");
  const correctRest = correct.slice(r.length);
  const chosenRest = chosen.slice(r.length);
  if (endsVowel && correctRest.startsWith("y") && !chosenRest.startsWith("y"))
    return "Kelime ünlüyle bitiyor: araya y girer.";
  if (!correct.startsWith(r) && chosen.startsWith(r))
    return `Son harf ünlüden önce yumuşar: ${r} → ${correct.slice(0, r.length)}.`;
  const cFirst = correctRest[0];
  const gFirst = chosenRest[0];
  if ((cFirst === "t" && gFirst === "d") || (cFirst === "d" && gFirst === "t"))
    return SERT.includes(r[r.length - 1] ?? "")
      ? "Kelime sert ünsüzle bitiyor (p, ç, t, k, f, h, s, ş): ek de sert başlar (t)."
      : "Kelime sert ünsüzle bitmiyor: ek d ile başlar.";
  const v = lastVowel(r);
  return v && KALIN.includes(v) ? "Son ünlü kalın, ek de kalın olur." : "Son ünlü ince, ek de ince olur.";
}

/** Üretim ve anlam alıştırmasında hata türüne göre kısa açıklama. */
export function slotMessage(
  error: SuffixErrorType,
  opts: { given?: Suffix; givenSuffix?: string; expected?: Suffix; hint?: string | null },
): string {
  const { given, givenSuffix, expected, hint } = opts;
  switch (error) {
    case "correct":
      return "Doğru!";
    case "omission":
      return `Burada bir ek eksik. ${hint ?? expected?.question ?? ""}`.trim();
    case "wrongFunction":
      return `-${givenSuffix ?? ""} “${given?.childLabel ?? "başka bir anlam"}” demek. ${hint ?? expected?.question ?? ""}`.trim();
    case "wrongForm":
      return "Ek doğru, ama son ünlüye bak.";
    case "extra":
      return "Bu kelimeye ek gerekmiyor.";
  }
}
