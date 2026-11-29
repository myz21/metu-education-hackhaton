import { Camera, FileText, LoaderCircle, Sparkles } from "lucide-react";
import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { AdaptationResult } from "../../api";
import { SAMPLE_TEXT, SAMPLE_TITLE } from "../../api/mock";
import { sampleText } from "../../api/mockAdapt";
import { useAdaptText, useStudents } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { Avatar } from "../../design/components/Avatar";
import { WordChip } from "../../design/components/WordChip";
import { AdaptGeneration } from "./AdaptGeneration";
import styles from "./UploadText.module.css";

const LIMITS = [0.05, 0.1, 0.15];

/** "ders_kitabi-sayfa-12.txt" → "Ders kitabi sayfa 12" */
const titleFromFile = (name: string) => {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return base.charAt(0).toLocaleUpperCase("tr") + base.slice(1);
};

export default function UploadText() {
  const { data: students = [] } = useStudents();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string[] | null>(null);
  const [limit, setLimit] = useState(0.1);
  const [ocrState, setOcrState] = useState<"idle" | "reading">("idle");
  const [fileState, setFileState] = useState<"idle" | "reading">("idle");
  const [note, setNote] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<AdaptationResult | null>(null);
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
      setOcrState("idle");
      setNote("Fotoğraftaki metin okundu. Yanlış okunan kelimeleri düzeltebilirsiniz.");
    }, 800);
  }

  // Düz metin dosyası okunur. PDF ve Word'den metin çıkarma henüz yok: demo için örnek metin yüklenir.
  async function readFile(file: File) {
    if (/\.(txt|md)$/i.test(file.name) || file.type === "text/plain") {
      setText((await file.text()).trim());
      if (!title.trim()) setTitle(titleFromFile(file.name));
      setNote(`"${file.name}" dosyasındaki metin alındı.`);
      return;
    }
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
      setFileState("reading");
      setNote(null);
      try {
        let pdfToText: typeof import("./pdfText").pdfToText;
        try {
          ({ pdfToText } = await import("./pdfText")); // pdf.js sadece gerektiğinde yüklenir
        } catch (err) {
          console.error(err);
          setNote("PDF okuyucu yüklenemedi. Sayfayı yenileyip tekrar deneyin.");
          return;
        }
        // Tarama en az birkaç saniye görünsün: öğretmen metnin okunduğunu fark etsin
        const [pdf] = await Promise.all([pdfToText(file), new Promise((r) => setTimeout(r, 1000))]);
        if (!pdf.text) {
          setNote(`"${file.name}" taranmış bir sayfa gibi, içinde seçilebilir metin yok. "Fotoğraftan al" ile deneyin.`);
          return;
        }
        setText(pdf.text);
        setTitle(pdf.title ?? (title.trim() || titleFromFile(file.name)));
        setNote(`"${file.name}" dosyasındaki metin alındı. Yanlış okunan yerleri düzeltebilirsiniz.`);
      } catch (err) {
        console.error(err);
        setNote(`"${file.name}" açılamadı. Dosya bozuk ya da şifreli olabilir.`);
      } finally {
        setFileState("idle");
      }
      return;
    }
    // Word'den metin çıkarma henüz yok: demo için örnek metin yüklenir
    const sample = sampleText();
    setTitle(sample.title);
    setText(sample.text);
    setNote(`Bu demo sürümü Word dosyalarından metin çıkarmıyor. "${file.name}" yerine örnek bir metin yüklendi.`);
  }

  function submit() {
    setGenerating(true);
    setResult(null);
    adapt.mutate(
      { title, text, studentIds: chosen, newWordLimit: limit, targetWords },
      { onSuccess: setResult, onError: () => setGenerating(false) },
    );
  }

  const finish = useCallback(() => {
    if (result) navigate(`/teacher/preview/${result.textId}`);
  }, [result, navigate]);

  if (generating) {
    return (
      <AdaptGeneration title={title} wordCount={wordCount} students={students.filter((s) => chosen.includes(s.id))}
        done={!!result} onFinished={finish} />
    );
  }

  const canSubmit = wordCount > 0 && chosen.length > 0 && !adapt.isPending;

  return (
    <>
      <div className={styles.head}>
        <h1>Yeni metin</h1>
        <p>Ders kitabındaki metni yapıştırın, dosyadan alın ya da fotoğrafını çekin. Köprü her öğrenci için ayrı bir okuma metni hazırlar.</p>
      </div>

      <div className={styles.layout}>
        <section className={`card ${styles.panel}`} aria-labelledby="text-heading">
          <h2 id="text-heading">Metin</h2>
          <div className={styles.field}>
            <label htmlFor="title">Başlık</label>
            <input id="title" className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="Ör. Ayşe hastanede" />
          </div>
          <div className={styles.field}>
            <label htmlFor="text">Metin</label>
            <div className={styles.textBox}>
              <textarea id="text" className={styles.textarea} value={text} onChange={(e) => setText(e.target.value)}
                placeholder="Metni buraya yapıştırın" readOnly={fileState === "reading"} />
              {fileState === "reading" && (
                <div className={styles.scan} role="status">
                  <span className={styles.scanLine} aria-hidden="true" />
                  <span className={styles.scanLabel}>
                    <LoaderCircle size={20} className={styles.spin} aria-hidden="true" /> PDF taranıyor
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className={styles.textTools}>
            <div className={styles.importButtons}>
              <span className={styles.photo}>
                <Button variant="secondary" tabIndex={-1}>
                  <Camera size={20} aria-hidden="true" />
                  {ocrState === "reading" ? "Fotoğraf okunuyor" : "Fotoğraftan al"}
                </Button>
                <input type="file" accept="image/*" capture="environment" aria-label="Fotoğraftan al"
                  onChange={(e) => e.target.files?.length && readPhoto()} />
              </span>
              <span className={styles.photo}>
                <Button variant="secondary" tabIndex={-1}>
                  <FileText size={20} aria-hidden="true" />
                  {fileState === "reading" ? "Taranıyor" : "Dosyadan al"}
                </Button>
                <input type="file" accept=".txt,.md,.pdf,.doc,.docx,text/plain,application/pdf" aria-label="Dosyadan al"
                  disabled={fileState === "reading"}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
              </span>
            </div>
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
          {note && (
            <p className={styles.ocrNote} role="status">
              <Sparkles size={18} aria-hidden="true" />
              {note}
            </p>
          )}
        </section>

        <section className={`card ${styles.panel}`} aria-labelledby="who-heading">
          <h2 id="who-heading">Kimler için?</h2>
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

          <Button size="large" block disabled={!canSubmit} onClick={submit}>
            <Sparkles size={20} aria-hidden="true" /> {chosen.length} öğrenci için yapay zekâ ile uyarla
          </Button>
          {adapt.isError && <p className={styles.error} role="alert">Uyarlama yapılamadı. Tekrar deneyin.</p>}
        </section>
      </div>
    </>
  );
}
