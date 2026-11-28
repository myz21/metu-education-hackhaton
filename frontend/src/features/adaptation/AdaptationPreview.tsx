import { useLocation } from "react-router-dom";
import type { AdaptationResult } from "../../api";
import { DraftPage } from "../../design/components/DraftPage";

export default function AdaptationPreview() {
  const result = useLocation().state as AdaptationResult | null;
  if (!result) return <DraftPage title="Uyarlama önizleme" task="A6">Önce metin yükleyin.</DraftPage>;

  return (
    <DraftPage title="Uyarlama önizleme" task="A6 · demonun ana anı">
      <p>Orijinal: {result.original}</p>
      {result.adaptations.map((a) => (
        <section key={a.student.id}>
          <h2>{a.student.name}</h2>
          <p>{a.words.map((w) => (w.isNew ? `[${w.surface}]` : w.surface)).join(" ")}</p>
          <p>Yeni kelime oranı: %{Math.round(a.newWordRatio * 100)}</p>
        </section>
      ))}
    </DraftPage>
  );
}
