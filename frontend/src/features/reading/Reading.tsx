import { ArrowRight, Hand, Image } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Word } from "../../api";
import { useAssignment, useReportWordTap } from "../../api/queries";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { WordChip } from "../../design/components/WordChip";
import { splitWord } from "../../design/morph";
import styles from "./Reading.module.css";
import { WordSheet } from "./WordSheet";

export default function Reading() {
  const { studentId, assignmentId = "" } = useParams();
  const { data: assignment, isPending, isError } = useAssignment(assignmentId);
  const reportTap = useReportWordTap(assignmentId);
  const [showPictos, setShowPictos] = useState(true);
  const [openWord, setOpenWord] = useState<Word | null>(null);

  if (isPending) return <Loading />;
  if (isError || !assignment) return <ErrorNote>Ödev açılamadı.</ErrorNote>;

  const words = assignment.text.words;
  const newCount = new Set(words.filter((w) => w.isNew).map((w) => w.root)).size;
  const ratio = assignment.text.newWordRatio;
  const knownPct = Math.round((1 - ratio) * 100);

  function open(word: Word) {
    setOpenWord(word);
    reportTap.mutate(word.root);
  }

  return (
    <div className={styles.page}>
      <section className={`card ${styles.fit}`} aria-label="Kelime uyumu">
        <span className={styles.fitLabel}>Sana göre hazırlandı</span>
        <div className={styles.fitRow}>
          <Pill tone="teal">%{knownPct} biliyorsun</Pill>
          <Pill tone="amber">{newCount} yeni kelime</Pill>
          <span className={styles.fitBar} aria-hidden="true">
            <span style={{ width: `${knownPct}%` }} />
          </span>
        </div>
      </section>

      <section className={`card ${styles.top}`}>
        <h1 className={styles.title}>{assignment.title}</h1>
        <div className={styles.tools}>
          <span className={styles.qCount}>{assignment.text.questions.length} soru seni bekliyor</span>
          <label className={styles.switch}>
            <input type="checkbox" checked={showPictos} onChange={(e) => setShowPictos(e.target.checked)} />
            <Image size={16} aria-hidden="true" /> Resimler {showPictos ? "açık" : "kapalı"}
          </label>
        </div>
      </section>

      <section className={`card ${styles.textCard}`} aria-label="Metin">
        <p className={styles.hint}>
          <Hand size={18} aria-hidden="true" /> Sarı kelimeye dokun, işaretini gör
        </p>
        <p className={styles.text}>
          {words.map((w, i) => (
            <span key={i} className={styles.unit}>
              {showPictos && w.pictogramUrl && <Pictogram src={w.pictogramUrl} alt="" size="1.9em" />}
              {w.isNew ? (
                <WordChip parts={splitWord(w)} selected={openWord?.root === w.root} onClick={() => open(w)}
                  ariaLabel={`${w.surface}: yeni kelime, kartı aç`} />
              ) : (
                <WordChip tone="plain" parts={splitWord(w)} />
              )}
            </span>
          ))}
        </p>
        <div className={styles.legend} aria-hidden="true">
          <span><WordChip tone="new">kök</WordChip> yeni kelime</span>
          <span><WordChip tone="plain" parts={{ root: "kök", suffix: "ek", punctuation: "" }} /> kök ve ek</span>
        </div>
      </section>

      <div className={styles.next}>
        <Link to={`/student/${studentId}/questions/${assignmentId}`} className={styles.cta}>
          <span className={styles.ctaIcon} aria-hidden="true"><Hand size={26} /></span>
          <span className={styles.ctaText}>
            <strong>Sorulara geç</strong>
            <span>{assignment.text.questions.length} soru · işaretle ya da dokunarak cevapla</span>
          </span>
          <span className={styles.ctaArrow} aria-hidden="true"><ArrowRight size={24} /></span>
        </Link>
      </div>

      <WordSheet word={openWord} onClose={() => setOpenWord(null)} />
    </div>
  );
}
