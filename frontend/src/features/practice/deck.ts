import type { WordMastery } from "../../api";

/** Pratik sırası: önce öğrenilmekte olan, sonra bilinmeyen kelimeler. Liste ve kelime ekranı aynı sırayı kullanır. */
export const practiceDeck = (words: WordMastery[]) => [
  ...words.filter((w) => w.status === "learning"),
  ...words.filter((w) => w.status === "unknown"),
];
