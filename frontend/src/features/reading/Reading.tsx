import { ArrowRight, Hand } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";
import type { Word } from "../../api";
import { useAssignment, useReportWordTap } from "../../api/queries";
import { ButtonLink } from "../../design/components/Button";
import { PaperStrip } from "../../design/components/PaperStrip";
import { Pictogram } from "../../design/components/Pictogram";
import { ErrorNote, Loading } from "../../design/components/StateNote";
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

  function open(word: Word) {
    setOpenWord(word);
    reportTap.mutate(word.root);
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{assignment.title}</h1>
      <div className={styles.tools}>
        <span className={styles.hint}>
          <Hand size={20} aria-hidden="true" /> Sarı kelimeye dokun
        </span>
        <label className={styles.switch}>
          <input type="checkbox" checked={showPictos} onChange={(e) => setShowPictos(e.target.checked)} />
          Resimler
        </label>
      </div>

      <p className={`paper-sheet ${styles.text}`}>
        {assignment.text.words.map((w, i) => (
          <span key={i} className={styles.unit}>
            {showPictos && w.pictogramUrl && <Pictogram src={w.pictogramUrl} alt="" size="1.9em" />}
            {w.isNew ? (
              <PaperStrip seed={w.root} lifted={openWord?.root === w.root} onClick={() => open(w)}
                ariaLabel={`${w.surface}: yeni kelime, kartı aç`}>
                {w.surface}
              </PaperStrip>
            ) : (
              <span>{w.surface}</span>
            )}
          </span>
        ))}
      </p>

      <div className={styles.next}>
        <ButtonLink to={`/student/${studentId}/questions/${assignmentId}`} size="large" block>
          Sorulara geç <ArrowRight size={24} aria-hidden="true" />
        </ButtonLink>
      </div>

      <WordSheet word={openWord} onClose={() => setOpenWord(null)} />
    </div>
  );
}
