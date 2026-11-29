import { ArrowRight, Hand, Image, SplitSquareHorizontal } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Word } from "../../api";
import { useAssignment, useReportWordTap, useSuffixes } from "../../api/queries";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { WordChip } from "../../design/components/WordChip";
import { splitWord } from "../../design/morph";
import { CATEGORY_COLOR, hasTrackedSuffix } from "../../design/suffix";
import styles from "./Reading.module.css";
import { WordSheet } from "./WordSheet";

export default function Reading() {
  const { studentId, assignmentId = "" } = useParams();
  const { data: assignment, isPending, isError } = useAssignment(assignmentId);
  const reportTap = useReportWordTap(assignmentId);
  const [showPictos, setShowPictos] = useState(true);
  const [showMorph, setShowMorph] = useState(true);
  const [openWord, setOpenWord] = useState<Word | null>(null);
  const { data: inventory } = useSuffixes();

  if (isPending) return <Loading />;
  if (isError || !assignment) return <ErrorNote>Ödev açılamadı.</ErrorNote>;

  const words = assignment.text.words;
  const newCount = new Set(words.filter((w) => w.isNew).map((w) => w.root)).size;

  // Kök·Ek kapalıyken kelime bölünmeden gösterilir
  const part = (w: Word) => (showMorph ? splitWord(w) : { root: w.surface, punctuation: "" });

  function open(word: Word) {
    setOpenWord(word);
    reportTap.mutate(word.root);
  }

  // Ek Köprüsü: envanterdeki eki taşıyan kelimenin eki kategori renginde
  function suffixColor(w: Word) {
    const code = w.suffixes?.find((s) => s.code)?.code;
    const sfx = inventory?.find((s) => s.code === code);
    return showMorph && sfx ? CATEGORY_COLOR[sfx.category].ink : undefined;
  }

  return (
    <div className={styles.page}>

      <section className={`card ${styles.top}`}>
        <h1 className={styles.title}>{assignment.title}</h1>
        <div className={styles.tools}>
          <Pill tone="amber">{newCount} yeni kelime</Pill>
          <span className={styles.switches}>
            <label className={styles.switch}>
              <input type="checkbox" checked={showPictos} onChange={(e) => setShowPictos(e.target.checked)} />
              <Image size={16} aria-hidden="true" /> Resimler
            </label>
            <label className={styles.switch}>
              <input type="checkbox" checked={showMorph} onChange={(e) => setShowMorph(e.target.checked)} />
              <SplitSquareHorizontal size={16} aria-hidden="true" /> Kök·Ek
            </label>
          </span>
        </div>
      </section>

      <section className={`card ${styles.textCard}`} aria-label="Metin">
        <p className={styles.hint}>
          <Hand size={18} aria-hidden="true" /> Sarı kelimeye dokun, işaretini gör
        </p>
        <p className={styles.text}>
          {words.map((w, i) => (
            <span key={i} className={styles.unit}>
              {showPictos && w.pictogramUrl && <Pictogram src={w.pictogramUrl} alt="" label={w.root} size="1.9em" />}
              {w.isNew ? (
                <WordChip parts={part(w)} selected={openWord?.root === w.root} onClick={() => open(w)}
                  ariaLabel={`${w.surface}: yeni kelime, kartı aç`} suffixColor={suffixColor(w)} />
              ) : hasTrackedSuffix(w) ? (
                // Bilinen kelime: kart açılır ama "bilmiyorum" sinyali gönderilmez
                <WordChip tone="plain" parts={part(w)} selected={openWord?.surface === w.surface}
                  onClick={() => setOpenWord(w)} ariaLabel={`${w.surface}: eki gör`} suffixColor={suffixColor(w)} />
              ) : (
                <WordChip tone="plain" parts={part(w)} />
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
