// Backend ve ML servisi hazır olana kadar kullanılan sahte veri.
// Demo senaryosu: aynı metin Ali, Ece ve Mert için farklı uyarlanır.

import type { Api } from "./index";
import type {
  AdaptedText,
  AnswerOption,
  Assignment,
  Question,
  Student,
  StudentDetail,
  StudentSummary,
  Word,
  WordMastery,
  WordStatus,
} from "./types";

const picto = (name: string) => `/pictograms/${name}.png`;

export const SAMPLE_TITLE = "Ayşe kütüphanede";
export const SAMPLE_TEXT =
  "Ayşe hafta sonu ailesiyle birlikte şehir kütüphanesine gitti. Raflardaki kitaplara tek tek baktı ve görevliden iki kitap ödünç aldı. Kitapları iki hafta sonra geri getirecek.";

const students: Student[] = [
  { id: "ali", name: "Ali", knownWordCount: 150 },
  { id: "ece", name: "Ece", knownWordCount: 400 },
  { id: "mert", name: "Mert", knownWordCount: 250 },
];

// Kök analizi sonucu (gerçekte ML servisindeki Zeyrek'ten gelir).
const lexicon: Record<string, Omit<Word, "surface" | "isNew">> = {
  ailesiyle: { root: "aile", suffix: "-siyle", suffixMeaning: "onunla birlikte", pictogramUrl: picto("aile") },
  annesiyle: { root: "anne", suffix: "-siyle", suffixMeaning: "onunla birlikte" },
  kütüphaneye: { root: "kütüphane", suffix: "-ye", suffixMeaning: "bir yere doğru", pictogramUrl: picto("kutuphane") },
  görevliden: { root: "görevli", suffix: "-den", suffixMeaning: "birinden, bir yerden", pictogramUrl: picto("gorevli") },
  raflardaki: { root: "raf", suffix: "-lardaki", suffixMeaning: "birçok rafın üstündeki", pictogramUrl: picto("raf") },
  kitap: { root: "kitap", pictogramUrl: picto("kitap") },
  kitaplara: { root: "kitap", suffix: "-lara", suffixMeaning: "birçok kitaba doğru", pictogramUrl: picto("kitap") },
  kitapları: { root: "kitap", suffix: "-ları", suffixMeaning: "birçok kitabı", pictogramUrl: picto("kitap") },
  gitti: { root: "git", suffix: "-ti", suffixMeaning: "geçmişte oldu", pictogramUrl: picto("git") },
  aldı: { root: "al", suffix: "-dı", suffixMeaning: "geçmişte oldu", pictogramUrl: picto("al") },
  eve: { root: "ev", suffix: "-e", suffixMeaning: "bir yere doğru", pictogramUrl: picto("ev") },
};

/** "*kelime" yeni kelimeyi işaretler. Noktalama kelimeye yapışık kalır. */
function words(sentence: string): Word[] {
  return sentence.split(/\s+/).map((token) => {
    const isNew = token.startsWith("*");
    const surface = isNew ? token.slice(1) : token;
    const key = surface.toLocaleLowerCase("tr").replace(/[.,!?]/g, "");
    return { surface, isNew, ...(lexicon[key] ?? { root: key }) };
  });
}

const option = (sign: string, label: string, pictogram?: string): AnswerOption => ({
  sign,
  label,
  pictogramUrl: pictogram ? picto(pictogram) : undefined,
});

const questions: Question[] = [
  {
    id: "q1",
    text: "Ayşe ne aldı?",
    options: [option("kitap", "kitap", "kitap"), option("kalem", "kalem", "kalem"),
      option("ev", "ev", "ev"), option("okul", "okul", "okul")],
    answer: "kitap",
  },
  {
    id: "q2",
    text: "Ayşe kiminle gitti?",
    options: [option("arkadas", "arkadaş", "arkadas"), option("aile", "aile", "aile"),
      option("ogretmen", "öğretmen", "ogretmen"), option("doktor", "doktor", "doktor")],
    answer: "aile",
  },
];

function adapted(student: Student, sentence: string): AdaptedText {
  const w = words(sentence);
  return { student, words: w, questions, newWordRatio: w.filter((x) => x.isNew).length / w.length };
}

const adaptations: AdaptedText[] = [
  adapted(students[0],
    "Ayşe annesiyle *kütüphaneye gitti. Orada çok kitap vardı. Ayşe bir kitap aldı."),
  adapted(students[1],
    "Ayşe hafta sonu ailesiyle birlikte şehirdeki *kütüphaneye gitti. Raflardaki kitaplara tek tek baktı. Sonra *görevliden iki kitap ödünç aldı. Kitapları iki hafta sonra geri getirecek."),
  adapted(students[2],
    "Ayşe hafta sonu ailesiyle *kütüphaneye gitti. Orada çok kitap vardı. Ayşe *görevliden iki kitap aldı. Kitapları eve götürdü. Ayşe çok mutluydu."),
];

const assignments: Assignment[] = adaptations.map((a) => ({
  id: `assignment-${a.student.id}`,
  title: SAMPLE_TITLE,
  text: a,
}));

const overview: StudentSummary[] = [
  { student: students[0], activity: { kind: "reading", title: SAMPLE_TITLE },
    lastComprehension: 0.5, struggleWord: "pazar", learnedThisWeek: 3 },
  { student: students[1], activity: { kind: "done", title: SAMPLE_TITLE },
    lastComprehension: 1, struggleWord: "görevli", learnedThisWeek: 6 },
  { student: students[2], activity: { kind: "answering", title: SAMPLE_TITLE, question: 1, total: 2 },
    lastComprehension: 0.75, struggleWord: "kütüphane", learnedThisWeek: 4 },
];

const m = (root: string, status: WordStatus, pictogram?: string): WordMastery => ({
  root, status, pictogramUrl: pictogram ? picto(pictogram) : undefined,
});

const wordMaps: Record<string, WordMastery[]> = {
  ali: [m("kitap", "learned", "kitap"), m("ev", "learned", "ev"), m("okul", "learned", "okul"),
    m("anne", "learned"), m("git", "learned", "git"), m("al", "learning", "al"),
    m("kalem", "learned", "kalem"), m("aile", "learning", "aile"), m("pazar", "unknown"),
    m("kütüphane", "unknown", "kutuphane"), m("öğretmen", "learned", "ogretmen"), m("arkadaş", "learning", "arkadas")],
  ece: [m("kitap", "learned", "kitap"), m("aile", "learned", "aile"), m("raf", "learned", "raf"),
    m("kütüphane", "learning", "kutuphane"), m("görevli", "learning", "gorevli"), m("ödünç", "learned"),
    m("şehir", "learned"), m("hafta", "learned"), m("doktor", "learned", "doktor"),
    m("arkadaş", "learned", "arkadas"), m("pazar", "learned"), m("eczane", "unknown")],
  mert: [m("kitap", "learned", "kitap"), m("ev", "learned", "ev"), m("aile", "learned", "aile"),
    m("git", "learned", "git"), m("al", "learned", "al"), m("kütüphane", "unknown", "kutuphane"),
    m("görevli", "unknown", "gorevli"), m("raf", "learning", "raf"), m("okul", "learned", "okul"),
    m("öğretmen", "learning", "ogretmen"), m("mutlu", "learned"), m("hafta", "learning")],
};

const details: Record<string, StudentDetail> = Object.fromEntries(
  students.map((s, i) => [s.id, {
    student: s,
    words: wordMaps[s.id],
    history: [
      { title: "Pazar yeri", date: "2026-11-14", comprehension: [0.5, 1, 0.5][i], newWords: [2, 3, 2][i] },
      { title: "Okulun ilk günü", date: "2026-11-21", comprehension: [0.5, 1, 0.75][i], newWords: [1, 2, 2][i] },
      { title: SAMPLE_TITLE, date: "2026-11-28", comprehension: [0.5, 1, 0.75][i], newWords: [1, 2, 2][i] },
    ],
    suggestedWords: wordMaps[s.id].filter((w) => w.status !== "learned").map((w) => w.root).slice(0, 3),
  }]),
);

/** Kökü AUTSL işaret adına çevirir: öğretmen → ogretmen */
const toSign = (root: string) =>
  root.replace(/ö/g, "o").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i");

const delay = <T,>(value: T, ms = 250) => new Promise<T>((r) => setTimeout(() => r(value), ms));

const lastAdaptation = (): Awaited<ReturnType<Api["adaptText"]>> => ({
  textId: "text-1",
  title: SAMPLE_TITLE,
  original: SAMPLE_TEXT,
  newWordLimit: 0.1,
  adaptations,
});

export const mockApi: Api = {
  getStudents: () => delay(students),
  getClassOverview: () => delay(overview),
  getStudentDetail: (studentId) => delay(details[studentId]),
  adaptText: ({ title, text, studentIds, newWordLimit }) =>
    delay({
      textId: "text-1",
      title: title || SAMPLE_TITLE,
      original: text || SAMPLE_TEXT,
      newWordLimit,
      adaptations: adaptations.filter((a) => studentIds.includes(a.student.id)),
    }, 2400),
  getAdaptation: () => delay(lastAdaptation()),
  publishAdaptation: () => delay(undefined, 600),
  getAssignments: (studentId) => delay(assignments.filter((a) => a.text.student.id === studentId)),
  getAssignment: async (assignmentId) => {
    const a = assignments.find((x) => x.id === assignmentId);
    if (!a) throw new Error(`Assignment not found: ${assignmentId}`);
    return delay(a);
  },
  getWords: (studentId) => delay(wordMaps[studentId] ?? []),
  // Sahte tanıma: hedef kelimeyi her zaman tanır
  practiceSign: (_s, root) => delay({ recognized: toSign(root), correct: true, confidence: 0.91 }, 1200),
  getProgress: (studentId) =>
    delay({ learnedThisWeek: wordMaps[studentId].filter((w) => w.status === "learned").slice(0, 5) }),
  reportWordTap: () => delay(undefined, 50),
  submitAnswer: (_a, questionId, selected) =>
    delay({ selected, correct: questions.find((q) => q.id === questionId)?.answer === selected }, 400),
  // Sahte tanıma: ML servisi bağlanana kadar her zaman doğru cevabı "tanır".
  submitSignAnswer: (_a, questionId) => {
    const answer = questions.find((q) => q.id === questionId)!.answer;
    return delay({ selected: answer, correct: true, confidence: 0.94 }, 1200);
  },
};
