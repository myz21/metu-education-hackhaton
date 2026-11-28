import type { Api } from "./index";

// Geliştirmede /api istekleri vite.config.ts içindeki proxy ile .NET'e gider.
async function request<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body === undefined ? "GET" : "POST",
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
};
