// Backend ve ML servisi hazır olana kadar kullanılan sahte veri.
// Demo senaryosu: aynı metin Ali, Ece ve Mert için farklı uyarlanır.

import type { Api } from "./index";
import type { AdaptedText, Assignment, Question, Student, Word } from "./types";

const ORIGINAL =
  "Ayşe hafta sonu ailesiyle birlikte şehir kütüphanesine gitti. Raflardaki kitaplara baktı ve görevliden iki kitap ödünç aldı.";

const students: Student[] = [
  { id: "ali", name: "Ali", knownWordCount: 150 },
  { id: "ece", name: "Ece", knownWordCount: 400 },
  { id: "mert", name: "Mert", knownWordCount: 250 },
];

const w = (surface: string, root = surface.toLowerCase(), isNew = false, suffix?: string): Word => ({
  surface,
  root,
  isNew,
  suffix,
});

const questions: Question[] = [
  { id: "q1", text: "Ayşe ne aldı?", options: ["kitap", "kalem", "ev", "okul"], answer: "kitap" },
];

const adaptations: AdaptedText[] = [
  {
    student: students[0],
    words: [w("Ayşe"), w("kütüphaneye", "kütüphane", true, "-ye"), w("gitti.", "git"),
      w("Kitap", "kitap"), w("aldı.", "al")],
    questions,
    newWordRatio: 0.05,
  },
  {
    student: students[1],
    words: [w("Ayşe"), w("ailesiyle", "aile"), w("kütüphaneye", "kütüphane", true, "-ye"),
      w("gitti.", "git"), w("Raftan", "raf", true, "-tan"), w("iki"), w("kitap"),
      w("ödünç", "ödünç", true), w("aldı.", "al")],
    questions,
    newWordRatio: 0.09,
  },
  {
    student: students[2],
    words: [w("Ayşe"), w("kütüphaneye", "kütüphane", true, "-ye"), w("gitti.", "git"),
      w("Görevliden", "görevli", true, "-den"), w("kitap"), w("aldı.", "al")],
    questions,
    newWordRatio: 0.08,
  },
];

const assignments: Assignment[] = adaptations.map((a) => ({
  id: `assignment-${a.student.id}`,
  title: "Ayşe kütüphanede",
  text: a,
}));

const delay = <T,>(value: T, ms = 300) => new Promise<T>((r) => setTimeout(() => r(value), ms));

export const mockApi: Api = {
  getStudents: () => delay(students),
  adaptText: (_text, ids) =>
    delay({
      textId: "text-1",
      original: ORIGINAL,
      adaptations: adaptations.filter((a) => ids.includes(a.student.id)),
    }, 1200),
  getAssignments: (studentId) => delay(assignments.filter((a) => a.text.student.id === studentId)),
  getAssignment: async (assignmentId) => {
    const a = assignments.find((x) => x.id === assignmentId);
    if (!a) throw new Error(`Assignment not found: ${assignmentId}`);
    return delay(a);
  },
  submitAnswer: (_a, questionId, selected) =>
    delay({ selected, correct: questions.find((q) => q.id === questionId)?.answer === selected }),
  // Sahte tanıma: her zaman doğru cevabı "tanır"
  submitSignAnswer: (_a, questionId) => {
    const answer = questions.find((q) => q.id === questionId)!.answer;
    return delay({ selected: answer, correct: true }, 800);
  },
};
