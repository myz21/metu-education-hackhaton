import { BookOpen, Inbox, MessageCircleQuestion } from "lucide-react";
import { useParams } from "react-router-dom";
import { useAssignments, useProgress, useStudents } from "../../api/queries";
import { ButtonLink } from "../../design/components/Button";
import { PaperStrip } from "../../design/components/PaperStrip";
import { Pictogram } from "../../design/components/Pictogram";
import { Loading } from "../../design/components/StateNote";
import styles from "./StudentHome.module.css";

export default function StudentHome() {
  const { studentId = "" } = useParams();
  const { data: students } = useStudents();
  const { data: assignments, isPending } = useAssignments(studentId);
  const { data: progress } = useProgress(studentId);
  const student = students?.find((s) => s.id === studentId);

  return (
    <>
      <h1 className={styles.hello}>Merhaba {student?.name}</h1>

      {isPending && <Loading />}
      {assignments?.length === 0 && (
        <p className={styles.empty}>
          <Inbox size={40} aria-hidden="true" />
          Yeni ödev yok
        </p>
      )}
      {assignments?.map((a) => {
        const pictos = [...new Map(a.text.words.filter((w) => w.pictogramUrl).map((w) => [w.root, w])).values()].slice(0, 3);
        return (
          <article key={a.id} className={`paper-sheet ${styles.assignment}`}>
            <div className={styles.pictos} aria-hidden="true">
              {pictos.map((w) => <Pictogram key={w.root} src={w.pictogramUrl} alt="" size={72} />)}
            </div>
            <h2>{a.title}</h2>
            <p className={styles.meta}>
              <MessageCircleQuestion size={22} aria-hidden="true" /> {a.text.questions.length} soru
            </p>
            <ButtonLink to={`/student/${studentId}/read/${a.id}`} size="large" block>
              <BookOpen size={24} aria-hidden="true" /> Oku
            </ButtonLink>
          </article>
        );
      })}

      {progress && progress.learnedThisWeek.length > 0 && (
        <section className={styles.progress} aria-labelledby="learned-heading">
          <h2 id="learned-heading" className={styles.progressHead}>
            <strong>{progress.learnedThisWeek.length}</strong>
            <span>kelime öğrendin</span>
          </h2>
          <ul className={styles.learned}>
            {progress.learnedThisWeek.map((w) => (
              <li key={w.root}>
                {w.pictogramUrl && <Pictogram src={w.pictogramUrl} alt="" size={40} />}
                <PaperStrip tone="learned" seed={w.root}>{w.root}</PaperStrip>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
