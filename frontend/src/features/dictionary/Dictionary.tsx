import { BookOpen, Hand, PlayCircle, Search } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";
import type { Word, WordMastery, WordStatus } from "../../api";
import { useWords } from "../../api/queries";
import { Button, ButtonLink } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { Pill, type PillTone } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { StatusMark } from "../../design/components/StatusMark";
import { STATUS_LABEL } from "../../design/paper";
import { WordSheet } from "../reading/WordSheet";
import styles from "./Dictionary.module.css";

type Filter = "all" | WordStatus;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tümü" },
  { id: "learned", label: "Öğrendiklerim" },
  { id: "learning", label: "Öğreniyorum" },
  { id: "unknown", label: "Zorlandıklarım" },
];
const TONE: Record<WordStatus, PillTone> = { learned: "green", learning: "coral", unknown: "neutral" };

const asWord = (w: WordMastery): Word => ({
  surface: w.root, root: w.root, isNew: true, pictogramUrl: w.pictogramUrl, signVideoUrl: w.signVideoUrl,
});

/** Öğrencinin kişisel sözlüğü: metinlerde karşılaştığı kelimeler. */
export default function Dictionary() {
  const { studentId = "" } = useParams();
  const { data: words, isPending, isError } = useWords(studentId);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Word | null>(null);

  if (isPending) return <Loading />;
  if (isError || !words) return <ErrorNote>Sözlük açılamadı.</ErrorNote>;

  const q = query.trim().toLocaleLowerCase("tr");
  const visible = words.filter((w) => (filter === "all" || w.status === filter) && (!q || w.root.includes(q)));
  const count = (f: Filter) => (f === "all" ? words.length : words.filter((w) => w.status === f).length);

  return (
    <>
      <h1 className={styles.title}>Sözlüğüm</h1>
      <label className={styles.search}>
        <Search size={20} aria-hidden="true" />
        <span className="visually-hidden">Kelime ara</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Kelime ara" />
      </label>

      <div className={styles.filters} role="group" aria-label="Kelimeleri süz">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={styles.filter} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} <span>{count(f.id)}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className={`card ${styles.empty}`}>Bu listede kelime yok.</p>
      ) : (
        <ul className={styles.list}>
          {visible.map((w) => (
            <li key={w.root} className={`card ${styles.word}`}>
              <Pictogram src={w.pictogramUrl} alt="" label={w.root} size={72} />
              <div className={styles.info}>
                <div className={styles.top}>
                  <h2>{w.root}</h2>
                  <Pill tone={TONE[w.status]}><StatusMark status={w.status} /> {STATUS_LABEL[w.status]}</Pill>
                </div>
              </div>
              <div className={styles.actions}>
                <Button variant="secondary" onClick={() => setOpen(asWord(w))}>
                  {w.signVideoUrl ? <PlayCircle size={20} aria-hidden="true" /> : <BookOpen size={20} aria-hidden="true" />}
                  {w.signVideoUrl ? "İzle" : "Kartı aç"}
                </Button>
                {w.status !== "learned" && (
                  <ButtonLink variant="tid" to={`/student/${studentId}/practice/${encodeURIComponent(w.root)}`}>
                    <Hand size={20} aria-hidden="true" /> Pratik
                  </ButtonLink>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <WordSheet word={open} onClose={() => setOpen(null)} />
    </>
  );
}
