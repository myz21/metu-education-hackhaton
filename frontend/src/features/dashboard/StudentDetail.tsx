import { ArrowLeft } from "lucide-react";
import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import type { WordStatus } from "../../api";
import { useStudentDetail } from "../../api/queries";
import { PaperStrip } from "../../design/components/PaperStrip";
import { Pictogram } from "../../design/components/Pictogram";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { StatusMark } from "../../design/components/StatusMark";
import { STATUS_LABEL, percent, studentPaper } from "../../design/paper";
import styles from "./StudentDetail.module.css";

const ORDER: WordStatus[] = ["unknown", "learning", "learned"];
const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" });

export default function StudentDetail() {
  const { studentId = "" } = useParams();
  const { data, isPending, isError } = useStudentDetail(studentId);
  const style = { "--paper": studentPaper(studentId) } as CSSProperties;

  return (
    <div style={style}>
      <Link to="/teacher" className={styles.back}>
        <ArrowLeft size={18} aria-hidden="true" /> Sınıfım
      </Link>

      {isPending && <Loading />}
      {isError && <ErrorNote>Öğrenci bilgisi alınamadı.</ErrorNote>}

      {data && (
        <>
          <header className={styles.head}>
            <h1>{data.student.name}</h1>
            <p>{data.student.knownWordCount} kelime biliyor · {data.history.length} okuma ödevi</p>
          </header>

          <div className={styles.layout}>
            <section className={`paper-sheet ${styles.panel}`} aria-labelledby="map-heading">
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
                            <Pictogram src={w.pictogramUrl} alt="" size={40} />
                            {w.status === "unknown" ? (
                              <span className={styles.unknownWord}>{w.root}</span>
                            ) : (
                              <PaperStrip tone={w.status} seed={w.root}>{w.root}</PaperStrip>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </section>

            <div>
              <section className={`paper-sheet ${styles.panel}`} aria-labelledby="goals-heading">
                <h2 id="goals-heading">Önerilen hedef kelimeler</h2>
                <p className={styles.lead}>Sonraki metinlerde bu kelimeler daha sık geçecek.</p>
                <div className={styles.goals}>
                  {data.suggestedWords.map((w) => <PaperStrip key={w} seed={w}>{w}</PaperStrip>)}
                </div>
              </section>

              <section className={`paper-sheet ${styles.panel}`} aria-labelledby="history-heading">
                <h2 id="history-heading">Okuma ödevleri</h2>
                <table className={styles.history}>
                  <thead>
                    <tr><th scope="col">Metin</th><th scope="col">Anlama</th></tr>
                  </thead>
                  <tbody>
                    {[...data.history].reverse().map((h) => (
                      <tr key={h.title}>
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
        </>
      )}
    </div>
  );
}
