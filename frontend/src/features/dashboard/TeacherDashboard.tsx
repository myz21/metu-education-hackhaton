import { BookOpen, ChevronRight, CircleCheck, FilePlus2, Flame, MessageCircleQuestion, Moon } from "lucide-react";
import { useState } from "react";
import type { StudentActivity, StudentSummary } from "../../api";
import { useClassOverview } from "../../api/queries";
import { Avatar } from "../../design/components/Avatar";
import { ButtonLink } from "../../design/components/Button";
import { Pill } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { WordChip } from "../../design/components/WordChip";
import { percent } from "../../design/paper";
import { ClassSuffixCard } from "../suffixes/teacher/ClassSuffixCard";
import styles from "./TeacherDashboard.module.css";

function Activity({ activity }: { activity: StudentActivity }) {
  switch (activity.kind) {
    case "reading":
      return <Pill tone="blue"><BookOpen size={14} aria-hidden="true" /> Okuyor</Pill>;
    case "answering":
      return <Pill tone="coral"><MessageCircleQuestion size={14} aria-hidden="true" /> Soru {activity.question}/{activity.total}</Pill>;
    case "done":
      return <Pill tone="green"><CircleCheck size={14} aria-hidden="true" /> Bitirdi</Pill>;
    default:
      return <Pill><Moon size={14} aria-hidden="true" /> Ödev bekliyor</Pill>;
  }
}

function StudentCard({ s }: { s: StudentSummary }) {
  const comprehension = s.lastComprehension ?? 0;
  return (
    <article className={`card ${styles.student}`} aria-labelledby={`s-${s.student.id}`}>
      <div className={styles.who}>
        <Avatar studentId={s.student.id} name={s.student.name} size={48} />
        <div>
          <h2 id={`s-${s.student.id}`}>{s.student.name}</h2>
          <p>{s.student.knownWordCount} kelime biliyor</p>
        </div>
        <Activity activity={s.activity} />
      </div>

      <div className={styles.meta}>
        <Pill tone="blue">Seviye {s.level}</Pill>
        <Pill tone="neutral"><Flame size={14} aria-hidden="true" /> {s.streakDays} gün seri</Pill>
      </div>

      <div className={styles.tray}>
        <div className={styles.row}>
          <strong>Son ödevde anlama</strong>
          <span>{s.lastComprehension !== undefined ? percent(comprehension) : "yok"}</span>
        </div>
        <div className={styles.bar} aria-hidden="true">
          <span style={{ width: `${comprehension * 100}%` }} />
        </div>
        <div className={styles.row}>
          <span className={styles.muted}>Zorlandığı kelime</span>
          {s.struggleWord ? <WordChip tone="new">{s.struggleWord}</WordChip> : <span className={styles.muted}>yok</span>}
        </div>
        <div className={styles.row}>
          <span className={styles.muted}>Bu hafta öğrendiği</span>
          <Pill tone="green">+{s.learnedThisWeek} kelime</Pill>
        </div>
      </div>

      <div className={styles.actions}>
        <ButtonLink to={`/teacher/students/${s.student.id}`} variant="secondary">
          Ayrıntı <ChevronRight size={18} aria-hidden="true" />
        </ButtonLink>
        <ButtonLink to="/teacher/upload">
          <FilePlus2 size={18} aria-hidden="true" /> Metin ata
        </ButtonLink>
      </div>
    </article>
  );
}

/** Sınıfın zorlandığı kelimeler: öğrencilerin en çok dokunduğu yeni kelimeler. */
function StruggleWords({ data }: { data: StudentSummary[] }) {
  const byWord = new Map<string, StudentSummary[]>();
  for (const s of data) if (s.struggleWord) byWord.set(s.struggleWord, [...(byWord.get(s.struggleWord) ?? []), s]);
  if (byWord.size === 0) return null;

  return (
    <section className={`card ${styles.struggle}`} aria-labelledby="struggle-heading">
      <div className={styles.struggleHead}>
        <h2 id="struggle-heading">Öğrencilerin zorlandığı kelimeler</h2>
        <ButtonLink to="/teacher/upload" state={{ targetWords: [...byWord.keys()] }} variant="secondary">
          <FilePlus2 size={18} aria-hidden="true" /> Bu kelimelerle metin hazırla
        </ButtonLink>
      </div>
      <ul className={styles.struggleList}>
        {[...byWord.entries()].map(([word, students]) => (
          <li key={word}>
            <WordChip tone="new">{word}</WordChip>
            <span className={styles.whoList}>
              {students.map((s) => <Avatar key={s.student.id} studentId={s.student.id} name={s.student.name} size={28} />)}
              <span className={styles.muted}>{students.map((s) => s.student.name).join(", ")} en çok bu kelimeye dokundu</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TeacherDashboard() {
  const { data, isPending, isError, refetch } = useClassOverview();
  const learnedTotal = data?.reduce((sum, s) => sum + s.learnedThisWeek, 0) ?? 0;
  const scored = data?.filter((s) => s.lastComprehension !== undefined) ?? [];
  const avg = scored.length ? scored.reduce((sum, s) => sum + (s.lastComprehension ?? 0), 0) / scored.length : 0;
  const active = data?.filter((s) => s.activity.kind !== "idle").length ?? 0;
  const [filter, setFilter] = useState<"all" | "support" | "active">("all");
  const needsSupport = (s: StudentSummary) => (s.lastComprehension ?? 1) < 0.7;
  const visible = data?.filter((s) =>
    filter === "all" ? true : filter === "support" ? needsSupport(s) : s.activity.kind !== "idle") ?? [];
  const filters = [
    { id: "all" as const, label: "Tümü", count: data?.length ?? 0 },
    { id: "support" as const, label: "Desteğe ihtiyacı olan", count: data?.filter(needsSupport).length ?? 0 },
    { id: "active" as const, label: "Şu an çalışan", count: active },
  ];

  return (
    <>
      <section className={styles.hero} aria-labelledby="class-heading">
        <div>
          <h1 id="class-heading">4-A sınıfı</h1>
          {data && <p className={styles.heroSub}>{data.length} öğrenci · bu hafta {learnedTotal} kelime öğrenildi</p>}
        </div>
        {data && (
          <div className={styles.stats}>
            <div className={styles.stat}>
              <div className={styles.statTop}><span>Ortalama anlama</span><span>{percent(avg)}</span></div>
              <div className={styles.bar} aria-hidden="true"><span style={{ width: `${avg * 100}%` }} /></div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statTop}><span>Ödevi açan</span><span>{active} / {data.length}</span></div>
              <div className={`${styles.bar} ${styles.alt}`} aria-hidden="true">
                <span style={{ width: `${(active / Math.max(data.length, 1)) * 100}%` }} />
              </div>
            </div>
            <ButtonLink to="/teacher/upload" size="large">
              <FilePlus2 size={22} aria-hidden="true" /> Yeni metin
            </ButtonLink>
          </div>
        )}
      </section>

      {isPending && <Loading>Sınıf yükleniyor</Loading>}
      {isError && (
        <ErrorNote action={<button onClick={() => refetch()}>Tekrar dene</button>}>Sınıf bilgisi alınamadı.</ErrorNote>
      )}

      {data && (
        <>
          <div className={styles.filters} role="group" aria-label="Öğrencileri süz">
            {filters.map((f) => (
              <button key={f.id} type="button" className={styles.filter} aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}>
                {f.label} <span>{f.count}</span>
              </button>
            ))}
          </div>
          <div className={styles.grid}>
            {visible.map((s) => <StudentCard key={s.student.id} s={s} />)}
          </div>
          <StruggleWords data={data} />
          <ClassSuffixCard />
        </>
      )}
    </>
  );
}
