import { BookOpen, CircleCheck, Hand, Inbox, MessageCircleQuestion, Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { useAssignments, useProgress, useRewards } from "../../api/queries";
import { useAuth } from "../../app/auth-context";
import { RewardsCard } from "../rewards/RewardsCard";
import { ButtonLink } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { Loading } from "../../design/components/StateNote";
import { WordChip } from "../../design/components/WordChip";
import styles from "./StudentHome.module.css";

const WEEKLY_GOAL = 5;

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

export default function StudentHome() {
  const { studentId = "" } = useParams();
  const { session } = useAuth();
  const { data: rewards } = useRewards(studentId);
  const { data: assignments, isPending } = useAssignments(studentId);
  const { data: progress } = useProgress(studentId);
  const active = assignments?.filter((a) => !a.completed);
  const done = assignments?.filter((a) => a.completed);

  return (
    <>
      <h1 className={styles.hello}>Merhaba {session?.name}</h1>

      {rewards && <RewardsCard rewards={rewards} />}

      {progress && (
        <section className={`card ${styles.goal}`} aria-label="Haftalık hedef">
          <div>
            <h2 className={styles.goalText}>Bu hafta {WEEKLY_GOAL} yeni kelime</h2>
            <p className={styles.goalSub}>{Math.min(progress.learnedThisWeek.length, WEEKLY_GOAL)} / {WEEKLY_GOAL} tamamlandı</p>
          </div>
          <span className={styles.ring} aria-hidden="true"
            style={{ "--p": `${Math.min(progress.learnedThisWeek.length / WEEKLY_GOAL, 1) * 100}%` } as CSSProperties}>
            %{Math.round(Math.min(progress.learnedThisWeek.length / WEEKLY_GOAL, 1) * 100)}
          </span>
        </section>
      )}

      {isPending && <Loading />}
      {active?.length === 0 && (
        <p className={`card ${styles.empty}`}>
          <Inbox size={40} aria-hidden="true" />
          Yeni ödev yok
        </p>
      )}
      {active?.map((a) => {
        // Önce yeni kelimelerin resimleri: çocuk bu ödevde ne öğreneceğini görür
        const withPicto = a.text.words.filter((w) => w.pictogramUrl);
        const ordered = [...withPicto.filter((w) => w.isNew), ...withPicto.filter((w) => !w.isNew)];
        const pictos = [...new Map(ordered.map((w) => [w.root, w])).values()].slice(0, 3);
        const newCount = new Set(a.text.words.filter((w) => w.isNew).map((w) => w.root)).size;
        return (
          <article key={a.id} className={`card ${styles.assignment}`}>
            <div className={styles.badges}>
              <Pill tone="amber">{newCount} yeni kelime</Pill>
              <Pill tone="teal"><Hand size={14} aria-hidden="true" /> TİD ile cevap</Pill>
            </div>
            <div className={styles.pictos} aria-hidden="true">
              {pictos.map((w) => <Pictogram key={w.root} src={w.pictogramUrl} alt="" label={w.root} size={72} />)}
            </div>
            <h2>{a.title}</h2>
            <ol className={styles.flow} aria-label="Ödev adımları">
              <li data-state="current"><BookOpen size={18} aria-hidden="true" /> Oku</li>
              <li><Hand size={18} aria-hidden="true" /> Soruları işaretle</li>
              <li><Trophy size={18} aria-hidden="true" /> Puan kazan</li>
            </ol>
            <p><Pill tone="neutral"><MessageCircleQuestion size={14} aria-hidden="true" /> {a.text.questions.length} soru</Pill></p>
            <ButtonLink to={`/student/${studentId}/read/${a.id}`} size="large" block>
              <BookOpen size={24} aria-hidden="true" /> Oku
            </ButtonLink>
          </article>
        );
      })}

      {progress && progress.learnedThisWeek.length > 0 && (
        <section className={`card ${styles.progress}`} aria-labelledby="learned-heading">
          <h2 id="learned-heading" className={styles.progressHead}>
            <span className={styles.count}>{progress.learnedThisWeek.length}</span>
            kelime öğrendin
          </h2>
          <ul className={styles.learned}>
            {progress.learnedThisWeek.map((w) => (
              <li key={w.root}>
                {w.pictogramUrl && <Pictogram src={w.pictogramUrl} alt="" label={w.root} size={40} />}
                <WordChip tone="learned">{w.root}</WordChip>
              </li>
            ))}
          </ul>
        </section>
      )}

      {done && done.length > 0 && (
        <section className={`card ${styles.done}`} aria-labelledby="done-heading">
          <h2 id="done-heading">Bitirdiğin ödevler</h2>
          <ul>
            {done.map((a) => {
              const total = a.text.questions.length;
              const right = Math.round((a.comprehension ?? 0) * total);
              const picto = a.text.words.find((w) => w.isNew && w.pictogramUrl) ?? a.text.words.find((w) => w.pictogramUrl);
              return (
                <li key={a.id}>
                  <Link to={`/student/${studentId}/read/${a.id}`} className={styles.doneRow}
                    aria-label={`${a.title}, ${dayMonth(a.assignedAt)}, ${total} sorudan ${right} tanesi ilk seferde doğru. Yeniden oku`}>
                    <Pictogram src={picto?.pictogramUrl} alt="" label={picto?.root ?? a.title} size={48} />
                    <span className={styles.doneText}>
                      <strong>{a.title}</strong>
                      <span>{dayMonth(a.assignedAt)}</span>
                    </span>
                    <Pill tone={right === total ? "green" : "amber"}>
                      <CircleCheck size={14} aria-hidden="true" /> {right}/{total} doğru
                    </Pill>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
