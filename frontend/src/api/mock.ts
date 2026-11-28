// Backend ve ML servisi hazır olana kadar kullanılan sahte veri.
// Demo senaryosu: aynı metin Ali, Ece ve Mert için farklı uyarlanır.

import type { Api } from "./index";
import type {
  AdaptedText,
  AnswerOption,
  Badge,
  Rewards,
  Assignment,
  Question,
  Student,
  StudentDetail,
  StudentSummary,
  Word,
  WordMastery,
  WordStatus,
} from "./types";

// Somut nesneler Google Noto Emoji (SVG), fiiller ve özel kavramlar ARASAAC (PNG).
const NOTO = new Set(["kitap", "ev", "okul", "kalem", "anne", "ogretmen", "doktor", "arkadas", "sehir", "hafta", "mutlu", "pazar", "eczane"]);
const picto = (name: string) => `/pictograms/${name}.${NOTO.has(name) ? "svg" : "png"}`;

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
  annesiyle: { root: "anne", suffix: "-siyle", suffixMeaning: "onunla birlikte", pictogramUrl: picto("anne") },
  kütüphaneye: { root: "kütüphane", suffix: "-ye", suffixMeaning: "bir yere doğru", pictogramUrl: picto("kutuphane") },
  görevliden: { root: "görevli", suffix: "-den", suffixMeaning: "birinden, bir yerden", pictogramUrl: picto("gorevli") },
  raflardaki: { root: "raf", suffix: "-lardaki", suffixMeaning: "birçok rafın üstündeki", pictogramUrl: picto("raf") },
  kitap: { root: "kitap", pictogramUrl: picto("kitap") },
  kitaplara: { root: "kitap", suffix: "-lara", suffixMeaning: "birçok kitaba doğru", pictogramUrl: picto("kitap") },
  kitapları: { root: "kitap", suffix: "-ları", suffixMeaning: "birçok kitabı", pictogramUrl: picto("kitap") },
  gitti: { root: "git", suffix: "-ti", suffixMeaning: "geçmişte oldu", pictogramUrl: picto("git") },
  aldı: { root: "al", suffix: "-dı", suffixMeaning: "geçmişte oldu", pictogramUrl: picto("al") },
  eve: { root: "ev", suffix: "-e", suffixMeaning: "bir yere doğru", pictogramUrl: picto("ev") },
  şehirdeki: { root: "şehir", suffix: "-deki", suffixMeaning: "onun içindeki", pictogramUrl: picto("sehir") },
  baktı: { root: "bak", suffix: "-tı", suffixMeaning: "geçmişte oldu", pictogramUrl: picto("bak") },
  ödünç: { root: "ödünç", pictogramUrl: picto("odunc") },
  hafta: { root: "hafta", pictogramUrl: picto("hafta") },
  getirecek: { root: "getir", suffix: "-ecek", suffixMeaning: "gelecekte olacak", pictogramUrl: picto("getir") },
  götürdü: { root: "götür", suffix: "-dü", suffixMeaning: "geçmişte oldu", pictogramUrl: picto("gotur") },
  mutluydu: { root: "mutlu", suffix: "-ydu", suffixMeaning: "geçmişte öyleydi", pictogramUrl: picto("mutlu") },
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
    lastComprehension: 0.5, struggleWord: "pazar", learnedThisWeek: 3, level: 3, streakDays: 2 },
  { student: students[1], activity: { kind: "done", title: SAMPLE_TITLE },
    lastComprehension: 1, struggleWord: "görevli", learnedThisWeek: 6, level: 6, streakDays: 4 },
  { student: students[2], activity: { kind: "answering", title: SAMPLE_TITLE, question: 1, total: 2 },
    lastComprehension: 0.75, struggleWord: "kütüphane", learnedThisWeek: 4, level: 4, streakDays: 1 },
];

const m = (root: string, status: WordStatus, pictogram?: string): WordMastery => ({
  root, status, pictogramUrl: pictogram ? picto(pictogram) : undefined,
});

const wordMaps: Record<string, WordMastery[]> = {
  ali: [m("kitap", "learned", "kitap"), m("ev", "learned", "ev"), m("okul", "learned", "okul"),
    m("anne", "learned", "anne"), m("git", "learned", "git"), m("al", "learning", "al"),
    m("kalem", "learned", "kalem"), m("aile", "learning", "aile"), m("pazar", "unknown", "pazar"),
    m("kütüphane", "unknown", "kutuphane"), m("öğretmen", "learned", "ogretmen"), m("arkadaş", "learning", "arkadas")],
  ece: [m("kitap", "learned", "kitap"), m("aile", "learned", "aile"), m("raf", "learned", "raf"),
    m("kütüphane", "learning", "kutuphane"), m("görevli", "learning", "gorevli"), m("ödünç", "learned", "odunc"),
    m("şehir", "learned", "sehir"), m("hafta", "learned", "hafta"), m("doktor", "learned", "doktor"),
    m("arkadaş", "learned", "arkadas"), m("pazar", "learned", "pazar"), m("eczane", "unknown", "eczane")],
  mert: [m("kitap", "learned", "kitap"), m("ev", "learned", "ev"), m("aile", "learned", "aile"),
    m("git", "learned", "git"), m("al", "learned", "al"), m("kütüphane", "unknown", "kutuphane"),
    m("görevli", "unknown", "gorevli"), m("raf", "learning", "raf"), m("okul", "learned", "okul"),
    m("öğretmen", "learning", "ogretmen"), m("mutlu", "learned", "mutlu"), m("hafta", "learning", "hafta")],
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

// ---- Giriş: demo hesapları (backend'deki DemoSeed ile aynı) ----

export const DEMO_ACCOUNTS = [
  { username: "ogretmen", password: "kopru123", name: "Öğretmen", role: "teacher" as const },
  { username: "ali", password: "ali123", name: "Ali", role: "student" as const, studentId: "ali" },
  { username: "ece", password: "ece123", name: "Ece", role: "student" as const, studentId: "ece" },
  { username: "mert", password: "mert123", name: "Mert", role: "student" as const, studentId: "mert" },
];

// ---- Oyunlaştırma (backend'deki BadgeCatalog ve XpRules ile aynı) ----

const BADGES: Omit<Badge, "earned" | "earnedOn">[] = [
  { id: "ilk-adim", title: "İlk adım", description: "İlk puanını kazandın" },
  { id: "kelime-5", title: "5 kelime", description: "5 kelime öğrendin" },
  { id: "kelime-10", title: "10 kelime", description: "10 kelime öğrendin" },
  { id: "seri-3", title: "3 gün seri", description: "3 gün üst üste çalıştın" },
  { id: "kusursuz", title: "Kusursuz", description: "Bir ödevde bütün soruları ilk denemede bildin" },
  { id: "oyun-100", title: "Yakalama ustası", description: "Yakala oyununda 100 puan yaptın" },
  { id: "isaret-10", title: "İşaret ustası", description: "10 işareti doğru yaptın" },
];

interface MockProgress { xp: number; streakDays: number; bestGameScore: number; earned: Record<string, string> }
const progress: Record<string, MockProgress> = {
  ali: { xp: 240, streakDays: 2, bestGameScore: 60, earned: { "ilk-adim": "2026-11-17" } },
  ece: { xp: 520, streakDays: 4, bestGameScore: 120,
    earned: { "ilk-adim": "2026-11-10", "kelime-5": "2026-11-20", "seri-3": "2026-11-26", "kusursuz": "2026-11-21", "oyun-100": "2026-11-25", "isaret-10": "2026-11-27" } },
  mert: { xp: 310, streakDays: 1, bestGameScore: 80, earned: { "ilk-adim": "2026-11-19", "kelime-5": "2026-11-25" } },
};

function rewardsOf(studentId: string): Rewards {
  const p = progress[studentId];
  return {
    xp: p.xp,
    level: Math.floor(p.xp / 100) + 1,
    levelXp: p.xp % 100,
    levelGoal: 100,
    streakDays: p.streakDays,
    bestGameScore: p.bestGameScore,
    badges: BADGES.map((b) => ({ ...b, earned: !!p.earned[b.id], earnedOn: p.earned[b.id] })),
  };
}

const today = () => new Date().toISOString().slice(0, 10);

export const mockApi: Api = {
  login: async (username, password) => {
    const acc = DEMO_ACCOUNTS.find((a) => a.username === username.trim().toLocaleLowerCase("tr") && a.password === password);
    if (!acc) {
      await delay(null, 400);
      throw new Error("401 Kullanıcı adı ya da şifre yanlış.");
    }
    return delay({ token: `demo-${acc.username}`, role: acc.role, name: acc.name, studentId: "studentId" in acc ? acc.studentId : undefined }, 400);
  },
  getRewards: (studentId) => delay(rewardsOf(studentId)),
  recordGame: (studentId, { score }) => {
    const p = progress[studentId];
    const before = rewardsOf(studentId);
    p.bestGameScore = Math.max(p.bestGameScore, score);
    p.xp += Math.floor(score / 5);
    if (score >= 100 && !p.earned["oyun-100"]) p.earned["oyun-100"] = today();
    const after = rewardsOf(studentId);
    const newBadges = after.badges.filter((b) => b.earned && !before.badges.find((x) => x.id === b.id)?.earned);
    return delay({ xpGained: after.xp - before.xp, newBadges, rewards: after }, 500);
  },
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
  // Sahte tanıma: çoğunlukla doğru, bazen yanlış (oyunda kaçırma da görülsün)
  practiceSign: (_s, root) => {
    const correct = Math.random() < 0.8;
    return delay({ recognized: correct ? toSign(root) : "kalem", correct, confidence: correct ? 0.91 : 0.4 }, 900);
  },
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
