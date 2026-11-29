import { BookOpen, Hand, Inbox, MessageCircleQuestion, Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { useParams } from "react-router-dom";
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

export default function StudentHome() {
  const { studentId = "" } = useParams();
  const { session } = useAuth();
  const { data: rewards } = useRewards(studentId);
  const { data: assignments, isPending } = useAssignments(studentId);
  const { data: progress } = useProgress(studentId);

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
      {assignments?.length === 0 && (
        <p className={`card ${styles.empty}`}>
          <Inbox size={40} aria-hidden="true" />
          Yeni ödev yok
        </p>
      )}
      {assignments?.map((a) => {
        const pictos = [...new Map(a.text.words.filter((w) => w.pictogramUrl).map((w) => [w.root, w])).values()].slice(0, 3);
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
    </>
  );
}
