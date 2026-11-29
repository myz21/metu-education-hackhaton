import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import type { WordStatus } from "../../api";
import { useStudentDetail } from "../../api/queries";
import { Avatar } from "../../design/components/Avatar";
import { Pictogram } from "../../design/components/Pictogram";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { StatusMark } from "../../design/components/StatusMark";
import { WordChip } from "../../design/components/WordChip";
import { STATUS_LABEL, percent } from "../../design/paper";
import { SuffixGoal, SuffixMapPanel } from "../suffixes/teacher/SuffixMapPanel";
import styles from "./StudentDetail.module.css";

const ORDER: WordStatus[] = ["unknown", "learning", "learned"];
const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" });

export default function StudentDetail() {
  const { studentId = "" } = useParams();
  const { data, isPending, isError } = useStudentDetail(studentId);

  const latest = data?.history[data.history.length - 1];
  const learned = data?.words.filter((w) => w.status === "learned").length ?? 0;

  return (
    <>
      <Link to="/teacher" className={styles.back}>
        <ArrowLeft size={18} aria-hidden="true" /> Sınıfım
      </Link>

      {isPending && <Loading />}
      {isError && <ErrorNote>Öğrenci bilgisi alınamadı.</ErrorNote>}

      {data && (
        <>
          <header className={`card ${styles.profile}`}>
            <Avatar studentId={data.student.id} name={data.student.name} size={64} />
            <div>
              <h1>{data.student.name}</h1>
              <p>{data.student.knownWordCount} kelime biliyor · {data.history.length} okuma ödevi</p>
            </div>
            <div className={styles.profileStats}>
              <div className={styles.stat}>
                <span>Son anlama</span>
                <strong>{latest ? percent(latest.comprehension) : "yok"}</strong>
              </div>
              <div className={`${styles.stat} ${styles.learned}`}>
                <span>Haritada öğrenilen</span>
                <strong>{learned} / {data.words.length}</strong>
              </div>
            </div>
          </header>

          <div className={styles.layout}>
            <section className={`card ${styles.panel}`} aria-labelledby="map-heading">
              <h2 id="map-heading">Kelime haritası</h2>
              <p className={styles.lead}>Son metinlerde geçen kelimeler. Sorularda iki kez doğru cevaplanan kelime öğrenilmiş sayılır.</p>
              <div className={styles.groups}>
                {ORDER.map((status) => {
                  const words = data.words.filter((w) => w.status === status);
                  return (
                    <div key={status} className={styles.group}>
                      <h3><StatusMark status={status} /> {STATUS_LABEL[status]} <span>{words.length}</span></h3>
                      <ul className={styles.words}>
                        {words.map((w) => (
                          <li key={w.root}>
                            <Pictogram src={w.pictogramUrl} alt="" label={w.root} size={36} />
                            {status === "unknown" ? (
                              <span className={styles.unknownWord}>{w.root}</span>
                            ) : (
                              <WordChip tone={status}>{w.root}</WordChip>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className={styles.side}>
              <section className={`card ${styles.panel}`} aria-labelledby="goals-heading">
                <h2 id="goals-heading">Hedef kelimeler</h2>
                <p className={styles.lead}>Sonraki metinlerde bu kelimeler daha sık geçecek.</p>
                <div className={styles.goals}>
                  {data.suggestedWords.map((w) => <WordChip key={w} tone="new">{w}</WordChip>)}
                </div>
                <SuffixGoal studentId={studentId} />
              </section>

              <section className={`card ${styles.panel}`} aria-labelledby="history-heading">
                <h2 id="history-heading">Okuma ödevleri</h2>
                <table className={styles.history}>
                  <thead>
                    <tr><th scope="col">Metin</th><th scope="col">Anlama</th></tr>
                  </thead>
                  <tbody>
                    {[...data.history].reverse().map((h) => (
                      <tr key={h.title + h.date}>
                        <td>
                          {h.title}
                          <span className={styles.date}>{dateFormat.format(new Date(h.date))} · {h.newWords} yeni kelime</span>
                        </td>
                        <td>{percent(h.comprehension)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          </div>

          <SuffixMapPanel studentId={studentId} />
        </>
      )}
    </>
  );
}
