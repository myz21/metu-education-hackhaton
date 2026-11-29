import { ArrowDown, ArrowUp, BadgeAlert, LockOpen, PencilLine } from "lucide-react";
import { useState } from "react";
import type { Suffix, SuffixErrorType, SuffixReportRow } from "../../../api";
import { useReorderSuffixes, useSuffixes, useSuffixReport, useUnlockSuffix } from "../../../api/queries";
import { ErrorNote, Loading } from "../../../design/components/StateNote";
import { percent } from "../../../design/paper";
import { SUFFIX_STATUS_LABEL } from "../../../design/suffix";
import { SuffixTag } from "../SuffixTag";
import { BridgeEditor } from "./BridgeEditor";
import styles from "./SuffixMap.module.css";

const ERROR_LABEL: Record<Exclude<SuffixErrorType, "correct">, string> = {
  omission: "Eksik ek",
  wrongFunction: "Yanlış ek (işlev)",
  wrongForm: "Yanlış varyant (biçim)",
  extra: "Gereksiz ek",
};

const level = (p: number) => (p >= 0.8 ? styles.high : p >= 0.5 ? styles.mid : styles.low);

/** Öğretmen paneli: öğrencinin ek haritası, hata dağılımı, özet ve öğretmen kontrolleri. */
export function SuffixMapPanel({ studentId }: { studentId: string }) {
  const { data: report, isPending, isError } = useSuffixReport(studentId);
  const { data: inventory } = useSuffixes();
  const unlock = useUnlockSuffix(studentId);
  const reorder = useReorderSuffixes(studentId);
  const [editing, setEditing] = useState<Suffix | null>(null);

  if (isPending) return <Loading>Ek haritası yükleniyor</Loading>;
  if (isError || !report) return <ErrorNote>Ek haritası alınamadı.</ErrorNote>;

  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));
  const rows = [...report.rows].sort((a, b) => a.order - b.order);
  const totalErrors = Object.values(report.errorDistribution).reduce((a, b) => a + b, 0);

  function move(row: SuffixReportRow, delta: number) {
    const codes = rows.map((r) => r.code);
    const i = codes.indexOf(row.code);
    const j = i + delta;
    if (j < 0 || j >= codes.length) return;
    [codes[i], codes[j]] = [codes[j], codes[i]];
    reorder.mutate(codes);
  }

  return (
    <section className={`card ${styles.panel}`} aria-labelledby="suffix-map-heading">
      <div className={styles.head}>
        <h2 id="suffix-map-heading">Ek haritası</h2>
        <p className={styles.summary} role="status">{report.summary}</p>
      </div>

      <div className={styles.layout}>
        <table className={styles.grid}>
          <thead>
            <tr>
              <th scope="col">Ek</th>
              <th scope="col">Durum</th>
              <th scope="col">Anlamı</th>
              <th scope="col">Yazılışı</th>
              <th scope="col"><span className="visually-hidden">İşlemler</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const s = byCode.get(r.code);
              const locked = r.status === "locked";
              return (
                <tr key={r.code} className={locked && !r.unlocked ? styles.lockedRow : ""}>
                  <th scope="row">
                    <span className={styles.name}>
                      <SuffixTag suffix={s} text={s ? `-${s.allomorphs[0]}` : undefined} />
                      {r.label}
                    </span>
                    {!r.verified && (
                      <span className={styles.unverified}><BadgeAlert size={12} aria-hidden="true" /> TİD uzmanınca doğrulanacak</span>
                    )}
                  </th>
                  <td>{locked && r.unlocked ? "Açıldı" : SUFFIX_STATUS_LABEL[r.status]}</td>
                  <td><span className={`${styles.cell} ${locked ? styles.none : level(r.pFunction)}`}>{locked ? "–" : percent(r.pFunction)}</span></td>
                  <td><span className={`${styles.cell} ${locked ? styles.none : level(r.pForm)}`}>{locked ? "–" : percent(r.pForm)}</span></td>
                  <td className={styles.actions}>
                    {locked && !r.unlocked && (
                      <button type="button" className={styles.icon} onClick={() => unlock.mutate(r.code)}
                        title="Eki elle aç" aria-label={`${r.label}: eki elle aç`}>
                        <LockOpen size={16} aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" className={styles.icon} onClick={() => move(r, -1)} disabled={i === 0}
                      aria-label={`${r.label}: yukarı taşı`}><ArrowUp size={16} aria-hidden="true" /></button>
                    <button type="button" className={styles.icon} onClick={() => move(r, 1)} disabled={i === rows.length - 1}
                      aria-label={`${r.label}: aşağı taşı`}><ArrowDown size={16} aria-hidden="true" /></button>
                    {s && (
                      <button type="button" className={styles.icon} onClick={() => setEditing(s)}
                        aria-label={`${r.label}: köprü kartını düzenle`}><PencilLine size={16} aria-hidden="true" /></button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className={styles.side}>
          <h3>Hata türleri</h3>
          {totalErrors === 0 ? (
            <p className={styles.muted}>Henüz ek hatası yok.</p>
          ) : (
            <ul className={styles.errors}>
              {(Object.keys(ERROR_LABEL) as (keyof typeof ERROR_LABEL)[]).map((k) => {
                const n = report.errorDistribution[k] ?? 0;
                return (
                  <li key={k} className={k === "omission" ? styles.omission : ""}>
                    <span className={styles.errTop}><span>{ERROR_LABEL[k]}</span><span>{n} · {percent(n / totalErrors)}</span></span>
                    <span className={styles.errBar} aria-hidden="true"><span style={{ width: `${(n / totalErrors) * 100}%` }} /></span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className={styles.note}>Eksik ek, işitme engelli öğrencilerin Türkçe yazısında en sık görülen hata türüdür.</p>
        </div>
      </div>

      <BridgeEditor suffix={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

/** BEP önerisine eklenen ek hedefi: "Bu hafta: yönelme ekinde ünlü uyumu" */
export function SuffixGoal({ studentId }: { studentId: string }) {
  const { data } = useSuffixReport(studentId);
  if (!data?.goal) return null;
  return <p className={styles.goal}>{data.goal}</p>;
}
