import type { Api } from "./index";

// Geliştirmede /api istekleri vite.config.ts içindeki proxy ile .NET'e gider.
async function request<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.json() as Promise<T>;
}

export const httpApi: Api = {
  getStudents: () => request("/students"),
  adaptText: (text, studentIds) => request("/texts", { text, studentIds }),
  getAssignments: (studentId) => request(`/students/${studentId}/assignments`),
  getAssignment: (assignmentId) => request(`/assignments/${assignmentId}`),
  submitAnswer: (assignmentId, questionId, selected) =>
    request(`/assignments/${assignmentId}/answers`, { questionId, selected }),
  submitSignAnswer: (assignmentId, questionId, frames) =>
    request(`/assignments/${assignmentId}/answers/sign`, { questionId, frames }),
};
