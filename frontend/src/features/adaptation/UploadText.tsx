import { Camera, Check, Circle, LoaderCircle, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SAMPLE_TEXT, SAMPLE_TITLE } from "../../api/mock";
import { useAdaptText, useStudents } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { Avatar } from "../../design/components/Avatar";
import { WordChip } from "../../design/components/WordChip";
import styles from "./UploadText.module.css";

const LIMITS = [0.05, 0.1, 0.15];

const STEPS = [
  "Metin her öğrenci için sadeleştiriliyor",
  "Kelimelerin kökleri çıkarılıyor",
  "Yeni kelime oranı ölçülüyor",
  "Sorular hazırlanıyor",
];

function AdaptProgress() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 600);
    return () => clearInterval(id);
  }, []);

  return (
    <ol className={styles.steps} aria-live="polite">
      {STEPS.map((label, i) => {
        const state = i < step ? "done" : i === step ? "active" : "waiting";
        return (
          <li key={label} className={styles.step} data-state={state}>
            <span className={styles.stepIcon} aria-hidden="true">
              {state === "done" && <Check size={22} />}
              {state === "active" && <LoaderCircle size={22} className={styles.spin} />}
              {state === "waiting" && <Circle size={14} />}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

export default function UploadText() {
  const { data: students = [] } = useStudents();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string[] | null>(null);
  const [limit, setLimit] = useState(0.1);
  const [ocrState, setOcrState] = useState<"idle" | "reading" | "done">("idle");
  const adapt = useAdaptText();
  const navigate = useNavigate();
  // Öğretmen panelinden "Bu kelimelerle metin hazırla" ile gelindiyse
  const targetWords = (useLocation().state as { targetWords?: string[] } | null)?.targetWords ?? [];

  const chosen = selected ?? students.map((s) => s.id);
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  function toggle(id: string) {
    setSelected(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  }

  // Sahte OCR: gerçekte fotoğraf ML servisine gider.
  function readPhoto() {
    setOcrState("reading");
    setTimeout(() => {
      setTitle(SAMPLE_TITLE);
      setText(SAMPLE_TEXT);
      setOcrState("done");
    }, 1200);
  }

  function submit() {
    adapt.mutate(
      { title, text, studentIds: chosen, newWordLimit: limit, targetWords },
      { onSuccess: (result) => navigate(`/teacher/preview/${result.textId}`) },
    );
  }

  const canSubmit = wordCount > 0 && chosen.length > 0 && !adapt.isPending;

  return (
    <>
      <div className={styles.head}>
        <h1>Yeni metin</h1>
        <p>Ders kitabındaki metni yapıştırın ya da fotoğrafını çekin. Köprü her öğrenci için ayrı bir okuma metni hazırlar.</p>
      </div>

      <div className={styles.layout}>
        <section className={`card ${styles.panel}`} aria-labelledby="text-heading">
          <h2 id="text-heading">Metin</h2>
          <div className={styles.field}>
            <label htmlFor="title">Başlık</label>
            <input id="title" className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="Ör. Ayşe kütüphanede" />
          </div>
          <div className={styles.field}>
            <label htmlFor="text">Metin</label>
            <textarea id="text" className={styles.textarea} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="Metni buraya yapıştırın" />
          </div>
          <div className={styles.textTools}>
            <span className={styles.photo}>
              <Button variant="secondary" tabIndex={-1}>
                <Camera size={20} aria-hidden="true" />
                {ocrState === "reading" ? "Fotoğraf okunuyor" : "Fotoğraftan al"}
              </Button>
              <input type="file" accept="image/*" capture="environment" aria-label="Fotoğraftan al"
                onChange={(e) => e.target.files?.length && readPhoto()} />
            </span>
            <span className={styles.wordCount}>{wordCount} kelime</span>
          </div>
          {targetWords.length > 0 && (
            <div className={styles.targets}>
              <span>Öğrencilerin zorlandığı kelimeler. Bu metinde geçenler sarı:</span>
              {targetWords.map((w) => (
                <WordChip key={w} tone={text.toLocaleLowerCase("tr").includes(w) ? "new" : "plain"}>{w}</WordChip>
              ))}
            </div>
          )}
          {ocrState === "done" && (
            <p className={styles.ocrNote} role="status">
              <Sparkles size={18} aria-hidden="true" />
              Fotoğraftaki metin okundu. Yanlış okunan kelimeleri düzeltebilirsiniz.
            </p>
          )}
        </section>

        <section className={`card ${styles.panel}`} aria-labelledby="who-heading">
          <h2 id="who-heading">Kimler için?</h2>
          {adapt.isPending ? (
            <AdaptProgress />
          ) : (
            <>
              <fieldset className={styles.students}>
                <legend className="visually-hidden">Öğrenciler</legend>
                {students.map((s) => (
                  <label key={s.id} className={styles.check}>
                    <input type="checkbox" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} />
                    <Avatar studentId={s.id} name={s.name} size={32} />
                    <span className={styles.name}>{s.name}</span>
                    <span className={styles.known}>{s.knownWordCount} kelime</span>
                  </label>
                ))}
              </fieldset>

              <fieldset className={styles.limit}>
                <legend>Yeni kelime sınırı</legend>
                <div className={styles.segments}>
                  {LIMITS.map((l) => (
                    <label key={l}>
                      <input type="radio" name="limit" checked={limit === l} onChange={() => setLimit(l)} />
                      %{Math.round(l * 100)}
                    </label>
                  ))}
                </div>
                <p className={styles.hint}>
                  Her {Math.round(1 / limit)} kelimeden en çok 1'i öğrencinin bilmediği bir kelime olur.
                </p>
              </fieldset>
            </>
          )}

          <Button size="large" block disabled={!canSubmit} onClick={submit}>
            {adapt.isPending ? "Uyarlanıyor" : `${chosen.length} öğrenci için uyarla`}
          </Button>
          {adapt.isError && <p className={styles.error} role="alert">Uyarlama yapılamadı. Tekrar deneyin.</p>}
        </section>
      </div>
    </>
  );
}
