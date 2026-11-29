import { Hand, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import type { Suffix, Word } from "../../api";
import { useSuffixes } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { morphPieces, suffixStyle } from "../../design/suffix";
import { SignVideo } from "../../sign/SignVideo";
import { BridgeCard } from "../suffixes/BridgeCard";
import styles from "./WordSheet.module.css";

interface Props {
  word: Word | null;
  onClose: () => void;
}

// Kelime kartı: kök + ekler (Ek Köprüsü: her ek kendi renginde, dokununca köprü kartı), pictogram ve TİD videosu.
export function WordSheet({ word, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const { studentId } = useParams();
  const { data: inventory } = useSuffixes();
  const [bridge, setBridge] = useState<Suffix | null>(null);
  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));
  const pieces = word ? morphPieces(word) : [];
  const coded = pieces.some((p) => p.code && byCode.has(p.code));

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (word && !dialog.open) dialog.showModal();
    if (!word && dialog.open) dialog.close();
  }, [word]);

  return (
    <>
    <dialog ref={ref} className={styles.sheet} onClose={onClose} aria-labelledby="word-title"
      onClick={(e) => e.target === ref.current && onClose()}>
      {word && (
        <div className={styles.body}>
          <div className={styles.head}>
            <h2 id="word-title">{word.surface.replace(/[.,!?]/g, "")}</h2>
            <button type="button" className={styles.close} onClick={onClose} aria-label="Kapat">
              <X size={22} aria-hidden="true" />
            </button>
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
            <div className={styles.video}>
              <span className={styles.label}>TİD video</span>
              <div className={styles.videoBody}>
                {word.signVideoUrl ? (
                  <SignVideo src={word.signVideoUrl} label={word.root} />
                ) : (
                  <>
                    <Hand size={32} aria-hidden="true" />
                    <span>Bu kelimenin videosu henüz eklenmedi</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <Button size="large" block onClick={onClose}>Anladım</Button>
        </div>
      )}
    </dialog>
    <BridgeCard suffix={bridge} onClose={() => setBridge(null)} studentId={studentId} />
    </>
  );
}
