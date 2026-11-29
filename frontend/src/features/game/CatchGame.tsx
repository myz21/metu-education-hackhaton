import { ArrowDown, CameraOff, Gamepad2, Hand, Heart, House, LoaderCircle, RotateCcw, Trophy, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useParams } from "react-router-dom";
import type { GameResultResponse, WordMastery } from "../../api";
import { usePracticeSign, useRecordGame, useRewards, useWords } from "../../api/queries";
import { Button, ButtonLink } from "../../design/components/Button";
import { Pill } from "../../design/components/Pill";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { useCamera } from "../../sign/useCamera";
import { SKELETON_CANVAS_STYLE, useSignRecorder } from "../../sign/useSignRecorder";
import { BadgeTile } from "../rewards/BadgeTile";
import styles from "./CatchGame.module.css";
import { isSignable } from "../practice/deck";

const ROUNDS = 10;
const HEARTS = 3;
const START_FALL_MS = 7000;
const MIN_FALL_MS = 3800;
const SPEED_UP_MS = 350;
/** Resim düşerken bu aralıklarla son kayıt tanımaya gönderilir */
const WINDOW_MS = 2200;
const MIN_FRAMES = 10;

type Phase = "intro" | "playing" | "over";

interface Round {
  id: number;
  word: WordMastery;
  x: number; // yüzde
  fallMs: number;
  startedAt: number;
  state: "falling" | "hit" | "missed";
  points?: number;
}

/** Önce öğrenilmekte olan kelimeler, sonra diğerleri. Sadece resmi olan ve modelin tanıyabildiği kelimeler düşer. */
function deckFrom(words: WordMastery[]): WordMastery[] {
  const order = { learning: 0, unknown: 1, learned: 2 } as const;
  return words
    .filter((w) => w.pictogramUrl && isSignable(w))
    .map((w) => ({ w, r: Math.random() }))
    .sort((a, b) => order[a.w.status] - order[b.w.status] || a.r - b.r)
    .map(({ w }) => w);
}

/**
 * Yakala: kamera açıkken yukarıdan bir kelimenin resmi düşer. Öğrenci resim kırmızı zemine
 * değmeden işaretini yaparsa yakalar. Okuma ödevinden ayrı bir alıştırma.
 */
export default function CatchGame() {
  const { studentId = "" } = useParams();
  const { data: words, isPending, isError } = useWords(studentId);
  const { data: rewards } = useRewards(studentId);
  const practice = usePracticeSign(studentId);
  const recordGame = useRecordGame(studentId);

  const { videoRef, state: cam, start, stop } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rec = useSignRecorder(videoRef, canvasRef, cam === "on");
  const { startRecording, stopRecording, status: recStatus } = rec;

  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState<Round | null>(null);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [played, setPlayed] = useState(0);
  const [result, setResult] = useState<GameResultResponse | null>(null);
  const [announce, setAnnounce] = useState("");

  // Zamanlayıcılar her render'da sıfırlanmasın diye değişen değerler ref'te
  const roundRef = useRef<Round | null>(null);
  const comboRef = useRef(0);
  const busyRef = useRef(false);
  const deckRef = useRef<WordMastery[]>([]);
  const practiceRef = useRef(practice.mutateAsync);
  useEffect(() => {
    practiceRef.current = practice.mutateAsync;
  }, [practice.mutateAsync]);
  useEffect(() => {
    roundRef.current = round;
  }, [round]);
  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);

  const finish = useCallback(
    (final: { score: number; hits: number; misses: number }) => {
      stop();
      setRound(null);
      setPhase("over");
      recordGame.mutate(final, { onSuccess: setResult });
    },
    [stop, recordGame],
  );

  const nextRound = useCallback(() => {
    const deck = deckRef.current;
    if (deck.length === 0) return;
    const id = (roundRef.current?.id ?? 0) + 1;
    const word = deck[(id - 1) % deck.length];
    const fallMs = Math.max(MIN_FALL_MS, START_FALL_MS - hits * SPEED_UP_MS);
    const next: Round = { id, word, x: 18 + Math.random() * 64, fallMs, startedAt: performance.now(), state: "falling" };
    roundRef.current = next;
    startRecording();
    setRound(next);
    setAnnounce(`${word.root} düşüyor. İşaretini yap.`);
  }, [hits, startRecording]);

  function begin() {
    if (!words) return;
    deckRef.current = deckFrom(words);
    roundRef.current = null;
    setScore(0);
    setHearts(HEARTS);
    setCombo(0);
    setHits(0);
    setMisses(0);
    setPlayed(0);
    setResult(null);
    setRound(null);
    setPhase("playing");
    start();
  }

  // Kamera ve MediaPipe hazır olunca ilk resim düşer
  useEffect(() => {
    if (phase === "playing" && cam === "on" && recStatus === "ready" && !round) nextRound();
  }, [phase, cam, recStatus, round, nextRound]);

  // Resim düşerken düzenli aralıklarla son kaydı tanımaya gönder
  const fallingId = round?.state === "falling" ? round.id : null;
  const fallingRoot = round?.word.root;
  useEffect(() => {
    if (fallingId === null || !fallingRoot) return;
    const id = setInterval(async () => {
      if (busyRef.current) return;
      const frames = stopRecording();
      startRecording();
      if (frames.length < MIN_FRAMES) return;
      busyRef.current = true;
      try {
        const r = await practiceRef.current({ root: fallingRoot, frames });
        const current = roundRef.current;
        if (r.correct && current && current.id === fallingId && current.state === "falling") {
          const remaining = Math.max(0, 1 - (performance.now() - current.startedAt) / current.fallMs);
          const nextCombo = comboRef.current + 1;
          const points = Math.round((10 + remaining * 10) * (nextCombo >= 3 ? 2 : 1));
          const hit: Round = { ...current, state: "hit", points };
          roundRef.current = hit;
          setRound(hit);
          setScore((s) => s + points);
          setCombo(nextCombo);
          setHits((h) => h + 1);
          setAnnounce(`Yakaladın! ${points} puan.`);
        }
      } catch {
        // Bu pencere tanınamadı. Resim düşmeye devam eder, bir sonraki pencere denenir.
      } finally {
        busyRef.current = false;
      }
    }, WINDOW_MS);
    return () => clearInterval(id);
  }, [fallingId, fallingRoot, startRecording, stopRecording]);

  // Yakalandı ya da kaçtı: kısa bir bekleme, sonra sıradaki resim ya da oyun sonu
  const settledKey = round && round.state !== "falling" ? `${round.id}-${round.state}` : null;
  useEffect(() => {
    if (!settledKey) return;
    const done = played + 1;
    const t = setTimeout(() => {
      setPlayed(done);
      if (hearts <= 0 || done >= ROUNDS) finish({ score, hits, misses });
      else nextRound();
    }, 850);
    return () => clearTimeout(t);
  }, [settledKey, played, hearts, score, hits, misses, finish, nextRound]);

  function landed(id: number) {
    const current = roundRef.current;
    if (!current || current.id !== id || current.state !== "falling") return;
    const missed: Round = { ...current, state: "missed" };
    roundRef.current = missed;
    setRound(missed);
    setHearts((h) => h - 1);
    setCombo(0);
    setMisses((m) => m + 1);
    setAnnounce(`${current.word.root} kaçtı.`);
  }

  function quit() {
    stop();
    setRound(null);
    setPhase("intro");
  }

  if (isPending) return <Loading />;
  if (isError || !words) return <ErrorNote>Oyun açılamadı.</ErrorNote>;
  const playable = words.some((w) => w.pictogramUrl);

  if (phase === "intro") {
    return (
      <section className={`card ${styles.intro}`} aria-labelledby="game-title">
        <h1 id="game-title">Yakala</h1>
        <ol className={styles.steps}>
          <li>
            <span className={styles.stepIcon}><ArrowDown size={24} aria-hidden="true" /></span> Yukarıdan bir resim düşer
          </li>
          <li>
            <span className={styles.stepIcon}><Hand size={24} aria-hidden="true" /></span> Yere değmeden işaretini yap
          </li>
          <li>
            <span className={styles.stepIcon}><Trophy size={24} aria-hidden="true" /></span> Hızlı yakalarsan daha çok puan
          </li>
        </ol>
        {rewards && rewards.bestGameScore > 0 && (
          <span className={styles.best}>
            <Pill tone="blue"><Trophy size={14} aria-hidden="true" /> En iyi skorun {rewards.bestGameScore}</Pill>
          </span>
        )}
        {playable ? (
          <Button variant="tid" size="large" block onClick={begin}>
            <Gamepad2 size={24} aria-hidden="true" /> Başla
          </Button>
        ) : (
          <p className={styles.message}>Oyun için resimli kelime yok. Önce bir okuma ödevi bitir.</p>
        )}
      </section>
    );
  }

  if (phase === "over") {
    return (
      <section className={`card ${styles.over}`} aria-labelledby="over-title">
        <span className={styles.score}>{score}</span>
        <h1 id="over-title">{hits >= ROUNDS / 2 ? "Harika oynadın!" : "İyi denemeydi!"}</h1>
        <div className={styles.stats}>
          <Pill tone="green">{hits} yakaladın</Pill>
          <Pill tone="neutral">{misses} kaçtı</Pill>
          {result && <Pill tone="blue">+{result.xpGained} puan</Pill>}
        </div>
        {result && result.newBadges.length > 0 && (
          <div className={styles.newBadges}>
            {result.newBadges.map((b) => <BadgeTile key={b.id} badge={b} fresh />)}
          </div>
        )}
        <div className={styles.actions}>
          <Button size="large" variant="tid" onClick={begin}>
            <RotateCcw size={20} aria-hidden="true" /> Tekrar oyna
          </Button>
          <ButtonLink to={`/student/${studentId}`} size="large" variant="secondary">
            <House size={20} aria-hidden="true" /> Ana sayfa
          </ButtonLink>
        </div>
      </section>
    );
  }

  if (cam === "denied" || cam === "unavailable") {
    return (
      <>
        <p className={styles.message} role="alert">
          <CameraOff size={24} aria-hidden="true" /> Kamera açılamadı. Oyun için kamera izni gerekiyor.
        </p>
        <div className={styles.below}>
          <Button variant="secondary" onClick={quit}>Geri dön</Button>
        </div>
      </>
    );
  }

  const preparing = cam !== "on" || recStatus !== "ready";
  const itemStyle = round ? ({ "--x": `${round.x}%`, "--fall": `${round.fallMs}ms` } as CSSProperties) : undefined;

  return (
    <>
      <div className={styles.arena}>
        <video ref={videoRef} autoPlay playsInline muted />
        <canvas ref={canvasRef} style={SKELETON_CANVAS_STYLE} aria-hidden="true" />

        <div className={styles.hud}>
          <span className={styles.hudPill}>
            <Trophy size={16} aria-hidden="true" /> {score}
            {combo >= 3 && <span className={styles.combo}>x2</span>}
          </span>
          <span className={`${styles.hudPill} ${styles.hearts}`} aria-label={`${hearts} can`}>
            {Array.from({ length: HEARTS }, (_, i) => (
              <Heart key={i} size={18} aria-hidden="true" fill={i < hearts ? "currentColor" : "none"} />
            ))}
          </span>
        </div>

        {round && (
          <div key={round.id} className={styles.item} style={itemStyle} data-state={round.state}
            onAnimationEnd={(e) => e.target === e.currentTarget && landed(round.id)}>
            <span className={styles.tile}><img src={round.word.pictogramUrl} alt={round.word.root} /></span>
            <Pill tone="amber">{round.word.root}</Pill>
            {round.state === "hit" && <span className={styles.points}>+{round.points}</span>}
          </div>
        )}
        <div className={styles.ground} aria-hidden="true" />

        {preparing && (
          <div className={styles.status} role="status">
            <span>
              <LoaderCircle size={32} className={styles.spin} aria-hidden="true" />
              {cam !== "on" ? "Kamera açılıyor" : "Hazırlanıyor"}
            </span>
          </div>
        )}
      </div>
      <p className="visually-hidden" aria-live="polite">{announce}</p>
      <div className={styles.below}>
        <Pill tone="neutral">Tur {Math.min(played + 1, ROUNDS)} / {ROUNDS}</Pill>
        <Button variant="secondary" onClick={quit}>
          <X size={20} aria-hidden="true" /> Çık
        </Button>
      </div>
    </>
  );
}
