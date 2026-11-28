// Ekranlar sadece `api` nesnesini kullanır, verinin nereden geldiğini bilmez.
// .env.development içinde VITE_MOCK=true iken sahte veri, false iken .NET API kullanılır.

import { httpApi } from "./http";
import { mockApi } from "./mock";
import type { SignRecording } from "../sign/types";
import type { AdaptationResult, AnswerResult, Assignment, Student } from "./types";

export interface Api {
  getStudents(): Promise<Student[]>;
  adaptText(text: string, studentIds: string[]): Promise<AdaptationResult>;
  getAssignments(studentId: string): Promise<Assignment[]>;
  getAssignment(assignmentId: string): Promise<Assignment>;
  /** Dokunarak verilen cevap */
  submitAnswer(assignmentId: string, questionId: string, selected: string): Promise<AnswerResult>;
  /** İşaretle verilen cevap: kare başına 75 noktanın (x, y) koordinatları */
  submitSignAnswer(assignmentId: string, questionId: string, frames: SignRecording): Promise<AnswerResult>;
}

export const api: Api = import.meta.env.VITE_MOCK === "true" ? mockApi : httpApi;

export type * from "./types";
