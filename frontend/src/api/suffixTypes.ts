// Ek Köprüsü tipleri (backend Contracts/SuffixDtos.cs ile aynı alanlar). Plan: docs/ek-koprusu-plan.md

export type SuffixCategory = "isim_cekim" | "fiil_zaman" | "fiil_olumsuz" | "iyelik" | "soru";
export type SuffixStatus = "locked" | "introduced" | "practicing" | "mastered";
export type SuffixErrorType = "correct" | "omission" | "wrongFunction" | "wrongForm" | "extra";
export type SuffixActivity = "hunt" | "meaning" | "harmony" | "production" | "write";

/** TİD köprüsü: TİD'de ekin anlamını taşıyan strateji (zaman işareti, yön...) ve Türkçedeki ek. */
export interface TidBridge {
  strategy: string;
  tidGloss: string[];
  tidHighlightIndex: number;
  turkish: string;
  turkishHighlight: { word: string; suffix: string };
  videoRef?: string | null;
  /** false: taslak, TİD uzmanınca doğrulanacak */
  verified: boolean;
}

export interface Suffix {
  code: string; // "DAT"
  category: SuffixCategory;
  label: string; // öğretmen için: "Yönelme hâli"
  childLabel: string; // çocuk için: "bir yere doğru"
  question: string; // "Nereye?"
  allomorphs: string[];
  level: number;
  prerequisites: string[];
  contrastSet: string[];
  bridge: TidBridge;
  /** Bu ek için olan alıştırmalar */
  exercises: SuffixActivity[];
}

export interface StudentSuffix {
  code: string;
  status: SuffixStatus;
  pFunction: number; // 0–1: ne zaman kullanılır
  pForm: number; // 0–1: hangi varyant
  attempts: number;
  order: number;
  /** Kilitli ama öğretmen açmış ya da önkoşulu tamam: köprü kartını bekliyor */
  unlocked: boolean;
  errorCounts: Partial<Record<SuffixErrorType, number>>;
}

export interface ExerciseOption {
  id: string;
  surface: string; // "hastaneye"
  suffix: string; // "ye"
  code: string;
}

export interface ExerciseToken {
  index: number;
  root: string;
  gloss: string; // TİD glossu: "HASTA"
  sign?: string | null; // AUTSL işaret adı
  pictogramUrl?: string | null;
  isTime: boolean;
}

export interface PaletteChip {
  id: string;
  suffix: string;
  code: string;
}

export interface SuffixExercise {
  id: string;
  type: SuffixActivity;
  code?: string | null;
  before?: string;
  root?: string;
  after?: string;
  options?: ExerciseOption[];
  pictogramUrl?: string | null;
  tidGloss?: string[];
  timeIndex?: number | null;
  verbIndex?: number;
  tokens?: ExerciseToken[];
  palette?: PaletteChip[];
}

export interface SuffixSlotResult {
  tokenIndex?: number | null;
  expectedCode?: string | null;
  givenCode?: string | null;
  expectedWord: string;
  givenWord: string;
  errorType: SuffixErrorType;
  hint?: string | null;
}

export interface SuffixAnswerResult {
  correct: boolean;
  results: SuffixSlotResult[];
  states: StudentSuffix[];
  turkish?: string | null;
  tidGloss?: string[] | null;
}

export interface SuffixAnswer {
  optionId?: string;
  /** Kelime sırası ("2") → bırakılan ek çipi */
  placements?: Record<string, string | null>;
}

export interface RecognizedSign {
  index: number;
  sign: string;
  matches: boolean;
  confidence: number;
}

export interface SuffixReportRow {
  code: string;
  label: string;
  category: SuffixCategory;
  status: SuffixStatus;
  pFunction: number;
  pForm: number;
  unlocked: boolean;
  verified: boolean;
  order: number;
  attempts: number;
}

export interface SuffixReport {
  student: { id: string; name: string; knownWordCount: number };
  rows: SuffixReportRow[];
  errorDistribution: Record<Exclude<SuffixErrorType, "correct">, number>;
  summary: string;
  goal?: string | null;
}

export interface ClassSuffixRow {
  code: string;
  label: string;
  category: SuffixCategory;
  struggling: number;
  practicing: number;
  total: number;
}
