import { ArrowRight, Check, Hand, Image, MessageCircleQuestion, SplitSquareHorizontal } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Word } from "../../api";
import { useAssignment, useReportWordTap, useSuffixes } from "../../api/queries";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { StepProgress } from "../../design/components/StepProgress";
import { WordChip } from "../../design/components/WordChip";
import { splitWord } from "../../design/morph";
import { CATEGORY_COLOR, hasTrackedSuffix } from "../../design/suffix";
import styles from "./Reading.module.css";
import { WordSheet } from "./WordSheet";

const PICTO_PREF = "kopru-read-pictos";

/** Resimli okuma tercihi bu cihazda hatırlanır. Depolama kapalıysa resimler açık başlar. */
function readPictoPref() {
  try {
    return localStorage.getItem(PICTO_PREF) !== "off";
  } catch {
    return true;
  }
}

function savePictoPref(on: boolean) {
  try {
    localStorage.setItem(PICTO_PREF, on ? "on" : "off");
  } catch {
    // Gizli pencere ya da kapalı depolama: tercih sadece bu oturumda geçerli
  }
}

export default function Reading() {
  const { studentId = "", assignmentId = "" } = useParams();
  const { data: assignment, isPending, isError } = useAssignment(assignmentId);
  const reportTap = useReportWordTap(assignmentId);
  const [showPictos, setShowPictos] = useState(readPictoPref);
  const [showMorph, setShowMorph] = useState(true);
  const [openWord, setOpenWord] = useState<Word | null>(null);
  const { data: inventory } = useSuffixes();

  if (isPending) return <Loading />;
  if (isError || !assignment) return <ErrorNote>Ödev açılamadı.</ErrorNote>;

  const words = assignment.text.words;
  const newWords = [...new Map(words.filter((w) => w.isNew).map((w) => [w.root, w])).values()];
  const pictureWords = [...new Map(words.filter((w) => w.pictogramUrl).map((w) => [w.root, w])).values()];
  const withVideo = pictureWords.filter((w) => w.signVideoUrl).length;
  const questionCount = assignment.text.questions.length;

  // Kök·Ek kapalıyken kelime bölünmeden gösterilir
  const part = (w: Word) => (showMorph ? splitWord(w) : { root: w.surface, punctuation: "" });

  function open(word: Word) {
    setOpenWord(word);
    if (word.isNew) reportTap.mutate(word.root);
  }

  // Ek Köprüsü: envanterdeki eki taşıyan kelimenin eki kategori renginde
  function suffixColor(w: Word) {
    const code = w.suffixes?.find((s) => s.code)?.code;
    const sfx = inventory?.find((s) => s.code === code);
    return showMorph && sfx ? CATEGORY_COLOR[sfx.category].ink : undefined;
  }

  return (
    <div className={styles.page}>
      <StepProgress current={1} total={3} label="Okuma" />

      <section className={`card ${styles.top}`}>
        <div className={styles.badges}>
          <Pill tone="amber">{newWords.length} yeni kelime</Pill>
          <Pill tone="neutral"><MessageCircleQuestion size={14} aria-hidden="true" /> {questionCount} soru</Pill>
          {withVideo > 0 && <Pill tone="teal"><Hand size={14} aria-hidden="true" /> {withVideo} TİD video</Pill>}
        </div>
        <h1 className={styles.title}>{assignment.title}</h1>
        <div className={styles.switches}>
          <label className={styles.switch}>
            <input type="checkbox" checked={showPictos}
              onChange={(e) => { setShowPictos(e.target.checked); savePictoPref(e.target.checked); }} />
            <span className={styles.tick} aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
            <Image size={16} aria-hidden="true" /> Resimler
          </label>
          <label className={styles.switch}>
            <input type="checkbox" checked={showMorph} onChange={(e) => setShowMorph(e.target.checked)} />
            <span className={styles.tick} aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
            <SplitSquareHorizontal size={16} aria-hidden="true" /> Kök·Ek
          </label>
        </div>
      </section>

      {showPictos && pictureWords.length > 0 && (
        <section className={`card ${styles.story}`} aria-labelledby="story-heading">
          <h2 id="story-heading" className={styles.sectionTitle}>Hikâyedeki kelimeler</h2>
          <ul className={styles.storyGrid}>
            {pictureWords.map((w) => (
              <li key={w.root}>
                <button type="button" className={`tile ${styles.storyItem}`} data-new={w.isNew} onClick={() => open(w)}
                  aria-label={`${w.root}${w.isNew ? ", yeni kelime" : ""}: kartı aç`}>
                  <Pictogram src={w.pictogramUrl} alt="" size={64} />
                  <WordChip tone={w.isNew ? "new" : "plain"}>{w.root}</WordChip>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`card ${styles.textCard}`} aria-label="Metin">
        <p className={styles.hint}>
          <Hand size={18} aria-hidden="true" /> Sarı kelimeye dokun, kökünü ve işaretini gör
        </p>
        <p className={styles.text}>
          {words.map((w, i) => (
            <span key={i} className={styles.unit}>
              {showPictos && w.pictogramUrl && <Pictogram src={w.pictogramUrl} alt="" label={w.root} size="1.9em" />}
              {w.isNew ? (
                <WordChip parts={part(w)} selected={openWord?.root === w.root} onClick={() => open(w)}
                  ariaLabel={`${w.surface}: yeni kelime, analizi aç`} suffixColor={suffixColor(w)} />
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

      {/* Kelime kartı açılır pencerede: okuma yeri kaybolmaz */}
      <WordSheet word={openWord} onClose={() => setOpenWord(null)} />

      <Link to={`/student/${studentId}/questions/${assignmentId}`} className={styles.cta}>
        <span className={styles.ctaIcon} aria-hidden="true"><Hand size={26} /></span>
        <span className={styles.ctaText}>
          <strong>Okuma soruları</strong>
          <span>{questionCount} soru hazır · kamerayla işaret yaparak ya da dokunarak cevapla</span>
        </span>
        <span className={styles.ctaArrow} aria-hidden="true"><ArrowRight size={24} /></span>
      </Link>
    </div>
  );
}
