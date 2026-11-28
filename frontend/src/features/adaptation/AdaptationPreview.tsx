import { ArrowLeft, CircleAlert, CircleCheck, Send } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import type { AdaptedText } from "../../api";
import { useAdaptation, usePublishAdaptation } from "../../api/queries";
import { Button, ButtonLink } from "../../design/components/Button";
import { Avatar } from "../../design/components/Avatar";
import { Pill } from "../../design/components/Pill";
import { WordChip } from "../../design/components/WordChip";
import { splitWord } from "../../design/morph";
import { Loading } from "../../design/components/StateNote";
import { percent, percentPrecise } from "../../design/paper";
import styles from "./AdaptationPreview.module.css";

interface ColumnProps {
  adaptation: AdaptedText;
  limit: number;
  activeRoot: string | null;
  onFocusRoot: (root: string | null) => void;
}

function StudentColumn({ adaptation, limit, activeRoot, onFocusRoot }: ColumnProps) {
  const { student, words, questions, newWordRatio } = adaptation;
  const newWords = words.filter((w) => w.isNew);
  const over = newWordRatio > limit;
  // Yuvarlanınca sınıra eşit görünüyorsa ondalığı göster (%9,5 gibi)
  const shown = percent(newWordRatio) === percent(limit) ? percentPrecise(newWordRatio) : percent(newWordRatio);
  const uniqueNew = [...new Map(newWords.map((w) => [w.root, w])).values()];

  return (
    <article className={`card ${styles.column} ${over ? styles.over : ""}`} aria-labelledby={`col-${student.id}`}>
      <header className={styles.colHead}>
        <Avatar studentId={student.id} name={student.name} size={44} />
        <div>
          <h2 id={`col-${student.id}`} className={styles.name}>{student.name}</h2>
          <p className={styles.known}>{student.knownWordCount} kelime biliyor</p>
        </div>
      </header>

      <div className={styles.measure}>
        <div className={styles.pills}>
          <Pill tone="teal">Bilinen {percent(1 - newWordRatio)}</Pill>
          <Pill tone="amber">Yeni {shown} · {newWords.length} kelime</Pill>
        </div>
        <div className={styles.track} role="img"
          aria-label={`Bilinen ${percent(1 - newWordRatio)}, yeni ${shown}, sınır ${percent(limit)}`}>
          <span className={styles.knownFill} style={{ width: `${(1 - newWordRatio) * 100}%` }} />
          <span className={styles.newFill} style={{ width: `${newWordRatio * 100}%` }} />
          <span className={styles.limitLine} style={{ left: `${(1 - limit) * 100}%` }} />
        </div>
        <p className={styles.verdict}>
          {over ? <CircleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
          {over ? `Yeni kelime sınırın üstünde (${percent(limit)})` : `Yeni kelime sınırın altında (${percent(limit)})`}
        </p>
      </div>

      <p className={styles.text}>
        {words.map((w, i) =>
          w.isNew ? (
            <WordChip key={i} parts={splitWord(w)} selected={activeRoot === w.root}
              onClick={() => onFocusRoot(activeRoot === w.root ? null : w.root)}
              ariaLabel={`${w.surface}: yeni kelime, kökü ${w.root}`} />
          ) : (
            <span key={i} className={`${styles.word} ${activeRoot === w.root ? styles.match : ""}`}>{w.surface}</span>
          ),
        )}
      </p>

      {uniqueNew.length > 0 && (
        <section className={styles.newWords}>
          <h3>Yeni kelimeler</h3>
          <ul className={styles.newList}>
            {uniqueNew.map((w) => (
              <li key={w.root}>
                <WordChip parts={splitWord(w)} selected={activeRoot === w.root} />
                {w.suffix && <span className={styles.morph}>{w.suffix}: {w.suffixMeaning}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.questions}>
        <h3>Sorular</h3>
        <ol>
          {questions.map((q) => (
            <li key={q.id}>
              {q.text} <span className={styles.answer}>· cevap: {q.options.find((o) => o.sign === q.answer)?.label}</span>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}

function OriginalText({ text, activeRoot }: { text: string; activeRoot: string | null }) {
  const count = text.trim().split(/\s+/).length;
  return (
    <details className={styles.original}>
      <summary>
        <strong>Orijinal metin</strong>
        <span className={styles.excerpt}>{text}</span>
        <span className={styles.wordCount}>{count} kelime</span>
      </summary>
      <p>
        {text.split(/(\s+)/).map((token, i) =>
          activeRoot && token.toLocaleLowerCase("tr").startsWith(activeRoot) ? (
            <mark key={i} className={styles.match}>{token}</mark>
          ) : (
            token
          ),
        )}
      </p>
    </details>
  );
}

export default function AdaptationPreview() {
  const { textId = "" } = useParams();
  const { data: result, isPending } = useAdaptation(textId);
  const [activeRoot, setActiveRoot] = useState<string | null>(null);
  const publish = usePublishAdaptation();

  if (isPending) return <Loading>Metinler yükleniyor</Loading>;
  if (!result) {
    return (
      <div className={styles.empty}>
        <h1>Önizlenecek metin yok</h1>
        <p>Önce bir metin yükleyin, Köprü onu öğrencileriniz için uyarlasın.</p>
        <ButtonLink to="/teacher/upload">Metin yükle</ButtonLink>
      </div>
    );
  }

  const questionCount = result.adaptations[0]?.questions.length ?? 0;
  const columnsStyle = { "--count": result.adaptations.length } as CSSProperties;

  return (
    <>
      <Link to="/teacher/upload" className={styles.back}>
        <ArrowLeft size={18} aria-hidden="true" /> Metni düzenle
      </Link>
      <div className={styles.head}>
        <div>
          <h1>{result.title}</h1>
          <p>{result.adaptations.length} öğrenci için {result.adaptations.length} farklı metin. Sarı kelimeler o öğrenci için yeni.</p>
        </div>
      </div>

      <OriginalText text={result.original} activeRoot={activeRoot} />

      <div className={styles.columns} style={columnsStyle} role="region" aria-label="Öğrenci metinleri">
        {result.adaptations.map((a) => (
          <StudentColumn key={a.student.id} adaptation={a} limit={result.newWordLimit}
            activeRoot={activeRoot} onFocusRoot={setActiveRoot} />
        ))}
      </div>

      <div className={styles.actions}>
        {publish.isSuccess ? (
          <>
            <p className={styles.sent} role="status">
              <CircleCheck size={24} aria-hidden="true" /> Gönderildi. Öğrenciler ödevi görebilir.
            </p>
            <ButtonLink to="/teacher" variant="secondary">Sınıfa dön</ButtonLink>
          </>
        ) : (
          <>
            <p className={styles.summary}>
              <strong>{result.adaptations.length} öğrenci</strong> · her metinde {questionCount} soru
            </p>
            <Button size="large" disabled={publish.isPending} onClick={() => publish.mutate(result.textId)}>
              <Send size={20} aria-hidden="true" /> {publish.isPending ? "Gönderiliyor" : "Ödev olarak gönder"}
            </Button>
          </>
        )}
      </div>
    </>
  );
}
