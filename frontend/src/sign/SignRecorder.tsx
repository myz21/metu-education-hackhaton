import { CameraOff, Hand, LoaderCircle, Video, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "../design/components/Button";
import type { SignRecording } from "./types";
import styles from "./SignRecorder.module.css";
import { useCamera } from "./useCamera";
import { SKELETON_CANVAS_STYLE, useSignRecorder } from "./useSignRecorder";

const RECORD_MS = 3000;

type Phase = "ready" | "countdown" | "recording" | "recognizing";

interface Props {
  /** Kayıt bitince çağrılır. Promise dönerse bitene kadar "tanınıyor" gösterilir. */
  onRecorded: (frames: SignRecording) => Promise<unknown>;
  startLabel?: string;
  /** MediaPipe'ın o an gördüğü eller rozet olarak gösterilsin (pratik ekranı) */
  showLive?: boolean;
  /** Kayıt süresi (ms). Varsayılan 3 sn (tek işaret); işaret dizisinde işaret başına ~1,6 sn. */
  recordMs?: number;
  /** Kayıt sırasında gösterilecek yönerge */
  recordingLabel?: string;
}

/** Kadraj rehberi: baş, omuzlar ve ellerin duracağı alan */
function Guide() {
  return (
    <svg className={styles.guide} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g fill="none" stroke="#14b8a6" strokeWidth="3" strokeDasharray="10 8" opacity="0.9">
        <ellipse cx="200" cy="92" rx="36" ry="44" />
        <path d="M110 300 C 112 200, 150 160, 200 158 C 250 160, 288 200, 290 300" />
        <rect x="40" y="150" width="90" height="110" rx="4" />
        <rect x="270" y="150" width="90" height="110" rx="4" />
      </g>
    </svg>
  );
}

/**
 * Kayıt gönderilemezse öğrenciye gösterilecek mesaj. api/http.ts hatayı "409 /assignments/..." biçiminde
 * veriyor (backend'in Türkçe detail'i taşınmıyor), bu yüzden durum koduna göre seçiyoruz.
 */
function errorMessage(err: unknown): string {
  const status = Number(/^(\d{3})\b/.exec(err instanceof Error ? err.message : String(err))?.[1]);
  if (status === 409) return "Bu soruyu zaten cevapladın.";
  if (status === 422) return "İşaretin tanınamadı. Tekrar dene ya da resme dokun.";
  if (status === 404) return "Soru bulunamadı.";
  return "Bir sorun oldu, işaretin gönderilemedi. Tekrar dene ya da resme dokun.";
}

/**
 * Kamerayı açar, 3'ten geri sayar, 3 saniye kaydeder.
 * B2: kayıt sırasında MediaPipe ile her karede 75 nokta çıkarılır (useSignRecorder), iskelet
 * videonun üstüne çizilir ve kayıt 30 fps'e denkleştirilerek onRecorded'a verilir.
 */
export function SignRecorder({ onRecorded, startLabel = "İşaretle cevapla", showLive = false, recordMs = RECORD_MS, recordingLabel = "İşaretini yap" }: Props) {
  const { videoRef, state, start, stop } = useCamera();
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { status: signStatus, live, startRecording, stopRecording } = useSignRecorder(videoRef, canvasRef, state === "on", showLive);
  const [left, setLeft] = useState(RECORD_MS / 1000);

  // onRecorded üst bileşende her render'da yeniden oluşabiliyor (ör. useMutation nesnesine bağlı).
  // Zamanlayıcının bağımlılığı olursa kayıt sırasında sıfırlanır ve kayıt hiç bitmez; ref'te tutuyoruz.
  const onRecordedRef = useRef(onRecorded);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  useEffect(() => {
    if (phase === "countdown") {
      if (count === 0) {
        startRecording();
        setPhase("recording");
        return;
      }
      const id = setTimeout(() => setCount((c) => c - 1), 1000);
      return () => clearTimeout(id);
    }
    if (phase === "recording") {
      const id = setTimeout(() => {
        setPhase("recognizing");
        onRecordedRef.current(stopRecording())
          .then(() => stop())
          .catch((err: unknown) => setError(errorMessage(err)))  // önceden sessizce yutuluyordu
          .finally(() => setPhase("ready"));
      }, recordMs);
      return () => clearTimeout(id);
    }
  }, [phase, count, stop, startRecording, stopRecording, recordMs]);

  // Kayıtta kalan saniye (sadece gösterim, kayıt zamanlayıcısını etkilemez)
  useEffect(() => {
    if (phase !== "recording") return;
    setLeft(Math.round(recordMs / 1000));
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [phase, recordMs]);

  const hands = (live.leftHand ? 1 : 0) + (live.rightHand ? 1 : 0);
  const liveLabel = !live.pose ? "Vücudun görünmüyor" : hands === 2 ? "İki el görünüyor" : hands === 1 ? "Bir el görünüyor" : "El görünmüyor";

  if (state === "off") {
    return (
      <Button variant="tid" size="large" block onClick={start}>
        <Hand size={26} aria-hidden="true" /> {startLabel}
      </Button>
    );
  }

  if (state === "denied" || state === "unavailable") {
    return (
      <p className={styles.message} role="alert">
        <CameraOff size={24} aria-hidden="true" />
        Kamera açılamadı. Resme dokunarak devam edebilirsin.
      </p>
    );
  }

  const recStyle = { "--rec": `${recordMs}ms` } as CSSProperties;

  return (
    <div>
      <div className={styles.frame}>
        <video ref={videoRef} autoPlay playsInline muted />
        <canvas ref={canvasRef} style={SKELETON_CANVAS_STYLE} aria-hidden="true" />
        {phase === "ready" && <Guide />}
        {(phase === "ready" || phase === "countdown") && state === "on" && (
          <span className={styles.live}>
            <span className={styles.dot} aria-hidden="true" />
            {showLive && signStatus === "ready" ? liveLabel : "Kamera açık"}
          </span>
        )}
        {phase === "countdown" && count > 0 && (
          <div className={styles.overlay}><span key={count} className={styles.count}>{count}</span></div>
        )}
        {phase === "recording" && (
          <>
            <span className={`${styles.live} ${styles.rec}`}><span className={styles.dot} aria-hidden="true" /> Kayıt</span>
            <span className={styles.timer} aria-hidden="true">00:0{left}</span>
            <div className={styles.strip} style={recStyle}>
              <span className={styles.stripTop}><Video size={16} aria-hidden="true" /> {recordingLabel}</span>
              <div className={styles.progress}><span /></div>
            </div>
          </>
        )}
        {(phase === "recognizing" || state === "starting") && (
          <div className={styles.strip} role="status">
            <span className={styles.stripTop}>
              <LoaderCircle size={18} className={styles.spin} aria-hidden="true" />
              {state === "starting" ? "Kamera açılıyor" : "İşaretin tanınıyor"}
            </span>
          </div>
        )}
      </div>
      {error && phase === "ready" && (
        <p className={styles.message} role="alert">{error}</p>
      )}
      {phase === "ready" && state === "on" && (
        <div className={styles.controls}>
          <Button variant="tid" size="large" block disabled={signStatus === "loading"}
            onClick={() => { setError(null); setCount(3); setPhase("countdown"); }}>
            {signStatus === "loading" ? "Hazırlanıyor…" : "Hazırım"}
          </Button>
          <Button size="large" variant="secondary" onClick={stop} aria-label="Kamerayı kapat">
            <X size={24} aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
