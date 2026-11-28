import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../api/client";
import type { WordStatus } from "../../api/types";
import { useAsync } from "../../api/useAsync";
import { Pictogram } from "../../components/Pictogram";
import { Card, ErrorBox, Spinner, StatusChip } from "../../components/ui";

const STATUS_COLORS: Record<WordStatus, string> = {
  New: "bg-red-100 text-red-900 ring-red-300",
  Learning: "bg-yellow-100 text-yellow-900 ring-yellow-300",
  Learned: "bg-green-100 text-green-900 ring-green-400",
};

export function StudentReportPage() {
  const { id } = useParams();
  const sid = Number(id);
  const { data, error, loading, reload } = useAsync(() => api.report(sid), [sid]);
  const [filter, setFilter] = useState<WordStatus | "all">("all");
  const [bandFilter, setBandFilter] = useState<number | "all">("all");

  const words = useMemo(() => {
    const w = data?.words ?? [];
    return w
      .filter((x) => (filter === "all" || x.status === filter) && (bandFilter === "all" || x.band === bandFilter))
      .sort((a, b) => a.band - b.band || a.lemma.localeCompare(b.lemma, "tr"));
  }, [data, filter, bandFilter]);

  const chartData = useMemo(
    () =>
      (data?.comprehension ?? []).map((c, i) => ({
        name: `${i + 1}. ${c.title.length > 18 ? c.title.slice(0, 18) + "…" : c.title}`,
        oran: Math.round(c.ratio * 100),
        detay: `${c.correct}/${c.total}`,
      })),
    [data],
  );

  if (loading) return <Spinner label="Rapor yükleniyor…" />;
  if (error || !data) return <ErrorBox message={error ?? "Rapor bulunamadı"} onRetry={reload} />;

  const s = data.student;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">{s.name}</h1>
          <p className="text-slate-600">Seviye {s.readingLevelBand}{s.interest ? ` · İlgi: ${s.interest}` : ""}</p>
        </div>
        <div className="flex gap-3">
          <Card className="px-4 py-2 text-center"><div className="text-2xl font-black text-brand-700">~{Math.round(s.estimatedVocabulary)}</div><div className="text-xs font-semibold text-slate-500">tahmini kelime</div></Card>
          <Card className="px-4 py-2 text-center"><div className="text-2xl font-black text-red-600">{data.statusCounts.new}</div><div className="text-xs font-semibold text-slate-500">Yeni</div></Card>
          <Card className="px-4 py-2 text-center"><div className="text-2xl font-black text-yellow-600">{data.statusCounts.learning}</div><div className="text-xs font-semibold text-slate-500">Öğreniyor</div></Card>
          <Card className="px-4 py-2 text-center"><div className="text-2xl font-black text-green-600">{data.statusCounts.learned}</div><div className="text-xs font-semibold text-slate-500">Öğrendi</div></Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-extrabold">Okuduğunu anlama oranı (metin bazında)</h2>
          {chartData.length === 0 ? (
            <p className="text-slate-500">Henüz cevaplanmış soru yok.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" />
                  <Tooltip formatter={(v: number, _n, p) => [`%${v} (${(p.payload as { detay: string }).detay})`, "Anlama"]} />
                  <Bar dataKey="oran" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="border-l-8 border-brand-500">
          <h2 className="mb-2 text-lg font-extrabold">🎯 BEP hedef önerisi (bu hafta)</h2>
          {data.bep ? (
            <>
              <ol className="list-decimal space-y-2 pl-5">
                {data.bep.weeklyGoals.map((g, i) => <li key={i} className="font-medium">{g}</li>)}
              </ol>
              {data.bep.focusLemmas.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="text-sm font-semibold text-slate-600">Odak kelimeler:</span>
                  {data.bep.focusLemmas.map((l) => <span key={l} className="rounded-full bg-brand-100 px-2 py-0.5 text-sm font-bold text-brand-700">{l}</span>)}
                </div>
              )}
            </>
          ) : (
            <p className="text-slate-500">{data.bepError ?? "BEP önerisi şu an üretilemedi."}</p>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-extrabold">Zorlanılan kelimeler</h2>
        {data.struggling.length === 0 ? (
          <p className="text-slate-500">Henüz zorlanılan kelime yok.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {data.struggling.map((w) => (
              <div key={w.lemma} className="flex flex-col items-center rounded-xl bg-red-50 p-3 ring-2 ring-red-200">
                <Pictogram url={w.pictogramUrl} alt={w.lemma} size={64} />
                <span className="mt-1 text-lg font-bold">{w.lemma}</span>
                <span className="text-xs font-semibold text-red-700">p = {w.pKnown.toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">Kelime haritası</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {(["all", "New", "Learning", "Learned"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 font-bold ${filter === f ? "bg-brand-600 text-white" : "bg-slate-100"}`}>
                {f === "all" ? "Hepsi" : <StatusChip status={f} />}
              </button>
            ))}
            <select className="rounded-full bg-slate-100 px-3 py-1 font-bold" value={bandFilter} onChange={(e) => setBandFilter(e.target.value === "all" ? "all" : +e.target.value)}>
              <option value="all">Tüm seviyeler</option>
              {[1, 2, 3, 4, 5, 6].map((b) => <option key={b} value={b}>Seviye {b}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {words.map((w) => (
            <span
              key={w.lemma}
              className={`rounded-lg px-2 py-1 text-sm font-semibold ring-1 ${STATUS_COLORS[w.status]}`}
              title={`p = ${w.pKnown.toFixed(2)} · seviye ${w.band}${w.glossEn ? ` · ${w.glossEn}` : ""}`}
            >
              {w.lemma}
            </span>
          ))}
          {words.length === 0 && <p className="text-slate-500">Kelime yok.</p>}
        </div>
      </Card>
    </div>
  );
}
