import type { Api } from "./index";

// Geliştirmede /api istekleri vite.config.ts içindeki proxy ile .NET'e gider.
async function request<T>(path: string, body?: unknown, method?: "PUT"): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const httpApi: Api = {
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
