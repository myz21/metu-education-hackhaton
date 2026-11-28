import { CameraOff, Hand, LoaderCircle, Video, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { AnswerResult } from "../../api";
import { useSubmitSignAnswer } from "../../api/queries";
import { Button } from "../../design/components/Button";
import { useCamera } from "../../sign/useCamera";
import { SKELETON_CANVAS_STYLE, useSignRecorder } from "../../sign/useSignRecorder"; // B2 (B'nin kodu)
import styles from "./SignAnswer.module.css";

const RECORD_MS = 3000;

type Phase = "ready" | "countdown" | "recording" | "recognizing";

interface Props {
  assignmentId: string;
  questionId: string;
  onAnswered: (result: AnswerResult) => void;
}

/** Kadraj rehberi: baş, omuzlar ve ellerin duracağı alan */
function Guide() {
  return (
    <svg className={styles.guide} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="10 8" opacity="0.85">
        <ellipse cx="200" cy="92" rx="36" ry="44" />
        <path d="M110 300 C 112 200, 150 160, 200 158 C 250 160, 288 200, 290 300" />
        <rect x="40" y="150" width="90" height="110" rx="4" />
        <rect x="270" y="150" width="90" height="110" rx="4" />
      </g>
    </svg>
  );
}

export function SignAnswer({ assignmentId, questionId, onAnswered }: Props) {
  const { videoRef, state, start, stop } = useCamera();
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(3);
  const submit = useSubmitSignAnswer(assignmentId);
  // B2: kameradan canlı iskelet çıkarır, canvas'a çizer, kaydeder
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { status: signStatus, startRecording, stopRecording } = useSignRecorder(videoRef, canvasRef, state === "on");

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
        submit.mutate({ questionId, frames: stopRecording() }, {
          onSuccess: (result) => {
            stop();
            onAnswered(result);
          },
          onError: () => setPhase("ready"),
        });
      }, RECORD_MS);
      return () => clearTimeout(id);
    }
  }, [phase, count, questionId, submit, onAnswered, stop, startRecording, stopRecording]);

  if (state === "off") {
    return (
      <div className={styles.panel}>
        <Button size="large" block onClick={start}>
          <Hand size={26} aria-hidden="true" /> İşaretle cevapla
        </Button>
      </div>
    );
  }

  if (state === "denied" || state === "unavailable") {
    return (
      <div className={styles.panel}>
        <p className={styles.message} role="alert">
          <CameraOff size={24} aria-hidden="true" />
          Kamera açılamadı. Cevabı aşağıdaki resme dokunarak verebilirsin.
        </p>
      </div>
    );
  }

  const recStyle = { "--rec": `${RECORD_MS}ms` } as CSSProperties;

  return (
    <div className={styles.panel}>
      <div className={styles.frame}>
        <video ref={videoRef} autoPlay playsInline muted />
        <canvas ref={canvasRef} style={SKELETON_CANVAS_STYLE} aria-hidden="true" />
        {phase === "ready" && <Guide />}
        {phase === "countdown" && count > 0 && (
          <div className={styles.overlay}><span key={count} className={styles.count}>{count}</span></div>
        )}
        {phase === "recording" && (
          <>
            <span className={styles.rec}><Video size={18} aria-hidden="true" /> Kayıt</span>
            <span className={styles.recBar} style={recStyle} />
          </>
        )}
        {(phase === "recognizing" || state === "starting") && (
          <div className={styles.overlay}>
            <span className={styles.status} role="status">
              <LoaderCircle size={32} className={styles.spin} aria-hidden="true" />
              {state === "starting" ? "Kamera açılıyor" : "İşaretin tanınıyor"}
            </span>
          </div>
        )}
      </div>
      {phase === "ready" && state === "on" && (
        <div className={styles.controls}>
          <Button size="large" block disabled={signStatus === "loading"}
            onClick={() => { setCount(3); setPhase("countdown"); }}>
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
