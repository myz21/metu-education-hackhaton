import type { WordMastery } from "../../api";

/** Tanıma modelinin bildiği kelime (226 işaret): sadece bunlar pratik edilir ve oyunda düşer. */
export const isSignable = (w: WordMastery) => !!w.sign;

/** Pratik sırası: önce öğrenilmekte olan, sonra bilinmeyen kelimeler. Liste ve kelime ekranı aynı sırayı kullanır. */
export const practiceDeck = (words: WordMastery[]) => [
  ...words.filter((w) => w.status === "learning" && isSignable(w)),
  ...words.filter((w) => w.status === "unknown" && isSignable(w)),
];
