export type WordStatus = "New" | "Learning" | "Learned";

export interface StatusCounts { new: number; learning: number; learned: number; }

export interface StudentSummary {
  id: number;
  name: string;
  readingLevelBand: number;
  interest: string | null;
  estimatedVocabulary: number;
  counts: StatusCounts;
}

export interface ProfileWord {
  lemma: string;
  pKnown: number;
  status: WordStatus;
  band: number;
  glossEn?: string | null;
  pictogramUrl?: string | null;
}

export interface StudentProfile { student: StudentSummary; words: ProfileWord[]; }

export interface AdaptedListItem {
  id: number;
  sourceTextId: number;
  title: string;
  newWordRatio: number;
  passedValidation: boolean;
  createdAt: string;
}

export interface PictoOption { lemma: string; label: string; pictogramUrl: string | null; }

export interface PlacementStep {
  done: boolean;
  lastCorrect: boolean | null;
  question?: { lemma: string; band: number; options: PictoOption[] };
  progress?: { answered: number; currentBand: number; maxBand: number };
  summary?: { highestPassedBand: number; estimatedVocabulary: number; correct: number; total: number };
}

export interface SourceTextDto { sourceTextId: number; originalText: string; keyLemmas: string[]; }

export interface Token {
  text: string;
  lemma?: string;
  isWord: boolean;
  isNew?: boolean;
  isProperNoun?: boolean;
  isStopword?: boolean;
  pictogramUrl?: string | null;
  signVideoUrl?: string | null;
}

export interface NewWord {
  lemma: string;
  surface: string;
  glossEn?: string | null;
  pictogramUrl: string | null;
  signVideoUrl: string | null;
  hasSignTemplate: boolean;
}

export interface Question { question: string; targetLemma: string; options: PictoOption[]; }

export interface AdaptedTextDto {
  id: number;
  sourceTextId: number;
  studentId: number;
  studentName: string;
  readingLevelBand: number;
  interest: string | null;
  title: string;
  newWordRatio: number;
  attempts: number;
  passedValidation: boolean;
  createdAt: string;
  sentences: { tokens: Token[] }[];
  newWords: NewWord[];
  questions: Question[];
}

export interface AnswerResult {
  results: { questionIndex: number; correct: boolean; correctLemma: string }[];
  correctCount: number;
  total: number;
}

export interface WordCheckItem {
  lemma: string;
  surface: string;
  glossEn?: string | null;
  pictogramUrl: string | null;
  signVideoUrl: string | null;
  hasSignTemplate: boolean;
  options: PictoOption[];
}

export interface SignLibraryItem { lemma: string; videoUrl: string | null; templateCount: number; }

export type Point3 = [number, number, number];
export type Point4 = [number, number, number, number];

export interface Frame {
  t: number;
  pose: Point4[];
  leftHand: Point3[] | null;
  rightHand: Point3[] | null;
}

export interface VerifyResult {
  accepted: boolean;
  score: number;
  dTarget: number;
  nearestOtherLemma: string | null;
  dOther: number | null;
  threshold: number;
}

export interface TemplateGroup {
  lemma: string;
  count: number;
  templates: { id: number; source: string; frameCount: number; createdAt: string }[];
}

export interface CalibrationRow {
  lemma: string;
  templateCount: number;
  intraMean: number | null;
  nearestOtherLemma: string | null;
  interMin: number | null;
  threshold: number;
  isManual: boolean;
}

export interface StudentReport {
  student: StudentSummary;
  comprehension: { adaptedTextId: number; title: string; createdAt: string; correct: number; total: number; ratio: number }[];
  statusCounts: StatusCounts;
  struggling: { lemma: string; pKnown: number; pictogramUrl: string | null }[];
  words: ProfileWord[];
  bep: { weeklyGoals: string[]; focusLemmas: string[] } | null;
  bepError: string | null;
}

export interface DemoStatus { cacheOnly: boolean; llmConfigured: boolean; morphAvailable: boolean; }
