import { ArrowLeft, Check, Clock, Hand, RotateCcw, X } from "lucide-react";
import { useState, type CSSProperties, type DragEvent } from "react";
import { Link, useParams } from "react-router-dom";
import type { ExerciseToken, PaletteChip, SuffixAnswerResult } from "../../api";
import type { SignRecording } from "../../sign/types";
import { useAnswerSuffixExercise, useRecognizeSuffixSigns, useSuffixExercise, useSuffixes } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { Pictogram } from "../../design/components/Pictogram";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { suffixStyle } from "../../design/suffix";
import { SignRecorder } from "../../sign/SignRecorder";
import { slotMessage } from "./feedback";
import styles from "./Production.module.css";

const MS_PER_SIGN = 1600;

/**
 * İşaretten Türkçeye (üretim). Öğrenci cümleyi işaret işaret yapar, her tanınan işaret eksiz bir kelime kartı
 * olarak belirir. Ekleri paletten kartlara sürükler (ya da dokunarak seçip bırakır). Kontrolde her kelime yuvası
 * hata türüne göre geri bildirim alır. Tanıma sadece kartları getirir: kamera yoksa kartlar dokunarak açılır.
 */
export default function ProductionExercise() {
  const { studentId = "" } = useParams();
  const [round, setRound] = useState(0);
  const { data: ex, isPending, isError, error } = useSuffixExercise(studentId, "production", undefined, round);
  const { data: inventory } = useSuffixes();
  const recognize = useRecognizeSuffixSigns();
  const answer = useAnswerSuffixExercise(studentId);

  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [recognized, setRecognized] = useState<Set<number>>(new Set());
  const [missed, setMissed] = useState<Set<number>>(new Set());
  const [placements, setPlacements] = useState<Record<number, string | null>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<SuffixAnswerResult | null>(null);

  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));
  const back = (
    <Link to={`/student/${studentId}/suffixes`} className={styles.back}>
      <ArrowLeft size={18} aria-hidden="true" /> Eklerim
    </Link>
  );
  if (isPending) return <>{back}<Loading /></>;
  if (isError || !ex?.tokens) {
    return <>{back}<ErrorNote>{error instanceof Error && error.message.startsWith("422") ? "Şu an çalışılacak uygun bir cümle yok." : "Alıştırma açılamadı."}</ErrorNote></>;
  }

  const tokens = ex.tokens;
  const palette = ex.palette ?? [];
  const chipOf = (id?: string | null) => palette.find((c) => c.id === id);
  const allRevealed = revealed.size === tokens.length;
  const slotResult = (i: number) => result?.results.find((r) => r.tokenIndex === i);
  const n = tokens.length;
  const time = ex.timeIndex;
  const verb = ex.verbIndex ?? n - 1;

  async function onRecorded(frames: SignRecording) {
    const r = await recognize.mutateAsync({ exerciseId: ex!.id, frames });
    const ok = new Set(r.signs.filter((s) => s.matches).map((s) => s.index));
    setRecognized(ok);
    setMissed(new Set(tokens.map((t) => t.index).filter((i) => !ok.has(i))));
    setRevealed((prev) => new Set([...prev, ...ok]));
  }

  function reveal(i: number) {
    setRevealed((prev) => new Set(prev).add(i));
  }

  function place(i: number, chipId: string | null) {
    setResult(null);
    setPlacements((p) => ({ ...p, [i]: chipId }));
    setSelected(null);
  }

  function onSlotClick(i: number) {
    if (selected) place(i, selected);
    else if (placements[i]) place(i, null);
  }

  function onDrop(i: number, e: DragEvent) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if (id) place(i, id);
  }

  function check() {
    const body = Object.fromEntries(tokens.map((t) => [String(t.index), placements[t.index] ?? null]));
    answer.mutate({ exerciseId: ex!.id, answer: { placements: body } }, { onSuccess: setResult });
  }

  function restart() {
    setRevealed(new Set());
    setRecognized(new Set());
    setMissed(new Set());
    setPlacements({});
    setResult(null);
    answer.reset();
    recognize.reset();
    setRound((r) => r + 1);
  }

  const word = (t: ExerciseToken) => {
    const chip = chipOf(placements[t.index]);
    const r = slotResult(t.index);
    if (r?.errorType === "correct") return splitAt(r.givenWord, t.root);
    return { root: t.root, suffix: chip?.suffix ?? "" };
  };

  // Zaman kartından fiil kartına ok: kartlar eşit genişlikte, merkezler (i + 0.5) / n
  const arcStyle = time != null && verb > time
    ? ({ left: `${((time + 0.5) / n) * 100}%`, width: `${((verb - time) / n) * 100}%` } as CSSProperties)
    : undefined;

  return (
    <div className={styles.page}>
      {back}
      <section className={`card ${styles.scene}`}>
        <h1 className={styles.title}>Bunu işaretle anlat</h1>
        <div className={styles.event} aria-label="Olay">
          {tokens.map((t) => t.isTime ? (
            <span key={t.index} className={styles.eventTime}><Clock size={20} aria-hidden="true" /> {t.root}</span>
          ) : (
            <Pictogram key={t.index} src={t.pictogramUrl ?? undefined} alt={t.root} size={64} />
          ))}
        </div>
        {time != null && <p className={styles.tip}><Clock size={16} aria-hidden="true" /> Zaman işaretiyle başla.</p>}
      </section>

      {!allRevealed && (
        <section className={styles.record}>
          <SignRecorder onRecorded={onRecorded} startLabel="İşaretle anlat" recordMs={n * MS_PER_SIGN + 600}
            recordingLabel={`${n} işareti sırayla yap, aralarında kısa dur`} />
          {recognize.isError && <ErrorNote>İşaretler tanınamadı. Tekrar dene ya da kartlara dokun.</ErrorNote>}
          <p className={styles.or}>Kamera yoksa kartlara dokunarak aç.</p>
        </section>
      )}

      <section className={styles.cardsWrap} aria-label="Kelime kartları">
        {arcStyle && allRevealed && (
          <div className={styles.arc} style={arcStyle} aria-hidden="true">
            <span className={styles.arcLabel}>zamanı başta söyledin → Türkçede fiilin sonunda</span>
          </div>
        )}
        <ol className={styles.cards} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {tokens.map((t) => {
            const open = revealed.has(t.index);
            const r = slotResult(t.index);
            const chip = chipOf(placements[t.index]);
            const w = word(t);
            const sfx = chip ? byCode.get(chip.code) : undefined;
            if (!open) {
              return (
                <li key={t.index}>
                  <button type="button" className={`${styles.card} ${styles.hidden}`} onClick={() => reveal(t.index)}
                    aria-label={`${t.index + 1}. kartı aç`}>
                    <span className={styles.q}>?</span>
                    <span className={styles.small}>{missed.has(t.index) ? "Tanınmadı, dokun" : "Dokun"}</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={t.index}>
                <div className={`${styles.card} ${t.isTime ? styles.timeCard : ""} ${t.index === verb && time != null ? styles.verbCard : ""}`}>
                  <span className={styles.gloss}>
                    {t.isTime && <Clock size={14} aria-hidden="true" />}
                    {recognized.has(t.index) && <Hand size={14} aria-label="işaretle tanındı" />}
                    {t.gloss}
                  </span>
                  {!t.isTime && <Pictogram src={t.pictogramUrl ?? undefined} alt="" label={t.root} size={48} />}
                  <span className={styles.word}>
                    {w.root}<span className={styles.suffix} style={suffixStyle(sfx)}>{w.suffix}</span>
                  </span>
                  {!t.isTime && (
                    <button type="button"
                      className={`${styles.slot} ${chip ? styles.filled : ""} ${r ? (r.errorType === "correct" ? styles.ok : styles.no) : ""} ${selected ? styles.ready : ""}`}
                      style={suffixStyle(sfx)}
                      onClick={() => onSlotClick(t.index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => onDrop(t.index, e)}
                      aria-label={chip ? `Ek -${chip.suffix}, çıkarmak için dokun` : "Ek yuvası"}>
                      {r?.errorType === "correct" && <Check size={16} aria-hidden="true" />}
                      {r && r.errorType !== "correct" && <X size={16} aria-hidden="true" />}
                      {chip ? `-${chip.suffix}` : "+ ek"}
                    </button>
                  )}
                </div>
                {r && r.errorType !== "correct" && (
                  <p className={styles.slotMsg} role="status">
                    {slotMessage(r.errorType, {
                      given: r.givenCode ? byCode.get(r.givenCode) : undefined,
                      givenSuffix: chip?.suffix,
                      expected: r.expectedCode ? byCode.get(r.expectedCode) : undefined,
                      hint: r.hint,
                    })}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {allRevealed && !result?.correct && (
        <section className={`card ${styles.palette}`} aria-label="Ek paleti">
          <p className={styles.small}>Eki kelimenin altındaki yuvaya sürükle ya da önce eke, sonra yuvaya dokun.</p>
          <div className={styles.chips}>
            {palette.map((c) => <Chip key={c.id} chip={c} selected={selected === c.id} style={suffixStyle(byCode.get(c.code))}
              onSelect={() => setSelected(selected === c.id ? null : c.id)} />)}
          </div>
          <Button size="large" block onClick={check} disabled={answer.isPending}>Kontrol et</Button>
          {answer.isError && <ErrorNote>Cevap gönderilemedi.</ErrorNote>}
        </section>
      )}

      {result?.correct && (
        <section className={`card ${styles.done}`} role="status">
          <p className={styles.doneHead}><Check size={24} aria-hidden="true" /> Cümle tamam!</p>
          <div className={styles.lines}>
            <span className={styles.lineLabel}>TİD</span>
            <p className={styles.tidLine}>{(result.tidGloss ?? []).map((g, i) => <span key={i} className={i === time ? styles.tidTime : ""}>{g}</span>)}</p>
            <span className={styles.lineLabel}>Türkçe</span>
            <p className={styles.trLine}>
              {tokens.map((t, i) => {
                const r = slotResult(t.index);
                const parts = r ? splitAt(r.givenWord, t.root) : { root: t.root, suffix: "" };
                const sfx = r?.expectedCode ? byCode.get(r.expectedCode) : undefined;
                const text = i === 0 ? parts.root.charAt(0).toLocaleUpperCase("tr") + parts.root.slice(1) : parts.root;
                return (
                  <span key={i}>
                    {text}{parts.suffix && <mark className={styles.mark} style={suffixStyle(sfx)}>{parts.suffix}</mark>}
                    {i === n - 1 ? "." : " "}
                  </span>
                );
              })}
            </p>
          </div>
          <Button size="large" block variant="secondary" onClick={restart}><RotateCcw size={18} aria-hidden="true" /> Yeni cümle</Button>
        </section>
      )}
    </div>
  );
}

function Chip({ chip, selected, style, onSelect }: { chip: PaletteChip; selected: boolean; style: CSSProperties; onSelect: () => void }) {
  return (
    <button type="button" draggable className={`${styles.chip} ${selected ? styles.chipOn : ""}`} style={style}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", chip.id)} onClick={onSelect} aria-pressed={selected}>
      -{chip.suffix} <span className={styles.chipCode}>{chip.code}</span>
    </button>
  );
}

/** "hastaya" + kök "hasta" → hasta | ya; yumuşamada (kitabı) ortak önekten böler. */
function splitAt(word: string, root: string) {
  let i = 0;
  while (i < Math.min(word.length, root.length) && word[i] === root[i]) i++;
  const cut = i >= root.length - 1 ? Math.min(root.length, word.length) : i;
  return { root: word.slice(0, cut), suffix: word.slice(cut) };
}
