// Mock modunda metin uyarlama ve ödev gönderme (GitHub Pages demosu).
// Demo metinlerinden biri yapıştırılırsa ML'in doğruladığı, elle yazılmış uyarlamalar gelir (backend DemoTexts.Find
// ile aynı kural). Başka bir metinde basit bir sadeleştirici çalışır: öğrencinin seviyesine göre cümle sayısı,
// bilmediği kelimeler "yeni", yeni kelimelerden resimli sorular. Gönderilen ödevler tarayıcıda saklanır.
import { students as demoStudents, texts as demoTexts } from "../../../data/seed/demo_texts.json";
import type { AdaptationResult, AdaptedText, AnswerOption, Assignment, Question, Student, Word } from "./types";

export interface AdaptHelpers {
  /** Resmi ya da TİD videosu olan kökler: kök bulmada öğrencilerin kelimelerine eklenir */
  roots: string[];
  picto: (root: string) => string | undefined;
  video: (root: string) => string | undefined;
  asset: (url?: string | null) => string | undefined;
}

type DemoWord = {
  surface: string; root: string; is_new: boolean; suffix?: string | null; suffix_meaning?: string | null;
  pictogram_url?: string | null; sign_video_url?: string | null;
  suffixes?: { surface: string; tag: string; code: string | null; start: number; end: number }[];
};
type DemoQuestion = {
  id: string; text: string; answer: string;
  options: { sign: string; label: string; pictogram_url?: string | null }[];
};
type DemoAdaptation = { words: DemoWord[]; questions: DemoQuestion[]; new_word_ratio: number };
type DemoText = { id: string; title: string; original: string; adaptations: Record<string, DemoAdaptation> };

const texts = demoTexts as unknown as DemoText[];
const knownRoots: Record<string, Set<string>> = Object.fromEntries(
  Object.entries(demoStudents).map(([id, s]) => [id, new Set(s.words.filter((w) => w.status === "learned").map((w) => w.root))]),
);
const allRoots = [...new Set(Object.values(demoStudents).flatMap((s) => s.words.map((w) => w.root)))]
  .sort((a, b) => b.length - a.length);

// Sık geçen işlev kelimeleri: hiçbir zaman "yeni kelime" sayılmaz
const STOP = new Set(("ve ile ama fakat çünkü sonra önce bir bu şu o da de ki mi mı mu mü çok az en daha her hiç ne nasıl " +
  "neden kim gibi için kadar diye ya veya hem bile artık hemen şimdi orada burada onu ona onun onlar biz siz ben sen " +
  "var yok değil oldu olan iki üç tek tane")
  .split(" "));

// Kökü bilinmeyen kelimede çekimli fiil sonu: geçmiş, şimdiki, gelecek, öğrenilen geçmiş zaman
const VERB_ENDING = /(d[ıiuü]|t[ıiuü])(m|n|k|lar|ler|nız|niz)?$|(ıyor|iyor|uyor|üyor|yor)|(acak|ecek)|(mış|miş|muş|müş)$/;

const ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
const ascii = (s: string) => s.toLocaleLowerCase("tr").replace(/[çğıöşü]/g, (c) => ASCII[c]);
const normalize = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).join(" ");

function fromDemo(a: DemoAdaptation, student: Student, h: AdaptHelpers): AdaptedText {
  const words: Word[] = a.words.map((w) => ({
    surface: w.surface, root: w.root, isNew: w.is_new,
    suffix: w.suffix ?? undefined, suffixMeaning: w.suffix_meaning ?? undefined,
    pictogramUrl: h.picto(w.root) ?? h.asset(w.pictogram_url),
    signVideoUrl: w.sign_video_url ?? h.video(w.root),
    suffixes: w.suffixes?.map((x) => ({ ...x, code: x.code ?? undefined })),
  }));
  const questions: Question[] = a.questions.map((q) => ({
    id: q.id, text: q.text, answer: q.answer,
    options: q.options.map((o) => ({ sign: o.sign, label: o.label, pictogramUrl: h.picto(o.label) ?? h.asset(o.pictogram_url) })),
  }));
  return { student, words, questions, newWordRatio: a.new_word_ratio };
}

// Sık eklerin çocuk dilindeki anlamı (ekin sonuna bakılır, uzun kalıplar önce)
const SUFFIX_MEANINGS: [RegExp, string][] = [
  [/(ıyor|iyor|uyor|üyor|yor)/, "şu anda oluyor"],
  [/(acak|ecek)/, "gelecekte olacak"],
  [/(lar|ler)$/, "birden çok"],
  [/(d[ıiuü]|t[ıiuü])(lar|ler)?$/, "geçmişte oldu"],
  [/(dan|den|tan|ten)$/, "bir yerden"],
  [/(da|de|ta|te)$/, "bir yerin içinde"],
  [/(yla|yle|la|le)$/, "onunla birlikte"],
  [/^(y?[ae])$/, "bir yere doğru"],
  [/^(y?[ıiuü])$/, "o belli şeyi"],
  [/^(s?[ıiuü])$/, "onun"],
];
const meaningOf = (suffix: string) => SUFFIX_MEANINGS.find(([re]) => re.test(suffix))?.[1];

/** Kelimenin bilinen en uzun kökü ve geri kalanı (ek). Kök bulunamazsa kelimenin kendisi. */
function split(word: string, roots: string[]): { root: string; suffix?: string; suffixMeaning?: string } {
  const root = roots.find((r) => r.length >= 2 && word.startsWith(r) && word.length - r.length <= 6);
  if (!root || root === word) return { root: word };
  const rest = word.slice(root.length);
  return { root, suffix: `-${rest}`, suffixMeaning: meaningOf(rest) };
}

/** Seviyeye göre kaç cümle kalsın: 200 altı kelime bilen yarısı, 350 altı dörtte üçü, üstü hepsi. */
const keepRatio = (known: number) => (known < 200 ? 0.5 : known < 350 ? 0.75 : 1);

function simplify(text: string, student: Student, limit: number, h: AdaptHelpers): AdaptedText {
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  const kept = sentences.slice(0, Math.max(2, Math.ceil(sentences.length * keepRatio(student.knownWordCount))));
  const known = knownRoots[student.id] ?? new Set<string>();
  const roots = [...new Set([...allRoots, ...h.roots])].sort((a, b) => b.length - a.length);

  const tokens = kept.flatMap((s) => s.split(" ").map((surface, i) => ({ surface, sentenceStart: i === 0 })));
  // Seviyeye göre yeni kelime payı: az kelime bilen öğrenciye sınırın yarısı, orta seviyeye dörtte üçü
  const share = student.knownWordCount < 200 ? 0.5 : student.knownWordCount < 350 ? 0.75 : 1;
  const cap = Math.max(1, Math.floor(tokens.length * limit * share));

  // 1. geçiş: kök, ek ve "yeni olabilir mi"
  const analyzed = tokens.map(({ surface, sentenceStart }) => {
    const clean = surface.toLocaleLowerCase("tr").replace(/[^\p{L}']/gu, "").split("'")[0];
    const { root, suffix, suffixMeaning } = split(clean, roots);
    // Özel isim: kesme işaretli (Elif'in) ya da büyük harfli ve bilinen bir kökü olmayan kelime.
    // Cümle başında büyük harf normaldir, orada sadece kökü bilinmiyorsa özel isim sayılır.
    const capital = /^\p{Lu}/u.test(surface);
    const properName = surface.includes("'") || (capital && (!sentenceStart || root === clean));
    // Kökü bilinmeyen çekimli fiil (geldi, koşuyor): yanlış kök vermemek için yeni kelime seçilmez
    const unknownVerb = root === clean && VERB_ENDING.test(clean);
    const candidate = clean.length >= 4 && !STOP.has(clean) && !properName && !unknownVerb && !known.has(root);
    return { surface, root, suffix, suffixMeaning, candidate };
  });

  // 2. geçiş: yeni kelimeler, resmi olanlar önce. Sınır metindeki geçiş sayısına uygulanır (oran da öyle ölçülür),
  // en az bir yeni kelime kalır.
  const candidates = [...new Set(analyzed.filter((w) => w.candidate).map((w) => w.root))];
  const occurrences = (r: string) => analyzed.filter((w) => w.root === r).length;
  const newRoots: string[] = [];
  let used = 0;
  for (const r of [...candidates.filter((c) => h.picto(c)), ...candidates.filter((c) => !h.picto(c))]) {
    if (newRoots.length > 0 && used + occurrences(r) > cap) continue;
    newRoots.push(r);
    used += occurrences(r);
  }

  const words: Word[] = analyzed.map((w) => ({
    surface: w.surface, root: w.root, suffix: w.suffix, suffixMeaning: w.suffixMeaning, isNew: newRoots.includes(w.root),
    pictogramUrl: h.picto(w.root), signVideoUrl: h.video(w.root),
  }));

  // Sorular: yeni kelimeleri tanıyor mu? Doğru şık metindeki resimli kelime, çeldiriciler metinde olmayan resimli kelimeler.
  const inText = new Set(words.map((w) => w.root));
  const distractors = allRoots.filter((r) => !inText.has(r) && h.picto(r)).sort();
  const pictured = [...inText].filter((r) => h.picto(r) && r.length >= 3 && !STOP.has(r));
  const asked = [...newRoots.filter((r) => h.picto(r)), ...pictured.filter((r) => !newRoots.includes(r))].slice(0, 2);
  const questions: Question[] = asked.map((root, i) => {
    // Çeldiriciler kelimeye göre değişsin (her soruda alfabenin başı gelmesin)
    const seed = [...root].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) >>> 0;
    const pool = [...new Set([0, 1, 2, 3, 4].map((k) => distractors[(seed + k * 11) % distractors.length]))].slice(0, 3);
    const answer: AnswerOption = { sign: ascii(root), label: root, pictogramUrl: h.picto(root) };
    const options = [answer, ...pool.map((r) => ({ sign: ascii(r), label: r, pictogramUrl: h.picto(r) }))];
    // Doğru şık her seferinde aynı yerde olmasın
    const rotated = [...options.slice(i + 1), ...options.slice(0, i + 1)];
    return { id: `q${i + 1}`, text: i === 0 ? "Metinde hangi kelime geçti?" : "Metinde geçen kelimeyi bul.", options: rotated, answer: answer.sign };
  });

  return { student, words, questions, newWordRatio: words.filter((w) => w.isNew).length / Math.max(1, words.length) };
}

// ---- Saklama: uyarlamalar ve gönderilen ödevler bu tarayıcıda kalır ----

const KEY = "kopru-mock-texts";
interface Stored { results: AdaptationResult[]; published: Record<string, string> } // textId -> gönderilme zamanı

function read(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Stored;
  } catch {
    // Depolama kapalı ya da bozuk: bellekte devam
  }
  return { results: [], published: {} };
}

let store = read();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // Gizli pencere: sadece bu oturumda geçerli
  }
}

export function adapt(
  req: { title: string; text: string; studentIds: string[]; newWordLimit: number },
  students: Student[],
  h: AdaptHelpers,
): AdaptationResult {
  const chosen = students.filter((s) => req.studentIds.includes(s.id));
  const demo = texts.find((t) => normalize(t.original) === normalize(req.text));
  const adaptations = chosen.map((s) => {
    if (!demo) return simplify(req.text, s, req.newWordLimit, h);
    const own = demo.adaptations[s.id];
    const nearest = own ?? Object.entries(demo.adaptations)
      .sort(([a], [b]) => Math.abs(knownCount(a) - s.knownWordCount) - Math.abs(knownCount(b) - s.knownWordCount))[0][1];
    return fromDemo(nearest, s, h);
  });
  const result: AdaptationResult = {
    textId: `text-${Date.now().toString(36)}`,
    title: req.title.trim() || demo?.title || "Yeni metin",
    original: req.text,
    newWordLimit: req.newWordLimit,
    adaptations,
  };
  store = { ...store, results: [...store.results, result] };
  save();
  return result;
}

const knownCount = (id: string) => (demoStudents as Record<string, { known_word_count?: number }>)[id]?.known_word_count ?? 0;

export const findResult = (textId: string) => store.results.find((r) => r.textId === textId);

export function publish(textId: string) {
  if (!findResult(textId)) return;
  store = { ...store, published: { ...store.published, [textId]: new Date().toISOString() } };
  save();
}

// Her tarayıcıda hazır gelen ödev: ders kitabından "Horozun sorumluluğu" (öğretmen ekranında PDF ile de yüklenebilir)
const PRESET_ID = "text-horoz";
const PRESET_TITLE = "Horozun sorumluluğu";
const PRESET_TEXT = "Küçük civciv bir yıl içinde büyüyüp genç bir horoz oldu. Çok çalışkan ve istekliydi. Her sabah herkesten önce uyanırdı. Onun, bir gün bile geç uyandığını bugüne kadar hiç kimse görmedi. İş konusunda çok titizdi. Herkesin işini zamanında ve en iyi şekilde yapması gerektiğine inanırdı. Onun görevi kümesi beklemek, civcivleri gözlemekti. En önemlisi de sabahları erkenden uyanıp yeni bir günün başladığını herkese duyurmaktı. Her sabah güneş doğmadan uyanırdı. Kümesin biraz ilerisinde yüksekçe bir yere çıkar, avazı çıktığı kadar öterdi. Bütün evlerin ışıkları yanınca görevini tamamlayıp kümese dönerdi. Yağmurlu bir günün sabahıydı. Bardaktan boşanırcasına yağmur yağıyordu. Şiddetli bir rüzgâr esiyordu. Horozumuz her zamanki gibi yine erkenden uyandı. Sabahın geldiğini duyurması gerekiyordu. Daha kümesten çıkar çıkmaz sırılsıklam oldu. Şiddetli rüzgâr neredeyse genç horozu alıp götürecekti. Kümesin kapısından güçlükle tutunarak tekrar kümese girdi. Dışarıda şiddetli bir yağmur ve fırtına vardı. Ama görevini de yerine getirmeliydi. Zorluklar karşısında yılmamak gerekiyordu. Yavaş ve dikkatli bir şekilde tekrar kümesten çıktı. Binbir zorlukla her zamanki öttüğü yere ulaşmayı başardı. Bütün gücüyle yeniden ötmeye başladı. Sonunda, en son evin penceresinden de ışık göründü. Büyük zorluklarla da olsa bugünkü görevini tamamlamış oldu.";

/** Hazır ödevi bir kez oluşturur (bu tarayıcıda yoksa). */
export function ensurePreset(students: Student[], h: AdaptHelpers) {
  if (store.results.some((r) => r.textId === PRESET_ID)) return;
  const result = adapt({ title: PRESET_TITLE, text: PRESET_TEXT, studentIds: students.map((s) => s.id), newWordLimit: 0.1 }, students, h);
  const preset = { ...result, textId: PRESET_ID };
  store = {
    results: [...store.results.filter((r) => r.textId !== result.textId), preset],
    published: { ...store.published, [PRESET_ID]: new Date(Date.now() - 3_600_000).toISOString() },
  };
  save();
}

/** Gönderilmiş uyarlamalardan öğrenci ödevleri */
export function publishedAssignments(): Assignment[] {
  // Öğretmen aynı başlıkta yeni bir metin gönderdiyse hazır ödev gizlenir (iki kopya olmasın)
  const titles = new Set(store.results.filter((r) => r.textId !== PRESET_ID && store.published[r.textId]).map((r) => r.title.toLocaleLowerCase("tr")));
  return store.results
    .filter((r) => store.published[r.textId])
    .filter((r) => r.textId !== PRESET_ID || !titles.has(r.title.toLocaleLowerCase("tr")))
    .flatMap((r) => r.adaptations.map((a) => ({
      id: `assignment-${a.student.id}-${r.textId}`,
      title: r.title,
      text: a,
      assignedAt: store.published[r.textId],
      completed: false,
    })));
}

/** Demo örneği: dosyadan metin çıkaramayan türler için (PDF, Word) */
export const sampleText = () => {
  const t = texts.find((x) => x.id === "piknik") ?? texts[0];
  return { title: t.title, text: t.original };
};
