import { BadgeAlert, Clock, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Suffix } from "../../api";
import { useIntroduceSuffix } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { suffixStyle } from "../../design/suffix";
import styles from "./BridgeCard.module.css";
import { SuffixTag } from "./SuffixTag";

const TIME_GLOSSES = new Set(["DÜN", "BUGÜN", "YARIN", "ŞİMDİ"]);

interface Props {
  suffix: Suffix | null;
  onClose: () => void;
  /** Öğrenci ekranında verilir: kart açılınca ek "tanıştı" olur */
  studentId?: string;
  /** Öğretmen ekranında: doğrulanmamış köprüye "TİD uzmanınca doğrulanacak" etiketi */
  teacher?: boolean;
}

/**
 * Köprü kartı: solda TİD tarafı (stratejiyi taşıyan işaret vurgulu), sağda Türkçe cümle (ek renkli ve parlıyor),
 * arada TİD işaretinden Türkçedeki eke giden animasyonlu ok. Ölçüm yapmaz.
 */
export function BridgeCard({ suffix, onClose, studentId, teacher }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const introduce = useIntroduceSuffix(studentId ?? "");
  const introduced = useRef<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (suffix && !dialog.open) dialog.showModal();
    if (!suffix && dialog.open) dialog.close();
  }, [suffix]);

  useEffect(() => {
    if (suffix && studentId && introduced.current !== suffix.code) {
      introduced.current = suffix.code;
      introduce.mutate(suffix.code);
    }
    if (!suffix) introduced.current = null;
  }, [suffix, studentId, introduce]);

  const b = suffix?.bridge;
  const words = b?.turkish.split(" ") ?? [];

  return (
    <dialog ref={ref} className={styles.sheet} onClose={onClose} aria-labelledby="bridge-title"
      onClick={(e) => e.target === ref.current && onClose()}>
      {suffix && b && (
        <div className={styles.body} style={suffixStyle(suffix)}>
          <div className={styles.head}>
            <SuffixTag suffix={suffix} text={`-${b.turkishHighlight.suffix}`} size="md" />
            <h2 id="bridge-title">{suffix.childLabel}</h2>
            <button type="button" className={styles.close} onClick={onClose} aria-label="Kapat">
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          {teacher && !b.verified && (
            <p className={styles.unverified}><BadgeAlert size={16} aria-hidden="true" /> TİD uzmanınca doğrulanacak</p>
          )}

          <div className={styles.bridge}>
            <section className={styles.tid} aria-label="TİD">
              <span className={styles.side}>TİD</span>
              <ol className={styles.glosses}>
                {b.tidGloss.map((g, i) => (
                  <li key={i} className={i === b.tidHighlightIndex ? styles.glossOn : styles.gloss}>
                    {TIME_GLOSSES.has(g) && <Clock size={14} aria-hidden="true" />}
                    {g}
                  </li>
                ))}
              </ol>
            </section>

            <svg className={styles.arrow} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 20 C 30 2, 70 2, 92 20" />
              <path className={styles.head2} d="M84 12 L 94 20 L 84 28" />
            </svg>

            <section className={styles.tr} aria-label="Türkçe">
              <span className={styles.side}>Türkçe</span>
              <p className={styles.sentence}>
                {words.map((w, i) => {
                  const bare = w.replace(/[.,!?]/g, "");
                  if (bare !== b.turkishHighlight.word) return <span key={i}>{w} </span>;
                  const cut = bare.length - b.turkishHighlight.suffix.length;
                  return (
                    <span key={i} className={styles.target}>
                      {bare.slice(0, cut)}<mark className={styles.glow}>{bare.slice(cut)}</mark>{w.slice(bare.length)}{" "}
                    </span>
                  );
                })}
              </p>
            </section>
          </div>

          <p className={styles.strategy}>{b.strategy}</p>
          <Button size="large" block onClick={onClose}>Anladım</Button>
        </div>
      )}
    </dialog>
  );
}
