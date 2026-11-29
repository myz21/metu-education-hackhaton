// Ekranlar sadece `api` nesnesini kullanır, verinin nereden geldiğini bilmez.
// .env.development içinde VITE_MOCK=true iken sahte veri, false iken .NET API kullanılır.

import type { SignRecording } from "../sign/types";
import type {
  ClassSuffixRow,
  RecognizedSign,
  StudentSuffix,
  Suffix,
  SuffixActivity,
  SuffixAnswer,
  SuffixAnswerResult,
  SuffixExercise,
  SuffixReport,
  TidBridge,
} from "./suffixTypes";
import { httpApi } from "./http";
import { mockApi } from "./mock";
import type {
  AdaptationResult,
  AnswerResult,
  Assignment,
  Student,
  StudentDetail,
  StudentProgress,
  StudentSummary,
  PracticeResult,
  WordMastery,
  Session,
  Rewards,
  GameResult,
  GameResultResponse,
} from "./types";

export interface AdaptRequest {
  title: string;
  text: string;
  studentIds: string[];
  newWordLimit: number;
  /** Öğretmenin metinde geçmesini istediği hedef kelimeler (zorlanılan kelimeler) */
  targetWords?: string[];
}

export interface Api {
  /** Kullanıcı adı ve şifreyle giriş */
  login(username: string, password: string): Promise<Session>;
  getRewards(studentId: string): Promise<Rewards>;
  /** Yakala oyunu bitti */
  recordGame(studentId: string, result: GameResult): Promise<GameResultResponse>;
  getStudents(): Promise<Student[]>;
  getClassOverview(): Promise<StudentSummary[]>;
  getStudentDetail(studentId: string): Promise<StudentDetail>;
  adaptText(request: AdaptRequest): Promise<AdaptationResult>;
  getAdaptation(textId: string): Promise<AdaptationResult>;
  /** Öğretmen önizlemeyi onaylar, metin öğrencilere ödev olarak gider */
  publishAdaptation(textId: string): Promise<void>;
  getAssignments(studentId: string): Promise<Assignment[]>;
  getAssignment(assignmentId: string): Promise<Assignment>;
  getProgress(studentId: string): Promise<StudentProgress>;
  /** Öğrencinin sözlüğü: metinlerde karşılaştığı bütün kelimeler ve durumları */
  getWords(studentId: string): Promise<WordMastery[]>;
  /** TİD pratik: tek bir kelimenin işaretini kamerayla dene */
  practiceSign(studentId: string, root: string, frames: SignRecording): Promise<PracticeResult>;
  /** Öğrenci bir kelimeye dokundu: "bu kelimeyi bilmiyorum" sinyali */
  reportWordTap(assignmentId: string, root: string): Promise<void>;
  /** Dokunarak verilen cevap */
  submitAnswer(assignmentId: string, questionId: string, selected: string): Promise<AnswerResult>;
  /** İşaretle verilen cevap: kare başına 75 noktanın (x, y) koordinatları */
  submitSignAnswer(assignmentId: string, questionId: string, frames: SignRecording): Promise<AnswerResult>;

  // Ek Köprüsü
  getSuffixes(): Promise<Suffix[]>;
  updateBridge(code: string, bridge: TidBridge): Promise<Suffix>;
  getStudentSuffixes(studentId: string): Promise<StudentSuffix[]>;
  /** Öğretmen eki elle açar */
  unlockSuffix(studentId: string, code: string): Promise<StudentSuffix[]>;
  /** Öğrenci köprü kartını gördü */
  introduceSuffix(studentId: string, code: string): Promise<StudentSuffix>;
  reorderSuffixes(studentId: string, codes: string[]): Promise<StudentSuffix[]>;
  generateSuffixExercise(studentId: string, type: SuffixActivity, suffixCode?: string): Promise<SuffixExercise>;
  answerSuffixExercise(exerciseId: string, answer: SuffixAnswer): Promise<SuffixAnswerResult>;
  /** İşaretten Türkçeye: cümlenin işaretleri tek kayıtta, sırayla tanınır */
  recognizeSuffixSigns(exerciseId: string, frames: SignRecording): Promise<{ signs: RecognizedSign[] }>;
  getSuffixReport(studentId: string): Promise<SuffixReport>;
  getClassSuffixReport(): Promise<ClassSuffixRow[]>;
}

export const api: Api = import.meta.env.VITE_MOCK === "true" ? mockApi : httpApi;

export type * from "./types";
export type * from "./suffixTypes";
