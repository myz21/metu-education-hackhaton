import { useCallback } from "react";
import type { AnswerResult } from "../../api";
import { useSubmitSignAnswer } from "../../api/queries";
import { SignRecorder } from "../../sign/SignRecorder";
import type { SignRecording } from "../../sign/types";

interface Props {
  assignmentId: string;
  questionId: string;
  onAnswered: (result: AnswerResult) => void;
}

/** Soruyu işaretle cevaplama: kayıt ML servisine gider, sadece 4 seçenek aday olur. */
export function SignAnswer({ assignmentId, questionId, onAnswered }: Props) {
  const submit = useSubmitSignAnswer(assignmentId);
  const onRecorded = useCallback(
    (frames: SignRecording) => submit.mutateAsync({ questionId, frames }).then(onAnswered),
    [submit, questionId, onAnswered],
  );
  return <SignRecorder onRecorded={onRecorded} />;
}
