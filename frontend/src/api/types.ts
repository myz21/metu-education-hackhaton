// Frontend ile .NET API arasındaki veri tipleri.
// .NET varsayılan olarak camelCase JSON döner.

export type WordStatus = "unknown" | "learning" | "learned";

export interface Student {
  id: string;
  name: string;
  knownWordCount: number;
}

export interface Word {
  surface: string; // metinde geçtiği hâli: "kütüphaneye"
  root: string; // "kütüphane"
  suffix?: string; // "-ye"
  isNew: boolean;
  pictogramUrl?: string;
  signVideoUrl?: string; // TİD videosu
}

export interface Question {
  id: string;
  text: string;
  options: string[]; // AUTSL kelimeleri: işaretle cevaplanabilir
  answer: string;
}

export interface AdaptedText {
  student: Student;
  words: Word[];
  questions: Question[];
  newWordRatio: number; // 0.08 = kelimelerin %8'i yeni
}

export interface AdaptationResult {
  textId: string;
  original: string;
  adaptations: AdaptedText[];
}

export interface Assignment {
  id: string;
  title: string;
  text: AdaptedText;
}

export interface AnswerResult {
  correct: boolean;
  selected: string;
}
