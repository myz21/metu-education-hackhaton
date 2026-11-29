import { Check, Circle, LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Student } from "../../api";
import { Avatar } from "../../design/components/Avatar";
import styles from "./AdaptGeneration.module.css";

const TICK_MS = 300;

interface Props {
  title: string;
  wordCount: number;
  students: Student[];
  /** Uyarlama sonucu geldi mi */
  done: boolean;
  /** Adımlar bitti ve sonuç hazır: önizlemeye geç */
  onFinished: () => void;
}

/**
 * Uyarlama sürerken gösterilen ekran: adımlar sırayla ilerler, "sadeleştiriliyor" adımında öğrenciler tek tek hazır
 * olur. Sonuç gelmeden son adım bitmez, sonuç adımlardan önce gelirse adımlar tamamlanınca geçilir.
 */
export function AdaptGeneration({ title, wordCount, students, done, onFinished }: Props) {
  const [tick, setTick] = useState(0);
  const finished = useRef(false);

  // Adım sınırları (tick cinsinden): okuma 1, kök-ek 1, öğrenci başına 1, oran 1, sorular 1
  const perStudentStart = 2;
  const ratioStart = perStudentStart + students.length;
  const questionsStart = ratioStart + 1;
  const total = questionsStart + 1;

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (done && tick >= total && !finished.current) {
      finished.current = true;
      onFinished();
    }
  }, [done, tick, total, onFinished]);

  const steps = [
    { label: "Metin okunuyor", start: 0, end: 1 },
    { label: "Kelimelerin kökleri ve ekleri çözümleniyor", start: 1, end: perStudentStart },
    { label: "Her öğrenci için ayrı metin yazılıyor", start: perStudentStart, end: ratioStart },
    { label: "Yeni kelime oranı kontrol ediliyor", start: ratioStart, end: questionsStart },
    { label: "Resimli sorular hazırlanıyor", start: questionsStart, end: total },
  ];
  // Son adım, sonuç gelene kadar sürer
  const stateOf = (start: number, end: number, last: boolean) =>
    tick >= end && (!last || done) ? "done" : tick >= start ? "active" : "waiting";

  return (
    <section className={`card ${styles.wrap}`} aria-labelledby="generation-heading" aria-busy={!done}>
      <div className={styles.head}>
        <span className={styles.badge} aria-hidden="true"><Sparkles size={26} /></span>
        <div>
          <h2 id="generation-heading">Yapay zekâ metni uyarlıyor</h2>
          <p>
            “{title || "Yeni metin"}” · {wordCount} kelime · {students.length} öğrenci
          </p>
        </div>
      </div>

      <div className={styles.body}>
        <ol className={styles.steps} aria-live="polite">
          {steps.map((s, i) => {
            const state = stateOf(s.start, s.end, i === steps.length - 1);
            return (
              <li key={s.label} className={styles.step} data-state={state}>
                <span className={styles.icon} aria-hidden="true">
                  {state === "done" && <Check size={20} strokeWidth={3} />}
                  {state === "active" && <LoaderCircle size={20} className={styles.spin} />}
                  {state === "waiting" && <Circle size={12} />}
                </span>
                {s.label}
              </li>
            );
          })}
        </ol>

        <ul className={styles.students} aria-label="Öğrenciler">
          {students.map((s, i) => {
            const start = perStudentStart + i;
            const state = tick >= start + 1 ? "done" : tick >= start ? "active" : "waiting";
            return (
              <li key={s.id} className={styles.student} data-state={state}>
                <Avatar studentId={s.id} name={s.name} size={36} />
                <span className={styles.who}>
                  <strong>{s.name}</strong>
                  <span>{s.knownWordCount} kelime biliyor</span>
                </span>
                <span className={styles.status}>
                  {state === "done" && <><Check size={16} strokeWidth={3} aria-hidden="true" /> Hazır</>}
                  {state === "active" && <><LoaderCircle size={16} className={styles.spin} aria-hidden="true" /> Yazılıyor</>}
                  {state === "waiting" && "Sırada"}
                </span>
                <span className={styles.bar} aria-hidden="true"><span /></span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
