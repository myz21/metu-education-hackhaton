import { BookA, Hand, X } from "lucide-react";
import { Fragment, useState } from "react";
import type { Suffix, Word } from "../../api";
import { useSuffixes } from "../../api/queries";
import { ButtonLink } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { SignVideo } from "../../design/components/SignVideo";
import { morphPieces, suffixStyle } from "../../design/suffix";
import { BridgeCard } from "../suffixes/BridgeCard";
import styles from "./WordPanel.module.css";

interface Props {
  word: Word;
  studentId: string;
  onClose?: () => void;
  headingId?: string;
}

/**
 * Kelime analizi: kök + ekler, resim, TİD videosu ve pratiğe geçiş. Okumada ve sözlükte aynı.
 * Ek Köprüsü: envanterdeki ek kendi kategori renginde, dokununca köprü kartı açılır.
 */
export function WordPanel({ word, studentId, onClose, headingId = "word-title" }: Props) {
  const surface = word.surface.replace(/[.,!?]/g, "");
  const { data: inventory } = useSuffixes();
  const [bridge, setBridge] = useState<Suffix | null>(null);
  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));
  const pieces = morphPieces(word);
  const coded = pieces.some((p) => p.code && byCode.has(p.code));

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <Pictogram src={word.pictogramUrl} alt="" size={48} />
        <div className={styles.titleBlock}>
          <h2 id={headingId}>{surface}</h2>
          {word.isNew && <Pill tone="amber">Yeni kelime</Pill>}
        </div>
        {onClose && (
          <button type="button" className={styles.close} onClick={onClose} aria-label="Kapat">
            <X size={22} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={styles.morph}>
        {pieces.map((p, i) => {
          if (!p.isSuffix) return <span key={i} className={`${styles.part} ${styles.root}`}><small>Kök</small>{p.text}</span>;
          const sfx = p.code ? byCode.get(p.code) : undefined;
          return (
            <Fragment key={i}>
              <span className={styles.plus} aria-hidden="true">+</span>
              {sfx ? (
                <button type="button" className={`${styles.part} ${styles.coded}`} style={suffixStyle(sfx)}
                  onClick={() => setBridge(sfx)} aria-label={`Ek ${p.text}: ${sfx.childLabel}. Köprü kartını aç`}>
                  <small>{sfx.code}</small>{p.text}
                  <span className={styles.child}>{sfx.childLabel}</span>
                </button>
              ) : (
                <span className={`${styles.part} ${styles.suffix}`}><small>Ek</small>{p.text}</span>
              )}
            </Fragment>
          );
        })}
      </div>
      {coded && <p className={styles.meaning}>Renkli eke dokun: işaret dilinde nasıl söylendiğini gör.</p>}
      {!coded && word.suffix && <p className={styles.meaning}>{word.suffix}: {word.suffixMeaning}</p>}

      <div className={styles.media}>
        <div className={styles.picto}>
          <span className={styles.label}>Resim</span>
          <Pictogram src={word.pictogramUrl} alt={word.root} size={112} />
        </div>
        <SignVideo src={word.signVideoUrl} word={word.root} />
      </div>

      <div className={styles.actions}>
        <ButtonLink to={`/student/${studentId}/words`} variant="secondary">
          <BookA size={20} aria-hidden="true" /> Sözlüğüm
        </ButtonLink>
        <ButtonLink to={`/student/${studentId}/practice/${encodeURIComponent(word.root)}`} variant="tid">
          <Hand size={20} aria-hidden="true" /> Pratik
        </ButtonLink>
      </div>

      <BridgeCard suffix={bridge} onClose={() => setBridge(null)} studentId={studentId} />
    </div>
  );
}
