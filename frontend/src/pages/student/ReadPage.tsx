import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import type { Token } from "../../api/types";
import { useAsync } from "../../api/useAsync";
import { Pictogram } from "../../components/Pictogram";
import { SignVideo } from "../../components/SignVideo";
import { SymbolText } from "../../components/SymbolText";
import { Button, ErrorBox, Spinner } from "../../components/ui";

export function ReadPage() {
  const { id, adaptedId } = useParams();
  const sid = Number(id);
  const aid = Number(adaptedId);
  const { data, error, loading, reload } = useAsync(() => api.adapted(aid), [aid]);
  const [selected, setSelected] = useState<Token | null>(null);
  const [tapped, setTapped] = useState<Set<string>>(new Set());

  const onWord = (t: Token) => {
    if (!t.lemma || t.isProperNoun) return;
    setSelected(t);
    if (!tapped.has(t.lemma)) setTapped((s) => new Set(s).add(t.lemma!));
    // Fire-and-forget: tap lowers p(known) server-side.
    api.tap(aid, sid, t.lemma).catch((e) => console.warn("tap failed", e));
  };

  if (loading) return <Spinner label="Metin yükleniyor…" />;
  if (error || !data) return <ErrorBox message={error ?? "Metin bulunamadı"} onRetry={reload} />;

  const newWord = selected ? data.newWords.find((w) => w.lemma === selected.lemma) : undefined;
  const videoUrl = selected?.signVideoUrl ?? newWord?.signVideoUrl ?? null;

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="flex-1 rounded-3xl bg-white p-6 shadow-sm md:p-10">
        <h1 className="mb-6 text-4xl font-black">{data.title}</h1>
        <SymbolText sentences={data.sentences} onWordClick={onWord} fontSize={30} pictoSize={56} selectedLemma={selected?.lemma ?? null} />
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
          <div className="flex items-center gap-2 text-lg text-slate-600">
            <span className="inline-block h-6 w-6 rounded-md border-4 border-newword bg-amber-50" /> Yeni kelime · dokun ve öğren
          </div>
          <Link to={`/student/${sid}/questions/${aid}`}><Button big variant="success">Sorulara geç ➜</Button></Link>
        </div>
      </div>

      <aside
        className={`w-full shrink-0 rounded-3xl bg-white p-6 shadow-lg transition-all lg:sticky lg:top-24 lg:w-96 lg:self-start ${
          selected ? "animate-pop ring-4 ring-brand-500" : "opacity-60"
        }`}
      >
        {selected ? (
          <div className="flex flex-col items-center gap-4">
            <button className="self-end text-2xl font-bold text-slate-400 hover:text-slate-700" onClick={() => setSelected(null)} aria-label="Kapat">✕</button>
            <Pictogram url={selected.pictogramUrl} alt={selected.text} size={200} />
            <div className="text-center">
              <div className="text-5xl font-black">{selected.text}</div>
              {selected.lemma && selected.lemma !== selected.text.toLocaleLowerCase("tr-TR") && (
                <div className="mt-1 text-xl text-slate-500">({selected.lemma})</div>
              )}
            </div>
            <div className="w-full">
              <div className="mb-1 text-sm font-bold text-slate-500">✋ Türk İşaret Dili</div>
              <SignVideo url={videoUrl} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-center text-xl text-slate-500">
            <span className="text-6xl">👆</span>
            Bir kelimeye dokun
          </div>
        )}
      </aside>
    </div>
  );
}
