import type { Api } from "./index";
import { loadSession, signalLogout } from "./session";

// Geliştirmede /api istekleri vite.config.ts içindeki proxy ile .NET'e gider.
// Hata mesajı "durum kodu + açıklama" biçiminde: "409 Bu soru zaten cevaplandı."
async function request<T>(path: string, body?: unknown, method?: "PUT"): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = loadSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") signalLogout();
    const detail = await res.json().then((p: { detail?: string }) => p.detail).catch(() => undefined);
    throw new Error(`${res.status} ${detail ?? path}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const httpApi: Api = {
  login: (username, password) => request("/auth/login", { username, password }),
  getRewards: (studentId) => request(`/students/${studentId}/rewards`),
  recordGame: (studentId, result) => request(`/students/${studentId}/games`, result),
  getStudents: () => request("/students"),
  getClassOverview: () => request("/classes/current/overview"),
  getStudentDetail: (studentId) => request(`/students/${studentId}`),
  adaptText: (body) => request("/texts", body),
  getAdaptation: (textId) => request(`/texts/${textId}`),
  publishAdaptation: (textId) => request(`/texts/${textId}/publish`, {}),
  getAssignments: (studentId) => request(`/students/${studentId}/assignments`),
  getAssignment: (assignmentId) => request(`/assignments/${assignmentId}`),
  getProgress: (studentId) => request(`/students/${studentId}/progress`),
  getWords: (studentId) => request(`/students/${studentId}/words`),
  practiceSign: (studentId, root, frames) => request(`/students/${studentId}/practice`, { root, frames }),
  reportWordTap: (assignmentId, root) => request(`/assignments/${assignmentId}/word-taps`, { root }),
  submitAnswer: (assignmentId, questionId, selected) =>
    request(`/assignments/${assignmentId}/answers`, { questionId, selected }),
  submitSignAnswer: (assignmentId, questionId, frames) =>
    request(`/assignments/${assignmentId}/answers/sign`, { questionId, frames }),

  getSuffixes: () => request("/suffixes"),
  updateBridge: (code, bridge) => request(`/suffixes/${code}/bridge`, bridge, "PUT"),
  getStudentSuffixes: (studentId) => request(`/students/${studentId}/suffixes`),
  unlockSuffix: (studentId, code) => request(`/students/${studentId}/suffixes/${code}/unlock`, {}),
  introduceSuffix: (studentId, code) => request(`/students/${studentId}/suffixes/${code}/introduce`, {}),
  reorderSuffixes: (studentId, codes) => request(`/students/${studentId}/suffixes/order`, { codes }, "PUT"),
  generateSuffixExercise: (studentId, type, suffixCode) =>
    request("/suffix-exercises/generate", { studentId, type, suffixCode }),
  answerSuffixExercise: (exerciseId, answer) => request(`/suffix-exercises/${exerciseId}/answer`, answer),
  recognizeSuffixSigns: (exerciseId, frames) => request(`/suffix-exercises/${exerciseId}/signs`, { frames }),
  getSuffixReport: (studentId) => request(`/students/${studentId}/suffix-report`),
  getClassSuffixReport: () => request("/classes/current/suffix-report"),
};
