import type {
  AdaptedListItem, AdaptedTextDto, AnswerResult, CalibrationRow, DemoStatus, Frame, PlacementStep,
  SignLibraryItem, SourceTextDto, StudentProfile, StudentReport, StudentSummary, TemplateGroup,
  VerifyResult, WordCheckItem,
} from "./types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: {} };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
  }
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError("Sunucuya ulaşılamadı. Backend çalışıyor mu?", 0);
  }
  if (!res.ok) {
    let msg = `İstek başarısız (${res.status})`;
    try {
      const j = await res.json();
      if (j?.error) msg = j.error;
      else if (j?.title) msg = j.title;
    } catch {
      /* ignore */
    }
    throw new ApiError(msg, res.status);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function get<T>(u: string) { return request<T>("GET", u); }
function post<T>(u: string, b?: unknown) { return request<T>("POST", u, b ?? {}); }
function put<T>(u: string, b?: unknown) { return request<T>("PUT", u, b ?? {}); }
function del<T>(u: string) { return request<T>("DELETE", u); }

export const api = {
  students: () => get<StudentSummary[]>("/api/students"),
  createStudent: (b: { name: string; readingLevelBand: number; interest: string | null }) =>
    post<StudentSummary>("/api/students", b),
  profile: (id: number) => get<StudentProfile>(`/api/students/${id}/profile`),
  studentAdapted: (id: number) => get<AdaptedListItem[]>(`/api/students/${id}/adapted`),

  placementStart: (sid: number) => post<PlacementStep>(`/api/placement/${sid}/start`),
  placementAnswer: (sid: number, lemma: string, chosenLemma: string) =>
    post<PlacementStep>(`/api/placement/${sid}/answer`, { lemma, chosenLemma }),

  createTextFromString: (text: string) => post<SourceTextDto>("/api/texts", { text }),
  createTextFromImage: (file: File) => {
    const fd = new FormData();
    fd.append("image", file);
    return post<SourceTextDto>("/api/texts", fd);
  },
  updateText: (id: number, text: string) => put<SourceTextDto>(`/api/texts/${id}`, { text }),
  getText: (id: number) => get<SourceTextDto>(`/api/texts/${id}`),
  latestText: () => get<SourceTextDto>("/api/texts/latest"),
  adapt: (id: number, studentIds: number[]) => post<AdaptedTextDto[]>(`/api/texts/${id}/adapt`, { studentIds }),
  adaptedForText: (id: number) => get<AdaptedTextDto[]>(`/api/texts/${id}/adapted`),
  adapted: (id: number) => get<AdaptedTextDto>(`/api/adapted/${id}`),

  tap: (adaptedTextId: number, studentId: number, lemma: string) =>
    post<{ lemma: string; pKnown: number; status: string }>("/api/events/tap", { adaptedTextId, studentId, lemma }),
  answers: (adaptedId: number, studentId: number, answers: { questionIndex: number; chosenLemma: string }[]) =>
    post<AnswerResult>(`/api/adapted/${adaptedId}/answers`, { studentId, answers }),
  wordcheck: (adaptedId: number, studentId: number) =>
    get<{ items: WordCheckItem[] }>(`/api/adapted/${adaptedId}/wordcheck?studentId=${studentId}`),
  wordcheckAnswer: (adaptedId: number, studentId: number, lemma: string, chosenLemma: string) =>
    post<{ correct: boolean; pKnown: number }>(`/api/adapted/${adaptedId}/wordcheck/answer`, { studentId, lemma, chosenLemma }),

  signLibrary: () => get<SignLibraryItem[]>("/api/signs/library"),
  verifySign: (lemma: string, frames: Frame[], studentId?: number) =>
    post<VerifyResult>("/api/signs/verify", { studentId: studentId ?? null, lemma, frames }),
  saveTemplate: (lemma: string, source: "Webcam" | "Video", frames: Frame[]) =>
    post<{ id: number; lemma: string; frameCount: number }>("/api/signs/templates", { lemma, source, frames }),
  templates: () => get<TemplateGroup[]>("/api/signs/templates"),
  deleteTemplate: (id: number) => del<void>(`/api/signs/templates/${id}`),
  calibration: () => get<CalibrationRow[]>("/api/signs/calibration"),
  setThreshold: (lemma: string, threshold: number | null) =>
    put<CalibrationRow>(`/api/signs/calibration/${encodeURIComponent(lemma)}`, { threshold }),

  report: (id: number) => get<StudentReport>(`/api/reports/students/${id}`),

  warmup: () => post<{ sourceTextId: number; adapted: AdaptedTextDto[] }>("/api/demo/warmup"),
  reset: () => post<{ ok: boolean }>("/api/demo/reset"),
  demoStatus: () => get<DemoStatus>("/api/demo/status"),
};

export const trLower = (s: string) => s.toLocaleLowerCase("tr-TR");

export const pct = (r: number) => `%${Math.round(r * 100)}`;
