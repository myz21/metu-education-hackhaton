import { CameraOff, Hand, LoaderCircle, Video, X } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "../design/components/Button";
import type { SignRecording } from "./types";
import styles from "./SignRecorder.module.css";
import { useCamera } from "./useCamera";

const RECORD_MS = 3000;

type Phase = "ready" | "countdown" | "recording" | "recognizing";

interface Props {
  /** Kayıt bitince çağrılır. Promise dönerse bitene kadar "tanınıyor" gösterilir. */
  onRecorded: (frames: SignRecording) => Promise<unknown>;
  startLabel?: string;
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
 * Kamerayı açar, 3'ten geri sayar, 3 saniye kaydeder.
 * Noktalar (B2) MediaPipe JS ile doldurulacak, şimdilik boş kayıt gönderiliyor.
 */
export function SignRecorder({ onRecorded, startLabel = "İşaretle cevapla" }: Props) {
  const { videoRef, state, start, stop } = useCamera();
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(3);

  useEffect(() => {
    if (phase === "countdown") {
      if (count === 0) {
        setPhase("recording");
        return;
      }
      const id = setTimeout(() => setCount((c) => c - 1), 1000);
      return () => clearTimeout(id);
    }
    if (phase === "recording") {
      const id = setTimeout(() => {
        setPhase("recognizing");
        onRecorded([])
          .then(() => stop())
          .catch(() => undefined)
          .finally(() => setPhase("ready"));
      }, RECORD_MS);
      return () => clearTimeout(id);
    }
  }, [phase, count, onRecorded, stop]);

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

  const recStyle = { "--rec": `${RECORD_MS}ms` } as CSSProperties;

  return (
    <div>
      <div className={styles.frame}>
        <video ref={videoRef} autoPlay playsInline muted />
        {phase === "ready" && <Guide />}
        {(phase === "ready" || phase === "countdown") && state === "on" && (
          <span className={styles.live}><span className={styles.dot} aria-hidden="true" /> Kamera açık</span>
        )}
        {phase === "countdown" && count > 0 && (
          <div className={styles.overlay}><span key={count} className={styles.count}>{count}</span></div>
        )}
        {phase === "recording" && (
          <>
            <span className={`${styles.live} ${styles.rec}`}><span className={styles.dot} aria-hidden="true" /> Kayıt</span>
            <div className={styles.strip} style={recStyle}>
              <span className={styles.stripTop}><Video size={16} aria-hidden="true" /> İşaretini yap</span>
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
      {phase === "ready" && state === "on" && (
        <div className={styles.controls}>
          <Button variant="tid" size="large" block onClick={() => { setCount(3); setPhase("countdown"); }}>
            Hazırım
          </Button>
          <Button size="large" variant="secondary" onClick={stop} aria-label="Kamerayı kapat">
            <X size={24} aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
