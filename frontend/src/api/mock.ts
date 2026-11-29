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
import { students as demoStudents } from "../../../data/seed/demo_texts.json";
import * as sfx from "./mockSuffixes";
import * as adapter from "./mockAdapt";

// Görsel: önce public/pictograms/ (Köprü sembolleri PNG; sembolü olmayan birkaç kelimede Noto Emoji SVG),
// yoksa ARASAAC sitesinden (backend DemoContent.Picto ile aynı).
const NOTO_PICTOS = new Set(["ates", "ilac", "para", "hediye"]);
const LOCAL_PICTOS = new Set(["aile", "al", "anne", "arkadas", "baba", "bak", "doktor", "eczane", "ev", "gece", "gel", "getir", "git", "gorevli", "gotur", "hafta", "hastane", "hasta", "hemsire", "kalem", "kitap", "kutuphane", "muayene", "mutlu", "odunc", "ogretmen", "okul", "pazar", "raf", "sabah", "sehir", "uyu", "ver", "park", "top", "kopek", "kedi", "elma", "ekmek", "otobus", "canta", "kos"]);
const ARASAAC_PICTOS: Record<string, number> = {
  "ateş": 5470, "ilaç": 30116, "para": 4630, "hediye": 3149,
};
const ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
const picto = (root: string) => {
  const ascii = root.toLocaleLowerCase("tr").replace(/[çğıöşü]/g, (c) => ASCII[c]);
  if (NOTO_PICTOS.has(ascii)) return `${import.meta.env.BASE_URL}pictograms/${ascii}.svg`;
  if (LOCAL_PICTOS.has(ascii)) return `${import.meta.env.BASE_URL}pictograms/${ascii}.png`;
  const id = ARASAAC_PICTOS[root];
  return id ? `https://static.arasaac.org/pictograms/${id}/${id}_300.png` : undefined;
};

export const SAMPLE_TITLE = "Ayşe hastanede";
export const SAMPLE_TEXT =
  "Ayşe bir gece çok hasta oldu. Ateşi yükseldi ve başı ağrıdı. Sabah babasıyla birlikte hastaneye gitti. Önce bir hemşire Ayşe'nin ateşine baktı. Sonra doktor onu dikkatle muayene etti ve ona bir ilaç verdi. Ayşe eve dönünce ilacını içti ve erken uyudu.";

// T.C. Aile ve Sosyal Hizmetler Bakanlığı, Güncel TİD Sözlüğü videoları (backend DemoContent.SignVideos ile aynı).
const SIGN_VIDEOS: Record<string, string> = {
  "hemşire": "1565/degiske/1565-01_cr_0.5.mp4", "muayene": "1181/degiske/1181-01_cr_0.5.mp4", "ateş": "0746/degiske/746-01_cr_0.5.mp4", "hastane": "0318/degiske/318-01_cr_0.5.mp4", "doktor": "0157/degiske/157-01_cr_0.5.mp4", "ilaç": "0889/degiske/889-01_cr_0.5.mp4", "hasta": "0054/degiske/54-01_cr_0.5.mp4", "baba": "0025/degiske/25-01_cr_0.5.mp4", "anne": "0038/degiske/38-01_cr_0.5.mp4", "git": "0005/degiske/05-01_cr_0.5.mp4", "ev": "0073/degiske/73-01_cr_0.5.mp4", "gece": "0733/degiske/733-01_cr_0.5.mp4", "sabah": "0282/degiske/282-01_cr_0.5.mp4", "uyu": "0284/degiske/284-01_cr_0.5.mp4", "bak": "0013/degiske/13-01_cr_0.5.mp4", "ver": "0018/degiske/18-01_cr_0.5.mp4", "gel": "0020/degiske/20-01_cr_0.5.mp4", "arkadaş": "0055/degiske/55-01_cr_0.5.mp4", "öğretmen": "0094/degiske/94-01_cr_0.5.mp4", "kitap": "0061/degiske/61-01_cr_0.5.mp4", "okul": "0041/degiske/41-01_cr_0.5.mp4", "kalem": "0782/degiske/782-01_cr_0.5.mp4", "aile": "0074/degiske/74-01_cr_0.5.mp4", "al": "0044/degiske/44-01_cr_0.5.mp4", "mutlu": "0237/degiske/237-01_cr_0.5.mp4", "iyi": "0033/degiske/33-01_cr_0.5.mp4", "para": "0045/degiske/45-01_cr_0.5.mp4", "hediye": "0515/degiske/515-01_cr_0.5.mp4", "pazar": "1264/degiske/1264-03_cr_0.5.mp4",
  // Yeni hikâyeler (ml/data/tid_sozluk.json)
  "park": "1365/degiske/1365-01_cr_0.5.mp4", "top": "0439/degiske/439-01_cr_0.5.mp4", "köpek": "1175/degiske/1175-01_cr_0.5.mp4", "kedi": "0644/degiske/644-01_cr_0.5.mp4", "elma": "1323/degiske/1323-01_cr_0.5.mp4", "ekmek": "0529/degiske/529-01_cr_0.5.mp4", "otobüs": "0181/degiske/181-01_cr_0.5.mp4", "koş": "0380/degiske/380-01_cr_0.5.mp4", "çanta": "0976/degiske/976-01_cr_0.5.mp4", "araba": "0043/degiske/43-01_cr_0.5.mp4", "dede": "0188/degiske/188-01_cr_0.5.mp4", "oyna": "0156/degiske/156-01_cr_0.5.mp4", "koy": "0056/degiske/56-02_cr_0.5.mp4", "dön": "0495/degiske/495-02_cr_0.5.mp4", "öde": "0178/degiske/178-01_cr_0.5.mp4", "getir": "0514/degiske/514-01_cr_0.5.mp4",
};
const video = (root: string) =>
  SIGN_VIDEOS[root] ? `https://tidsozluk.aile.gov.tr/vidz_proc/${SIGN_VIDEOS[root]}` : undefined;

const students: Student[] = [
  { id: "ali", name: "Ali", knownWordCount: 150 },
  { id: "ece", name: "Ece", knownWordCount: 400 },
  { id: "mert", name: "Mert", knownWordCount: 250 },
];

// Kök analizi sonucu (gerçekte ML servisindeki Zeyrek'ten gelir).
const lexicon: Record<string, Omit<Word, "surface" | "isNew">> = {
  ateşi: { root: "ateş", suffix: "-i", suffixMeaning: "onun" },
  babasıyla: { root: "baba", suffix: "-sıyla", suffixMeaning: "onunla birlikte" },
  hastaneye: { root: "hastane", suffix: "-ye", suffixMeaning: "bir yere doğru" },
  gitti: { root: "git", suffix: "-ti", suffixMeaning: "geçmişte oldu" },
  "ayşe'ye": { root: "ayşe", suffix: "-ye", suffixMeaning: "ona doğru" },
  baktı: { root: "bak", suffix: "-tı", suffixMeaning: "geçmişte oldu" },
  doktor: { root: "doktor" },
  verdi: { root: "ver", suffix: "-di", suffixMeaning: "geçmişte oldu" },
  eve: { root: "ev", suffix: "-e", suffixMeaning: "bir yere doğru" },
  uyudu: { root: "uyu", suffix: "-du", suffixMeaning: "geçmişte oldu" },
  // Parkta top oyunu
  arkadaşıyla: { root: "arkadaş", suffix: "-ıyla", suffixMeaning: "onunla birlikte" },
  arkadaşı: { root: "arkadaş", suffix: "-ı", suffixMeaning: "onun" },
  parka: { root: "park", suffix: "-a", suffixMeaning: "bir yere doğru" },
  parkta: { root: "park", suffix: "-ta", suffixMeaning: "bir yerin içinde" },
  topu: { root: "top", suffix: "-u", suffixMeaning: "o belli şeyi" },
  topa: { root: "top", suffix: "-a", suffixMeaning: "ona doğru" },
  topunu: { root: "top", suffix: "-unu", suffixMeaning: "onun o belli şeyini" },
  aldı: { root: "al", suffix: "-dı", suffixMeaning: "geçmişte oldu" },
  vurdu: { root: "vur", suffix: "-du", suffixMeaning: "geçmişte oldu" },
  koştu: { root: "koş", suffix: "-tu", suffixMeaning: "geçmişte oldu" },
  koştular: { root: "koş", suffix: "-tular", suffixMeaning: "geçmişte, onlar" },
  getirdi: { root: "getir", suffix: "-di", suffixMeaning: "geçmişte oldu" },
  köpeği: { root: "köpek", suffix: "-i", suffixMeaning: "o belli şeyi" },
  sevdi: { root: "sev", suffix: "-di", suffixMeaning: "geçmişte oldu" },
  oynadılar: { root: "oyna", suffix: "-dılar", suffixMeaning: "geçmişte, onlar" },
  // Pazarda alışveriş
  annesiyle: { root: "anne", suffix: "-siyle", suffixMeaning: "onunla birlikte" },
  annesi: { root: "anne", suffix: "-si", suffixMeaning: "onun" },
  pazara: { root: "pazar", suffix: "-a", suffixMeaning: "bir yere doğru" },
  pazarda: { root: "pazar", suffix: "-da", suffixMeaning: "bir yerin içinde" },
  elmaları: { root: "elma", suffix: "-ları", suffixMeaning: "birçok belli şeyi" },
  çantasına: { root: "çanta", suffix: "-sına", suffixMeaning: "onun içine doğru" },
  koydu: { root: "koy", suffix: "-du", suffixMeaning: "geçmişte oldu" },
  otobüsle: { root: "otobüs", suffix: "-le", suffixMeaning: "onu kullanarak" },
  döndüler: { root: "dön", suffix: "-düler", suffixMeaning: "geçmişte, onlar" },
  ödedi: { root: "öde", suffix: "-di", suffixMeaning: "geçmişte oldu" },
};

/** "*kelime" yeni kelimeyi işaretler. Noktalama kelimeye yapışık kalır. */
function words(sentence: string): Word[] {
  return sentence.split(/\s+/).map((token) => {
    const isNew = token.startsWith("*");
    const surface = isNew ? token.slice(1) : token;
    const key = surface.toLocaleLowerCase("tr").replace(/[.,!?]/g, "");
    const entry = lexicon[key] ?? { root: key };
    return { surface, isNew, ...entry, pictogramUrl: picto(entry.root), signVideoUrl: video(entry.root) };
  });
}

const option = (sign: string, label: string): AnswerOption => ({ sign, label, pictogramUrl: picto(label) });

const questions: Question[] = [
  {
    id: "q1",
    text: "Ayşe kiminle hastaneye gitti?",
    options: [option("baba", "baba"), option("anne", "anne"),
      option("arkadas", "arkadaş"), option("ogretmen", "öğretmen")],
    answer: "baba",
  },
  {
    id: "q2",
    text: "Doktor Ayşe'ye ne verdi?",
    options: [option("ilac", "ilaç"), option("kitap", "kitap"),
      option("para", "para"), option("hediye", "hediye")],
    answer: "ilac",
  },
];

function adapted(student: Student, sentence: string): AdaptedText {
  const w = words(sentence);
  return { student, words: w, questions, newWordRatio: w.filter((x) => x.isNew).length / w.length };
}

const adaptations: AdaptedText[] = [
  adapted(students[0],
    "Ayşe bir gece hasta oldu. Sabah babasıyla hastaneye gitti. Bir *hemşire Ayşe'ye baktı. Doktor onu *muayene etti ve ona bir ilaç verdi."),
  adapted(students[1],
    "Ayşe bir gece çok hasta oldu. *Ateşi yükseldi ve başı ağrıdı. Sabah babasıyla birlikte hastaneye gitti. Önce bir *hemşire Ayşe'nin ateşine baktı. Sonra doktor onu dikkatle *muayene etti ve ona bir ilaç verdi. Ayşe eve dönünce ilacını içti."),
  adapted(students[2],
    "Ayşe bir gece çok hasta oldu. *Ateşi vardı. Sabah babasıyla hastaneye gitti. Bir *hemşire Ayşe'ye baktı. Sonra doktor onu *muayene etti ve ona bir ilaç verdi. Ayşe eve gelip uyudu."),
];

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

const bayramQuestions: Question[] = [{
  id: "q1",
  text: "Dedesi Zeynep'e ne verdi?",
  options: [option("hediye", "hediye"), option("kitap", "kitap"), option("para", "para"), option("ev", "ev")],
  answer: "hediye",
}, {
  id: "q2",
  text: "Zeynep kime gitti?",
  options: [option("dede", "dede"), option("anne", "anne"), option("doktor", "doktor"), option("ogretmen", "öğretmen")],
  answer: "dede",
}];

/** Bir hikâyenin Ali, Ece ve Mert için yazılmış üç seviyesi; "*kelime" yeni kelime. */
function story(id: string, title: string, sentAgo: number, storyQuestions: Question[],
  versions: Record<"ali" | "ece" | "mert", string>): Assignment[] {
  return students.map((student) => {
    const w = words(versions[student.id as "ali" | "ece" | "mert"]);
    return {
      id: `assignment-${student.id}-${id}`,
      title,
      text: { student, words: w, questions: storyQuestions, newWordRatio: w.filter((x) => x.isNew).length / w.length },
      assignedAt: daysAgo(sentAgo),
      completed: false,
    };
  });
}

const parkStory = story("park", "Parkta top oyunu", 0.25, [
  { id: "q1", text: "Can nereye gitti?", answer: "park",
    options: [option("park", "park"), option("okul", "okul"), option("hastane", "hastane"), option("pazar", "pazar")] },
  { id: "q2", text: "Topu kim getirdi?", answer: "kopek",
    options: [option("kedi", "kedi"), option("kopek", "köpek"), option("baba", "baba"), option("ogretmen", "öğretmen")] },
], {
  ali: "Can arkadaşıyla *parka gitti. Can *topu aldı. Arkadaşı topa vurdu. Top uzağa gitti. Bir köpek topu getirdi. Can çok mutlu oldu.",
  mert: "Cumartesi sabahı Can arkadaşıyla *parka gitti. Can yeni *topunu yanına aldı. İki arkadaş çimenlerde koştular ve oynadılar. Arkadaşı topa çok sert vurdu. Top uzağa gitti. Küçük bir köpek topu ağzıyla getirdi. Can köpeği sevdi ve çok mutlu oldu.",
  ece: "Cumartesi sabahı Can en yakın arkadaşıyla mahalledeki *parka gitti. Can doğum gününde aldığı yeni *topunu da yanına aldı. İki arkadaş yeşil çimenlerde uzun uzun koştular ve oynadılar. Bir ara arkadaşı topa çok sert vurdu. Top ağaçların arasına, uzağa gitti. Tam o sırada küçük, kahverengi bir *köpek topu ağzıyla getirdi. Can köpeği sevdi ve gün boyu çok mutlu oldu.",
});

const marketStory = story("pazar", "Pazarda alışveriş", 2, [
  { id: "q1", text: "Annesi ne aldı?", answer: "elma",
    options: [option("elma", "elma"), option("ekmek", "ekmek"), option("kitap", "kitap"), option("top", "top")] },
  { id: "q2", text: "Eve neyle döndüler?", answer: "otobus",
    options: [option("araba", "araba"), option("otobus", "otobüs"), option("kos", "koş"), option("git", "git")] },
], {
  ali: "Zeynep annesiyle *pazara gitti. Annesi kırmızı *elma aldı. Zeynep ekmek aldı. Eve otobüsle döndüler.",
  mert: "Pazar sabahı Zeynep annesiyle *pazara gitti. Pazarda çok insan vardı. Annesi bir kilo kırmızı *elma aldı. Zeynep de sıcak bir ekmek aldı. Annesi parayı ödedi. Sonra eve otobüsle döndüler.",
  ece: "Pazar sabahı Zeynep annesiyle birlikte mahalledeki *pazara gitti. Pazarda çok insan ve renkli tezgâhlar vardı. Annesi bir kilo kırmızı *elma aldı ve elmaları çantasına koydu. Zeynep de fırından sıcak bir ekmek aldı. Annesi parayı ödedi. Çanta ağırdı, bu yüzden eve *otobüsle döndüler.",
});

const assignments: Assignment[] = [
  ...parkStory,
  ...marketStory,
  ...adaptations.map((a) => ({
    id: `assignment-${a.student.id}`,
    title: SAMPLE_TITLE,
    text: a,
    assignedAt: daysAgo(1),
    completed: false,
  })),
  // Geçen hafta gönderilip bitirilmiş ödev (backend DemoSeed ile aynı başlık ve sonuçlar)
  ...students.map((student, i) => {
    const w = words("Bayramda Zeynep dedesine gitti. Dedesi ona bir *hediye verdi. Zeynep çok mutlu oldu.");
    return {
      id: `assignment-${student.id}-text-0`,
      title: "Bayram ziyareti",
      text: { student, words: w, questions: bayramQuestions, newWordRatio: w.filter((x) => x.isNew).length / w.length },
      assignedAt: daysAgo(6),
      completed: true,
      comprehension: [0.5, 1, 1][i],
    };
  }),
];

/** Sahte uyarlamada kök bulmak için: TİD videosu ya da sözlük girdisi olan bütün kökler */
const mockRoots = [...new Set([...Object.keys(SIGN_VIDEOS), ...Object.values(lexicon).map((e) => e.root),
  "kedi", "süt", "bahçe", "küçük", "büyük", "akşam", "sabah", "okul", "ev", "top"])];

/** Hazır ödevler ve öğretmenin bu tarayıcıda gönderdiği ödevler */
const allAssignments = () => {
  adapter.ensurePreset(students, { roots: mockRoots, picto, video, asset });
  return [...adapter.publishedAssignments(), ...assignments];
};

/** Sorular ödevin kendi metninden: her hikâyenin q1/q2'si farklı. */
const questionOf = (assignmentId: string, questionId: string) =>
  allAssignments().find((a) => a.id === assignmentId)?.text.questions.find((q) => q.id === questionId);

const overview: StudentSummary[] = [
  { student: students[0], activity: { kind: "reading", title: SAMPLE_TITLE },
    lastComprehension: 0.5, struggleWord: "hemşire", learnedThisWeek: 3, level: 3, streakDays: 2 },
  { student: students[1], activity: { kind: "done", title: SAMPLE_TITLE },
    lastComprehension: 1, struggleWord: "pazar", learnedThisWeek: 6, level: 6, streakDays: 4 },
  { student: students[2], activity: { kind: "answering", title: SAMPLE_TITLE, question: 1, total: 2 },
    lastComprehension: 0.75, struggleWord: "ateş", learnedThisWeek: 4, level: 4, streakDays: 1 },
];

/** Depo içi resim adresi ("/pictograms/x.png") Pages alt yolunda da çalışsın. */
export const asset = (url?: string | null) =>
  url?.startsWith("/") ? `${import.meta.env.BASE_URL}${url.slice(1)}` : url ?? undefined;

// Öğrenci kelime haritaları: data/seed/demo_texts.json (backend DemoSeed ile aynı kaynak).
// Hepsi tanıma modelinin bildiği kelimeler (sign dolu): TİD pratik ve Yakala oyunu bunlarla çalışır.
const wordMaps: Record<string, WordMastery[]> = Object.fromEntries(
  Object.entries(demoStudents).map(([id, s]) => [id, s.words.map((w) => ({
    root: w.root,
    status: w.status as WordStatus,
    sign: w.sign,
    pictogramUrl: picto(w.root) ?? asset(w.pictogram_url),
    signVideoUrl: w.sign_video_url ?? video(w.root),
  }))]),
);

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
  adaptText: (req) => run(() => adapter.adapt(req, students, { roots: mockRoots, picto, video, asset }), 1200),
  getAdaptation: (textId) => delay(adapter.findResult(textId) ?? lastAdaptation()),
  publishAdaptation: (textId) => run(() => adapter.publish(textId), 300),
  getAssignments: (studentId) => delay(allAssignments()
    .filter((a) => a.text.student.id === studentId)
    .sort((a, b) => Number(a.completed) - Number(b.completed) || b.assignedAt.localeCompare(a.assignedAt))),
  getAssignment: async (assignmentId) => {
    const a = allAssignments().find((x) => x.id === assignmentId);
    if (!a) throw new Error(`Assignment not found: ${assignmentId}`);
    return delay(a);
  },
  getWords: (studentId) => delay(wordMaps[studentId] ?? []),
  // Sahte tanıma: hedef kelimeyi her zaman tanır
  // Sahte tanıma: çoğunlukla doğru, bazen yanlış (oyunda kaçırma da görülsün)
  practiceSign: (_s, root) => {
    const correct = Math.random() < 0.8;
    return delay({ recognized: correct ? toSign(root) : "kalem", correct, confidence: correct ? 0.91 : 0.4 }, 600);
  },
  getProgress: (studentId) =>
    delay({ learnedThisWeek: wordMaps[studentId].filter((w) => w.status === "learned").slice(0, 5) }),
  reportWordTap: () => delay(undefined, 50),
  submitAnswer: (assignmentId, questionId, selected) =>
    delay({ selected, correct: questionOf(assignmentId, questionId)?.answer === selected }, 400),
  // Sahte tanıma: ML servisi bağlanana kadar her zaman doğru cevabı "tanır".
  submitSignAnswer: (assignmentId, questionId) => {
    const answer = questionOf(assignmentId, questionId)!.answer;
    return delay({ selected: answer, correct: true, confidence: 0.94 }, 700);
  },

  // Ek Köprüsü: backend kurallarının tarayıcı kopyası (mockSuffixes.ts), içerik data/seed/ dosyalarından
  getSuffixes: () => run(() => sfx.getSuffixes()),
  updateBridge: (code, bridge) => run(() => sfx.updateBridge(code, bridge)),
  getStudentSuffixes: (studentId) => run(() => sfx.getStudentSuffixes(studentId)),
  unlockSuffix: (studentId, code) => run(() => sfx.unlockSuffix(studentId, code)),
  introduceSuffix: (studentId, code) => run(() => sfx.introduceSuffix(studentId, code)),
  reorderSuffixes: (studentId, codes) => run(() => sfx.reorderSuffixes(studentId, codes)),
  generateSuffixExercise: (studentId, type, code) => run(() => sfx.generateExercise(studentId, type, code)),
  answerSuffixExercise: (exerciseId, answer) => run(() => sfx.answerExercise(exerciseId, answer), 500),
  recognizeSuffixSigns: (exerciseId) => run(() => sfx.recognizeSigns(exerciseId), 1500),
  getSuffixReport: (studentId) => run(() => sfx.getSuffixReport(studentId)),
  getClassSuffixReport: () => run(() => sfx.getClassSuffixReport()),
};

/** Senkron sahte işlemi gecikmeli Promise'e çevirir; hata fırlatırsa Promise reddedilir. */
function run<T>(fn: () => T, ms?: number): Promise<T> {
  try {
    return delay(fn(), ms);
  } catch (err) {
    return Promise.reject(err);
  }
}

