// Ek Köprüsü sahte verisi: backend'in SuffixService / SuffixExerciseService / StudentSuffixState kurallarının
// tarayıcıdaki kopyası. İçerik backend ile aynı dosyalardan: data/seed/suffixes.json ve suffix_exercises.json.
// Sadece mock modunda (GitHub Pages demosu) kullanılır. Durum sayfa yenilenince başa döner.
import { suffixes as suffixFile } from "../../../data/seed/suffixes.json";
import bankFile from "../../../data/seed/suffix_exercises.json";
import type {
  ClassSuffixRow,
  ExerciseOption,
  RecognizedSign,
  StudentSuffix,
  Suffix,
  SuffixActivity,
  SuffixAnswer,
  SuffixAnswerResult,
  SuffixErrorType,
  SuffixExercise,
  SuffixReport,
  SuffixSlotResult,
  SuffixStatus,
  TidBridge,
} from "./suffixTypes";

type BankOption = { surface: string; suffix: string; code: string; errorType: string };
type MeaningItem = { id: string; code: string; before: string; root: string; after: string; options: BankOption[]; pictogramUrl: string | null };
type HarmonyItem = { id: string; code: string; root: string; options: BankOption[]; pictogramUrl: string | null };
type ProductionToken = {
  root: string; gloss: string; sign: string | null; surface: string;
  expected: { code: string; suffix: string } | null; hint: string | null; isTime: boolean; pictogramUrl: string | null;
};
type ProductionItem = {
  id: string; turkish: string; tidGloss: string[]; codes: string[]; timeIndex: number | null; verbIndex: number;
  tokens: ProductionToken[]; palette: { id: string; suffix: string; code: string }[];
};

const bank = bankFile as unknown as { meaning: MeaningItem[]; harmony: HarmonyItem[]; production: ProductionItem[] };

/** Depo içi resim adresi Pages alt yolunda da çalışsın. */
const asset = (url: string | null) => (url?.startsWith("/") ? `${import.meta.env.BASE_URL}${url.slice(1)}` : url);

const inventory: Suffix[] = suffixFile.map((s) => {
  const exercises: SuffixActivity[] = [];
  if (bank.meaning.some((m) => m.code === s.code)) exercises.push("meaning");
  if (bank.harmony.some((m) => m.code === s.code)) exercises.push("harmony");
  if (bank.production.some((p) => p.codes.includes(s.code))) exercises.push("production");
  return {
    code: s.code, category: s.category as Suffix["category"], label: s.label, childLabel: s.childLabel,
    question: s.question, allomorphs: s.allomorphs, level: s.level, prerequisites: s.prerequisites,
    contrastSet: s.contrastSet, bridge: s.tidBridge as TidBridge, exercises,
  };
});
const byCode = new Map(inventory.map((s) => [s.code, s]));

/** "Yönelme hâli" → "yönelme", "Çoğul eki" → "çoğul" (backend Suffix.ShortName) */
const shortName = (code: string) => {
  let s = byCode.get(code)!.label.split(" (")[0].toLocaleLowerCase("tr");
  for (const end of [" hâli", " eki"]) if (s.endsWith(end)) s = s.slice(0, -end.length);
  return s;
};

// ---- Öğrencinin ek durumu (StudentSuffixState) ----

const MIN = 0.05, MAX = 0.95, INITIAL = 0.3, MASTERY = 0.8, RECENT = 5, RELAPSE = 2, MAX_PRACTICING = 2;

interface State {
  code: string;
  status: SuffixStatus;
  pFunction: number;
  pForm: number;
  attempts: number;
  order: number;
  unlocked: boolean;
  errorCounts: Partial<Record<SuffixErrorType, number>>;
  productionCorrect: boolean;
  recent: boolean[];
}

interface Attempt { code: string; error: SuffixErrorType }

const names: Record<string, string> = { ali: "Ali", ece: "Ece", mert: "Mert" };
const knownCounts: Record<string, number> = { ali: 150, ece: 400, mert: 250 };

type Profile = [code: string, status: SuffixStatus, pFunction: number, pForm: number, history: [SuffixErrorType, number][]];

// Backend DemoSeed.SeedSuffixes ile aynı profiller
const profiles: Record<string, Profile[]> = {
  ece: [["PL", "mastered", 0.9, 0.9, [["correct", 6]]], ["DAT", "practicing", 0.85, 0.55, [["correct", 5], ["wrongForm", 2]]],
    ["LOC", "introduced", 0.5, 0.5, []], ["PAST", "practicing", 0.7, 0.8, [["correct", 4], ["omission", 1]]]],
  ali: [["PL", "practicing", 0.55, 0.6, [["correct", 3], ["wrongForm", 1]]], ["PAST", "practicing", 0.3, 0.6, [["correct", 2], ["omission", 5]]]],
  mert: [["PL", "mastered", 0.9, 0.85, [["correct", 6]]], ["DAT", "mastered", 0.85, 0.85, [["correct", 6]]],
    ["LOC", "practicing", 0.55, 0.7, [["correct", 2], ["wrongFunction", 3]]], ["PAST", "practicing", 0.65, 0.8, [["correct", 3], ["omission", 1]]]],
};

const states: Record<string, State[]> = {};
const attempts: Record<string, Attempt[]> = {};

function seed(studentId: string) {
  // EnsureSuffixStates: seviye sırasıyla, 1. seviye ekler tanışılmış, diğerleri kilitli
  const list: State[] = [...inventory].sort((a, b) => a.level - b.level).map((s, order) => ({
    code: s.code, status: s.level === 1 ? "introduced" : "locked", pFunction: INITIAL, pForm: INITIAL,
    attempts: 0, order, unlocked: s.level === 1, errorCounts: {}, productionCorrect: false, recent: [],
  }));
  const log: Attempt[] = [];
  for (const [code, status, pFunction, pForm, history] of profiles[studentId] ?? []) {
    const st = list.find((x) => x.code === code)!;
    Object.assign(st, { status, pFunction, pForm, unlocked: status !== "locked", productionCorrect: status === "mastered" });
    for (const [error, count] of history) {
      for (let i = 0; i < count; i++) {
        st.attempts++;
        st.errorCounts[error] = (st.errorCounts[error] ?? 0) + 1;
        st.recent = [...st.recent, error === "correct"].slice(-RECENT);
        log.push({ code, error });
      }
    }
  }
  states[studentId] = list;
  attempts[studentId] = log;
}

function load(studentId: string): State[] {
  if (!states[studentId]) seed(studentId);
  return states[studentId];
}

const stateOf = (studentId: string, code: string) => load(studentId).find((s) => s.code === code)!;

const toDto = (s: State): StudentSuffix => ({
  code: s.code, status: s.status, pFunction: s.pFunction, pForm: s.pForm, attempts: s.attempts, order: s.order,
  unlocked: s.unlocked, errorCounts: { ...s.errorCounts },
});

const ordered = (studentId: string) => [...load(studentId)].sort((a, b) => a.order - b.order).map(toDto);

const clamp = (p: number) => Math.round(Math.min(MAX, Math.max(MIN, p)) * 1000) / 1000;

/** StudentSuffixState.Apply ve Student.RecordSuffixAttempt */
function record(studentId: string, code: string, activity: SuffixActivity, error: SuffixErrorType) {
  const list = load(studentId);
  const st = stateOf(studentId, code);
  if (!st.unlocked) return;
  const wasMastered = st.status === "mastered";
  const canStart = (st.status !== "introduced" && st.status !== "locked")
    || list.filter((s) => s.status === "practicing").length < MAX_PRACTICING;

  st.attempts++;
  st.errorCounts[error] = (st.errorCounts[error] ?? 0) + 1;
  if (error === "correct") {
    if (activity === "meaning") st.pFunction += 0.10;
    else if (activity === "harmony") st.pForm += 0.10;
    else { st.pFunction += 0.15; st.pForm += 0.10; st.productionCorrect = true; }
  } else if (error === "omission") st.pFunction -= 0.20;
  else if (error === "wrongFunction") st.pFunction -= 0.15;
  else if (error === "wrongForm") st.pForm -= 0.15;
  else st.pFunction -= 0.05;
  st.pFunction = clamp(st.pFunction);
  st.pForm = clamp(st.pForm);
  st.recent = [...st.recent, error === "correct"].slice(-RECENT);

  if (st.status === "locked") st.status = "introduced";
  if (st.status === "introduced" && canStart) st.status = "practicing";
  if (st.status === "practicing" && st.pFunction >= MASTERY && st.pForm >= MASTERY && st.productionCorrect) st.status = "mastered";
  else if (st.status === "mastered" && st.recent.filter((r) => !r).length >= RELAPSE) st.status = "practicing";
  attempts[studentId].push({ code, error });

  // Öğrenilen ek, önkoşulu tamamlanan ekleri açar
  if (!wasMastered && st.status === "mastered") {
    const mastered = new Set(list.filter((s) => s.status === "mastered").map((s) => s.code));
    for (const s of inventory) {
      if (s.prerequisites.every((p) => mastered.has(p))) {
        const other = list.find((x) => x.code === s.code);
        if (other) other.unlocked = true;
      }
    }
  }
}

// ---- Alıştırmalar (SuffixExerciseService) ----

interface Exercise { id: string; studentId: string; type: SuffixActivity; itemId: string; code: string | null }

const exercises = new Map<string, Exercise>();
const generated: Record<string, number> = {};
let nextId = 1;

const options = (opts: BankOption[]): ExerciseOption[] =>
  opts.map((o, i) => ({ id: `o${i}`, surface: o.surface, suffix: o.suffix, code: o.code }));

const parseError = (s: string): SuffixErrorType =>
  ({ CORRECT: "correct", OMISSION: "omission", WRONG_FUNCTION: "wrongFunction", WRONG_FORM: "wrongForm", EXTRA: "extra" } as const)[
    s as "CORRECT"] ?? "correct";

function pickCode(studentId: string, requested: string | undefined, available: string[]) {
  if (requested) {
    if (!available.includes(requested)) throw new Error(`422 ${requested} eki için bu alıştırma yok.`);
    return requested;
  }
  const code = [...load(studentId)]
    .filter((s) => available.includes(s.code) && (s.status === "practicing" || s.status === "introduced"))
    .sort((a, b) => (a.status === "practicing" ? 0 : 1) - (b.status === "practicing" ? 0 : 1) || a.order - b.order)[0]?.code;
  if (!code) throw new Error("422 Çalışılacak ek yok. Öğretmen yeni bir ek açabilir.");
  return code;
}

export function generateExercise(studentId: string, type: SuffixActivity, suffixCode?: string): SuffixExercise {
  const key = `${studentId}:${type}`;
  const previous = generated[key] ?? 0;
  generated[key] = previous + 1;
  const id = `sx-mock-${nextId++}`;

  if (type === "meaning" || type === "harmony") {
    const pool: (MeaningItem | HarmonyItem)[] = type === "meaning" ? bank.meaning : bank.harmony;
    const code = pickCode(studentId, suffixCode, pool.map((m) => m.code));
    const items = pool.filter((m) => m.code === code);
    const item = items[previous % items.length];
    exercises.set(id, { id, studentId, type, itemId: item.id, code });
    const opts = options(item.options);
    if (type === "harmony" && previous % 2 === 1) opts.reverse();
    const base = { id, type, code, root: item.root, options: opts, pictogramUrl: asset(item.pictogramUrl) };
    return type === "meaning"
      ? { ...base, before: (item as MeaningItem).before, after: (item as MeaningItem).after }
      : base;
  }

  if (type === "production") {
    const list = load(studentId);
    const status = (c: string) => list.find((s) => s.code === c)?.status;
    const item = bank.production
      .filter((p) => p.codes.every((c) => status(c) && status(c) !== "locked"))
      .filter((p) => !suffixCode || p.codes.includes(suffixCode))
      .sort((a, b) => b.codes.filter((c) => status(c) === "practicing").length - a.codes.filter((c) => status(c) === "practicing").length)[0];
    if (!item) throw new Error("422 Bu öğrencinin eklerine uygun bir cümle yok.");
    exercises.set(id, { id, studentId, type, itemId: item.id, code: null });
    return {
      id, type, code: null, tidGloss: item.tidGloss, timeIndex: item.timeIndex, verbIndex: item.verbIndex,
      tokens: item.tokens.map((t, index) => ({
        index, root: t.root, gloss: t.gloss, sign: t.sign, pictogramUrl: asset(t.pictogramUrl), isTime: t.isTime,
      })),
      palette: item.palette,
    };
  }
  throw new Error(`422 Bu alıştırma türü henüz yok: ${type}`);
}

function choiceResult(exercise: Exercise, opts: BankOption[], answer: SuffixAnswer): SuffixSlotResult[] {
  const index = Number(answer.optionId?.slice(1));
  const chosen = opts[index];
  if (!chosen) throw new Error("422 Bir seçenek seç.");
  const correct = opts.find((o) => o.errorType === "CORRECT")!;
  return [{ expectedCode: exercise.code, givenCode: chosen.code, expectedWord: correct.surface, givenWord: chosen.surface, errorType: parseError(chosen.errorType) }];
}

function productionResults(item: ProductionItem, answer: SuffixAnswer): SuffixSlotResult[] {
  const placements = answer.placements ?? {};
  const results: SuffixSlotResult[] = [];
  item.tokens.forEach((token, i) => {
    const chipId = placements[String(i)];
    const chip = chipId ? item.palette.find((c) => c.id === chipId) ?? null : null;
    const expected = token.expected;
    if (!expected && !chip) return;
    const error: SuffixErrorType = !expected ? "extra" : !chip ? "omission"
      : chip.code !== expected.code ? "wrongFunction" : chip.suffix !== expected.suffix ? "wrongForm" : "correct";
    const given = !chip ? token.root : error === "correct" ? token.surface : token.root + chip.suffix;
    results.push({
      tokenIndex: i, expectedCode: expected?.code ?? null, givenCode: chip?.code ?? null, expectedWord: token.surface,
      givenWord: given, errorType: error, hint: error === "correct" ? null : token.hint,
    });
  });
  return results;
}

export function answerExercise(exerciseId: string, answer: SuffixAnswer): SuffixAnswerResult {
  const exercise = exercises.get(exerciseId);
  if (!exercise) throw new Error(`404 Alıştırma bulunamadı: ${exerciseId}`);
  const production = exercise.type === "production" ? bank.production.find((p) => p.id === exercise.itemId)! : null;
  const results = exercise.type === "meaning"
    ? choiceResult(exercise, bank.meaning.find((m) => m.id === exercise.itemId)!.options, answer)
    : exercise.type === "harmony"
      ? choiceResult(exercise, bank.harmony.find((m) => m.id === exercise.itemId)!.options, answer)
      : productionResults(production!, answer);

  for (const r of results) {
    const code = r.expectedCode ?? r.givenCode;
    if (code && stateOf(exercise.studentId, code)?.unlocked) record(exercise.studentId, code, exercise.type, r.errorType);
  }
  const correct = results.every((r) => r.errorType === "correct");
  return {
    correct, results, states: ordered(exercise.studentId),
    turkish: correct ? production?.turkish ?? null : null, tidGloss: production?.tidGloss ?? null,
  };
}

/** Sahte işaret dizisi tanıma: kamera kaydı her zaman beklenen işaretleri "tanır". */
export function recognizeSigns(exerciseId: string): { signs: RecognizedSign[] } {
  const exercise = exercises.get(exerciseId);
  const item = exercise && bank.production.find((p) => p.id === exercise.itemId);
  if (!item) throw new Error("422 Bu alıştırmada işaret dizisi yok.");
  return { signs: item.tokens.map((t, index) => ({ index, sign: t.sign ?? t.root, matches: true, confidence: 0.9 })) };
}

// ---- Öğretmen ve öğrenci uçları (SuffixService) ----

export const getSuffixes = () => inventory;
export const getStudentSuffixes = (studentId: string) => ordered(studentId);

export function unlockSuffix(studentId: string, code: string) {
  stateOf(studentId, code).unlocked = true;
  return ordered(studentId);
}

export function introduceSuffix(studentId: string, code: string): StudentSuffix {
  const st = stateOf(studentId, code);
  if (!st.unlocked) throw new Error(`422 ${code} eki henüz açılmadı.`);
  if (st.status === "locked") st.status = "introduced";
  return toDto(st);
}

export function reorderSuffixes(studentId: string, codes: string[]) {
  const list = load(studentId);
  const rest = list.filter((s) => !codes.includes(s.code)).sort((a, b) => a.order - b.order);
  [...codes.map((c) => list.find((s) => s.code === c)!).filter(Boolean), ...rest].forEach((s, i) => { s.order = i; });
  return ordered(studentId);
}

export function updateBridge(code: string, bridge: TidBridge): Suffix {
  const s = byCode.get(code);
  if (!s) throw new Error(`404 Ek bulunamadı: ${code}`);
  s.bridge = bridge;
  return s;
}

const isStruggling = (s: State) => s.status === "practicing" && Math.min(s.pFunction, s.pForm) < 0.5;

function summary(studentId: string): string {
  const name = names[studentId] ?? studentId;
  const list = load(studentId);
  const active = list.filter((s) => s.status === "practicing" || s.status === "mastered");
  const formGap = active.filter((s) => s.pFunction >= 0.7 && s.pForm < 0.6).sort((a, b) => a.pForm - b.pForm)[0];
  const functionGap = active.filter((s) => s.status === "practicing" && s.pFunction < 0.5).sort((a, b) => a.pFunction - b.pFunction)[0];
  const progressing = active.find((s) => s.status === "practicing" && s.pFunction >= 0.6 && s.pForm >= 0.6);
  const mastered = list.filter((s) => s.status === "mastered");
  const parts: string[] = [];
  if (formGap) parts.push(`${name} ${shortName(formGap.code)} ekinin anlamını biliyor, ünlü uyumunda zorlanıyor.`);
  else if (functionGap) parts.push(`${name} ${shortName(functionGap.code)} ekinin ne zaman kullanıldığını henüz oturtmadı.`);
  else if (progressing) parts.push(`${name} ${shortName(progressing.code)} ekinde ilerliyor: anlamı ve yazılışı oturuyor.`);
  else if (mastered.length) parts.push(`${name} ${mastered.map((s) => shortName(s.code)).join(", ")} eklerini öğrendi.`);
  else parts.push(`${name} eklerle yeni tanışıyor.`);

  const order: SuffixErrorType[] = ["omission", "wrongFunction", "wrongForm", "extra"];
  const counts = new Map<string, { code: string; error: SuffixErrorType; n: number }>();
  for (const a of attempts[studentId]) {
    if (a.error === "correct") continue;
    const k = `${a.error}:${a.code}`;
    counts.set(k, { code: a.code, error: a.error, n: (counts.get(k)?.n ?? 0) + 1 });
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n || order.indexOf(a.error) - order.indexOf(b.error))[0];
  if (top) {
    const n = shortName(top.code);
    parts.push("En sık hatası: " + ({
      omission: `${n} ekini düşürmek.`,
      wrongFunction: `${n} eki yerine başka bir ek kullanmak.`,
      wrongForm: `${n} ekinde yanlış varyant seçmek.`,
      extra: `gerekmeyen yere ${n} eki eklemek.`,
      correct: "",
    })[top.error]);
  }
  return parts.join(" ");
}

function goal(studentId: string): string | null {
  const weakest = load(studentId).filter((s) => s.status === "practicing")
    .sort((a, b) => Math.min(a.pFunction, a.pForm) - Math.min(b.pFunction, b.pForm))[0];
  if (!weakest) return null;
  const n = shortName(weakest.code);
  return weakest.pForm < weakest.pFunction ? `Bu hafta: ${n} ekinde ünlü uyumu` : `Bu hafta: ${n} ekinin anlamı`;
}

export function getSuffixReport(studentId: string): SuffixReport {
  const list = [...load(studentId)].sort((a, b) => a.order - b.order);
  const errorDistribution = { omission: 0, wrongFunction: 0, wrongForm: 0, extra: 0 };
  for (const a of attempts[studentId]) if (a.error !== "correct") errorDistribution[a.error]++;
  return {
    student: { id: studentId, name: names[studentId] ?? studentId, knownWordCount: knownCounts[studentId] ?? 0 },
    rows: list.map((s) => {
      const sfx = byCode.get(s.code)!;
      return {
        code: s.code, label: sfx.label, category: sfx.category, status: s.status, pFunction: s.pFunction, pForm: s.pForm,
        unlocked: s.unlocked, verified: sfx.bridge.verified, order: s.order, attempts: s.attempts,
      };
    }),
    errorDistribution,
    summary: summary(studentId),
    goal: goal(studentId),
  };
}

export function getClassSuffixReport(): ClassSuffixRow[] {
  const ids = Object.keys(names);
  return inventory.map((s) => {
    const sts = ids.map((id) => stateOf(id, s.code));
    return {
      code: s.code, label: s.label, category: s.category,
      struggling: sts.filter(isStruggling).length,
      practicing: sts.filter((x) => x.status === "practicing").length,
      total: ids.length,
    };
  });
}
