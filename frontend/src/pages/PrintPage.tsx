import { useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAsync } from "../api/useAsync";
import { Attribution } from "../components/Layout";
import { Pictogram } from "../components/Pictogram";
import { SymbolText } from "../components/SymbolText";
import { ErrorBox, Spinner } from "../components/ui";

const PRINT_CSS = `
@page { size: A4; margin: 14mm; }
@media print {
  html, body { background: #fff !important; }
  .worksheet { box-shadow: none !important; margin: 0 !important; width: auto !important; min-height: auto !important; padding: 0 !important; }
  .avoid-break { break-inside: avoid; page-break-inside: avoid; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

/** Printable A4 worksheet for one adapted text. */
export function PrintPage() {
  const { adaptedId } = useParams();
  const aid = Number(adaptedId);
  const { data, error, loading, reload } = useAsync(() => api.adapted(aid), [aid]);

  if (loading) return <div className="p-10"><Spinner label="Hazırlanıyor…" /></div>;
  if (error || !data) return <div className="p-10"><ErrorBox message={error ?? "Bulunamadı"} onRetry={reload} /></div>;

  return (
    <div className="min-h-screen bg-slate-200 py-6 print:bg-white print:py-0">
      <style>{PRINT_CSS}</style>
      <div className="no-print mx-auto mb-4 flex w-[210mm] justify-end gap-2">
        <button className="rounded-xl bg-brand-600 px-5 py-3 text-lg font-bold text-white" onClick={() => window.print()}>🖨 Yazdır</button>
      </div>

      <div className="worksheet mx-auto min-h-[297mm] w-[210mm] bg-white p-[14mm] shadow-xl">
        <header className="mb-6 flex items-end justify-between border-b-4 border-slate-800 pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Köprü · Okuma çalışma kâğıdı</div>
            <h1 className="text-3xl font-black">{data.title}</h1>
          </div>
          <div className="text-right text-sm">
            <div><b>Ad:</b> {data.studentName}</div>
            <div><b>Tarih:</b> {new Date().toLocaleDateString("tr-TR")}</div>
          </div>
        </header>

        <section className="avoid-break mb-6">
          <SymbolText sentences={data.sentences} fontSize={22} pictoSize={44} />
        </section>

        {data.newWords.length > 0 && (
          <section className="avoid-break mb-6 rounded-xl border-4 border-dashed border-amber-400 p-4">
            <h2 className="mb-3 text-xl font-extrabold">⭐ Yeni kelimeler</h2>
            <div className="flex flex-wrap gap-5">
              {data.newWords.map((w) => (
                <div key={w.lemma} className="flex flex-col items-center">
                  <Pictogram url={w.pictogramUrl} alt={w.lemma} size={72} />
                  <span className="mt-1 text-lg font-bold">{w.lemma}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-xl font-extrabold">✏️ Sorular — doğru resmi işaretle</h2>
          {data.questions.map((q, qi) => (
            <div key={qi} className="avoid-break mb-5">
              <p className="mb-2 text-lg font-bold">{qi + 1}. {q.question}</p>
              <div className="grid grid-cols-4 gap-3">
                {q.options.map((o) => (
                  <div key={o.lemma} className="flex flex-col items-center rounded-lg border-2 border-slate-300 p-2">
                    <Pictogram url={o.pictogramUrl} alt={o.label} size={72} />
                    <span className="mt-1 font-semibold">{o.label}</span>
                    <span className="mt-1 inline-block h-6 w-6 rounded border-2 border-slate-700" aria-hidden />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <footer className="mt-8 border-t border-slate-300 pt-2">
          <Attribution />
        </footer>
      </div>
    </div>
  );
}
