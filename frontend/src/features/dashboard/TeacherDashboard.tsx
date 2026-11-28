import { BookOpen, ChevronRight, CircleCheck, FilePlus2, MessageCircleQuestion, Moon } from "lucide-react";
import { Link } from "react-router-dom";
import type { StudentActivity } from "../../api";
import { useClassOverview } from "../../api/queries";
import { ButtonLink } from "../../design/components/Button";
import { PaperStrip } from "../../design/components/PaperStrip";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { percent, studentPaper } from "../../design/paper";
import styles from "./TeacherDashboard.module.css";

function Activity({ activity }: { activity: StudentActivity }) {
  switch (activity.kind) {
    case "reading":
      return (
        <span className={`${styles.activity} ${styles.reading}`}>
          <BookOpen size={20} aria-hidden="true" />
          <span>Okuyor<small>{activity.title}</small></span>
        </span>
      );
    case "answering":
      return (
        <span className={`${styles.activity} ${styles.answering}`}>
          <MessageCircleQuestion size={20} aria-hidden="true" />
          <span>Soru {activity.question} / {activity.total}<small>{activity.title}</small></span>
        </span>
      );
    case "done":
      return (
        <span className={`${styles.activity} ${styles.done}`}>
          <CircleCheck size={20} aria-hidden="true" />
          <span>Bitirdi<small>{activity.title}</small></span>
        </span>
      );
    default:
      return (
        <span className={`${styles.activity} ${styles.idle}`}>
          <Moon size={20} aria-hidden="true" /> Ödev bekliyor
        </span>
      );
  }
}

export default function TeacherDashboard() {
  const { data, isPending, isError, refetch } = useClassOverview();
  const learnedTotal = data?.reduce((sum, s) => sum + s.learnedThisWeek, 0) ?? 0;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>Sınıfım</h1>
          {data && (
            <p className={styles.sub}>
              {data.length} öğrenci · bu hafta toplam {learnedTotal} kelime öğrenildi
            </p>
          )}
        </div>
        <ButtonLink to="/teacher/upload" size="large">
          <FilePlus2 size={22} aria-hidden="true" /> Yeni metin yükle
        </ButtonLink>
      </div>

      {isPending && <Loading>Sınıf yükleniyor</Loading>}
      {isError && (
        <ErrorNote action={<button onClick={() => refetch()}>Tekrar dene</button>}>
          Sınıf bilgisi alınamadı.
        </ErrorNote>
      )}

      {data && (
        <>
          <div className={`paper-sheet ${styles.tableWrap}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Öğrenci</th>
                  <th scope="col">Şu an</th>
                  <th scope="col">Son ödevde anlama</th>
                  <th scope="col">Zorlandığı kelime</th>
                  <th scope="col">Bu hafta öğrendiği</th>
                  <th scope="col"><span className="visually-hidden">Ayrıntı</span></th>
                </tr>
              </thead>
              <tbody>
                {data.map((s) => (
                  <tr key={s.student.id}>
                    <td>
                      <Link to={`/teacher/students/${s.student.id}`} className={styles.student}>
                        <PaperStrip color={studentPaper(s.student.id)} seed={s.student.id}>{s.student.name}</PaperStrip>
                        <span className={styles.count}>{s.student.knownWordCount} kelime biliyor</span>
                      </Link>
                    </td>
                    <td><Activity activity={s.activity} /></td>
                    <td>
                      {s.lastComprehension !== undefined && (
                        <span className={styles.score}>
                          {percent(s.lastComprehension)}
                          <span className={styles.meter} aria-hidden="true">
                            <span style={{ width: percent(s.lastComprehension).slice(1) + "%" }} />
                          </span>
                        </span>
                      )}
                    </td>
                    <td>{s.struggleWord && <PaperStrip seed={s.struggleWord}>{s.struggleWord}</PaperStrip>}</td>
                    <td className={styles.learned}>+{s.learnedThisWeek}</td>
                    <td>
                      <Link to={`/teacher/students/${s.student.id}`} className={styles.go} aria-label={`${s.student.name} ayrıntı`}>
                        <ChevronRight size={22} aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.legend}>
            Zorlandığı kelime: öğrencinin okurken en çok dokunduğu yeni kelime.
          </p>
        </>
      )}
    </>
  );
}
