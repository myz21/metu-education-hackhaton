import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import type { AdaptedTextDto } from "../../api/types";
import { useAsync } from "../../api/useAsync";
import { Pictogram } from "../../components/Pictogram";
import { RatioBadge } from "../../components/RatioBadge";
import { SymbolText } from "../../components/SymbolText";
import { Button, Card, ErrorBox, Spinner } from "../../components/ui";

/** Latest adapted version per student (the endpoint returns all versions). */
function latestPerStudent(list: AdaptedTextDto[]) {
  const map = new Map<number, AdaptedTextDto>();
  for (const a of list) {
    const cur = map.get(a.studentId);
    if (!cur || a.id > cur.id) map.set(a.studentId, a);
  }
  return [...map.values()].sort((a, b) => a.readingLevelBand - b.readingLevelBand || a.studentName.localeCompare(b.studentName, "tr"));
}

export function ComparePage() {
  const { id } = useParams();
  const textId = Number(id);
  const source = useAsync(() => api.getText(textId), [textId]);
  const adapted = useAsync(() => api.adaptedForText(textId), [textId]);
  const [showOriginal, setShowOriginal] = useState(true);
  const columns = useMemo(() => latestPerStudent(adapted.data ?? []), [adapted.data]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Karşılaştırma</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShowOriginal((v) => !v)}>{showOriginal ? "Orijinali gizle" : "Orijinali göster"}</Button>
          <Button variant="secondary" onClick={adapted.reload}>↻ Yenile</Button>
        </div>
      </div>

      {showOriginal && source.data && (
        <Card className="bg-slate-100">
          <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-slate-500">Orijinal metin</h2>
          <p className="text-lg">{source.data.originalText}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {source.data.keyLemmas.map((k) => <span key={k} className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">{k}</span>)}
          </div>
        </Card>
      )}

      {(adapted.loading || source.loading) && <Spinner label="Yükleniyor…" />}
      {adapted.error && <ErrorBox message={adapted.error} onRetry={adapted.reload} />}
      {!adapted.loading && columns.length === 0 && !adapted.error && (
        <Card>Bu metin için henüz uyarlama yok. <Link className="font-bold text-brand-700" to="/teacher/texts/new">Metin yükle</Link></Card>
      )}

      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, columns.length)}, minmax(300px, 1fr))`, overflowX: "auto" }}>
        {columns.map((a) => (
          <Card key={a.id} className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-black">{a.studentName}</h2>
                  <p className="text-sm text-slate-600">Seviye {a.readingLevelBand}{a.interest ? ` · İlgi: ${a.interest}` : ""}</p>
                </div>
                <RatioBadge ratio={a.newWordRatio} passed={a.passedValidation} />
              </div>
              <p className="text-xs font-semibold text-slate-500">
                {a.attempts} deneme{!a.passedValidation && <span className="ml-2 text-orange-700">· Sınır aşıldı, en iyi deneme gösteriliyor</span>}
              </p>
            </div>
            <h3 className="text-xl font-extrabold">{a.title}</h3>
            <SymbolText sentences={a.sentences} fontSize={20} pictoSize={40} />
            {a.newWords.length > 0 && (
              <div>
                <h4 className="mb-1 text-sm font-bold text-slate-500">Yeni kelimeler</h4>
                <div className="flex flex-wrap gap-2">
                  {a.newWords.map((w) => (
                    <span key={w.lemma} className="flex items-center gap-1 rounded-full border-2 border-newword bg-amber-50 py-0.5 pl-1 pr-3 font-bold text-amber-900">
                      <Pictogram url={w.pictogramUrl} alt={w.lemma} size={28} /> {w.lemma}
                      {w.hasSignTemplate && <span title="İşaret şablonu var">✋</span>}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-auto flex flex-wrap gap-2 pt-2">
              <Link to={`/print/${a.id}`} target="_blank"><Button variant="secondary">🖨 Çalışma kâğıdını yazdır</Button></Link>
              <Link to={`/student/${a.studentId}/read/${a.id}`}><Button variant="ghost">🧒 Öğrenci olarak aç</Button></Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
