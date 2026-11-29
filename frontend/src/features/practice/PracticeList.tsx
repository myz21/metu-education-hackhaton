import { Link, useParams } from "react-router-dom";
import { useWords } from "../../api/queries";
import { Pictogram } from "../../design/components/Pictogram";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import styles from "./Practice.module.css";

/** TİD Pratik: öğrenilmekte olan kelimelerden birini seç. */
export default function PracticeList() {
  const { studentId = "" } = useParams();
  const { data: words, isPending, isError } = useWords(studentId);

  if (isPending) return <Loading />;
  if (isError || !words) return <ErrorNote>Kelimeler açılamadı.</ErrorNote>;

  // Önce öğrenilmekte olanlar, sonra bilinmeyenler
  const toPractice = [...words.filter((w) => w.status === "learning"), ...words.filter((w) => w.status === "unknown")];

  return (
    <>
      <h1 className={styles.title}>TİD Pratik</h1>
      <p className={styles.lead}>Bir kelime seç, işaretini kameraya yap.</p>
      {toPractice.length === 0 ? (
        <p className={`card ${styles.empty}`}>Bütün kelimeleri öğrendin. Yeni ödevi bekle.</p>
      ) : (
        <ul className={styles.grid}>
          {toPractice.map((w) => (
            <li key={w.root}>
              <Link to={`/student/${studentId}/practice/${encodeURIComponent(w.root)}`} className={`tile ${styles.pick}`}>
                <Pictogram src={w.pictogramUrl} alt="" label={w.root} size={80} />
                {w.root}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
