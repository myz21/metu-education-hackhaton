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
  suffixMeaning?: string; // "bir yere doğru"
  isNew: boolean;
  pictogramUrl?: string;
  signVideoUrl?: string; // TİD videosu
  /** Ek Köprüsü: kelimedeki ekler, kelime içindeki karakter aralığıyla (noktalama hariç) */
  suffixes?: WordSuffix[];
}

/** Kelimedeki bir ek. `code` envanterdeki kod (DAT, PAST...), envanterde yoksa yok (nötr renk). */
export interface WordSuffix {
  surface: string; // "ye"
  tag: string; // Zeyrek etiketi: "Dat"
  code?: string | null;
  start: number;
  end: number;
}

/** Soru seçeneği. `sign` AUTSL listesindeki işaretin adı, `label` ekranda görünen hâli. */
export interface AnswerOption {
  sign: string; // "ogretmen"
  label: string; // "öğretmen"
  pictogramUrl?: string;
}

export interface Question {
  id: string;
  text: string;
  options: AnswerOption[];
  answer: string; // doğru seçeneğin `sign` değeri
}

export interface AdaptedText {
  student: Student;
  words: Word[];
  questions: Question[];
  newWordRatio: number; // 0.08 = kelimelerin %8'i yeni
}

export interface AdaptationResult {
  textId: string;
  title: string;
  original: string;
  newWordLimit: number; // öğretmenin seçtiği üst sınır, ör. 0.10
  adaptations: AdaptedText[];
}

export interface Assignment {
  id: string;
  title: string;
  text: AdaptedText;
  assignedAt: string; // ISO
  completed: boolean;
  /** Bittiyse ilk denemede doğru cevaplanan soruların oranı (0–1) */
  comprehension?: number | null;
}

export interface AnswerResult {
  correct: boolean;
  selected: string;
  /** Sadece işaretle verilen cevaplarda: modelin ne kadar emin olduğu, 0–1 */
  confidence?: number;
}

/** TİD pratik sonucu */
export interface PracticeResult {
  recognized: string; // tanınan işaretin AUTSL adı
  correct: boolean;
  confidence: number;
}

/** Öğrencinin şu anki durumu (öğretmen paneli). */
export type StudentActivity =
  | { kind: "idle" }
  | { kind: "reading"; title: string }
  | { kind: "answering"; title: string; question: number; total: number }
  | { kind: "done"; title: string };

export interface StudentSummary {
  student: Student;
  activity: StudentActivity;
  lastComprehension?: number; // son ödevdeki doğru oranı, 0–1
  struggleWord?: string; // en çok dokunulan yeni kelime
  learnedThisWeek: number;
  level: number;
  streakDays: number;
}

/** Giriş sonrası oturum */
export interface Session {
  token: string;
  role: "teacher" | "student";
  name: string;
  studentId?: string;
}

/** Oyunlaştırma */
export interface Badge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  earnedOn?: string; // ISO tarih
}

export interface Rewards {
  xp: number;
  level: number;
  levelXp: number; // bu seviyedeki puan
  levelGoal: number; // bir sonraki seviye için gereken
  streakDays: number;
  bestGameScore: number;
  badges: Badge[];
}

export interface GameResult {
  score: number;
  hits: number;
  misses: number;
}

export interface GameResultResponse {
  xpGained: number;
  newBadges: Badge[];
  rewards: Rewards;
}

export interface WordMastery {
  root: string;
  status: WordStatus;
  pictogramUrl?: string;
  signVideoUrl?: string; // TİD videosu, kaynak bulununca
  /** Tanıma modelindeki (226 işaret) işaret adı. Yoksa model bu kelimeyi tanıyamaz: pratik ve oyunda çıkmaz. */
  sign?: string | null;
}

export interface AssignmentHistory {
  title: string;
  date: string; // ISO
  comprehension: number; // 0–1
  newWords: number;
}

export interface StudentDetail {
  student: Student;
  words: WordMastery[];
  history: AssignmentHistory[];
  suggestedWords: string[];
}

export interface StudentProgress {
  learnedThisWeek: WordMastery[];
}
