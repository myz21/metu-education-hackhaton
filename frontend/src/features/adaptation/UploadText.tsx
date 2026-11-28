import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdaptText } from "../../api/queries";
import { DraftPage } from "../../design/components/DraftPage";

export default function UploadText() {
  const [text, setText] = useState("");
  const adapt = useAdaptText();
  const navigate = useNavigate();

  function submit() {
    adapt.mutate(
      { text, studentIds: ["ali", "ece", "mert"] },
      { onSuccess: (result) => navigate(`/teacher/preview/${result.textId}`, { state: result }) },
    );
  }

  return (
    <DraftPage title="Metin yükle" task="A4 + OCR (B8)">
      <textarea rows={6} cols={60} value={text} onChange={(e) => setText(e.target.value)} />
      <p>
        <button onClick={submit} disabled={adapt.isPending}>
          {adapt.isPending ? "Uyarlanıyor…" : "Öğrencilere uyarla"}
        </button>
      </p>
      {adapt.isError && <p>Uyarlama başarısız oldu. Tekrar deneyin.</p>}
    </DraftPage>
  );
}
