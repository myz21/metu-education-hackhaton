import { useClassSuffixReport, useSuffixes } from "../../../api/queries";
import { SuffixTag } from "../SuffixTag";
import styles from "./SuffixMap.module.css";

/** Sınıf görünümü: hangi ekte sınıfın kaçta kaçı zorlanıyor. */
export function ClassSuffixCard() {
  const { data } = useClassSuffixReport();
  const { data: inventory } = useSuffixes();
  const rows = (data ?? []).filter((r) => r.practicing > 0 || r.struggling > 0);
  if (rows.length === 0) return null;
  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));

  return (
    <section className={`card ${styles.classCard}`} aria-labelledby="class-suffix-heading">
      <h2 id="class-suffix-heading">Eklerde sınıf</h2>
      <ul className={styles.classList}>
        {rows.sort((a, b) => b.struggling - a.struggling).map((r) => (
          <li key={r.code}>
            <SuffixTag suffix={byCode.get(r.code)} />
            <span className={styles.classLabel}>{r.label}</span>
            <span className={r.struggling > 0 ? styles.struggling : styles.muted}>
              {r.struggling > 0 ? `${r.struggling}/${r.total} zorlanıyor` : `${r.practicing} öğrenci çalışıyor`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
