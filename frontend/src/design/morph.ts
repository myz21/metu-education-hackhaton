import type { Word } from "../api";

export interface WordParts {
  root: string;
  suffix?: string;
  punctuation: string;
}

/** Yüzey biçimini kök ve eke böler: "kütüphaneye." → kütüphane + ye + "." */
export function splitWord(word: Pick<Word, "surface" | "suffix">): WordParts {
  const match = word.surface.match(/^(.*?)([.,!?;:]*)$/);
  const bare = match?.[1] ?? word.surface;
  const punctuation = match?.[2] ?? "";
  const suffix = word.suffix?.replace(/^-/, "");
  if (suffix && bare.length > suffix.length && bare.toLocaleLowerCase("tr").endsWith(suffix)) {
    return { root: bare.slice(0, -suffix.length), suffix: bare.slice(-suffix.length), punctuation };
  }
  return { root: bare, punctuation };
}
