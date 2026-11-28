import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { useAsync } from "../../api/useAsync";
import { Button, Card, ErrorBox, Spinner } from "../../components/ui";

function DemoPanel({ onChanged }: { onChanged: () => void }) {
  const navigate = useNavigate();
  const status = useAsync(() => api.demoStatus(), []);
  const [busy, setBusy] = useState<"warmup" | "reset" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const warmup = async () => {
    setBusy("warmup");
    setError(null);
    setInfo(null);
    try {
      const r = await api.warmup();
      navigate(`/teacher/texts/${r.sourceTextId}/compare`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const reset = async () => {
    if (!window.confirm("Tüm veriler demo başlangıç haline dönecek. Emin misiniz?")) return;
    setBusy("reset");
    setError(null);
    try {
      await api.reset();
      setInfo("Veritabanı sıfırlandı ✓");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const Dot = ({ ok, label }: { ok: boolean; label: string }) => (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
      {ok ? "●" : "○"} {label}
    </span>
  );

  return (
    <Card className="border-l-8 border-brand-500">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">🎬 Demo</h2>
          <p className="text-sm text-slate-600">Örnek metni Ali, Ece ve Mert için uyarlayıp karşılaştırma sayfasını açar.</p>
          {status.data && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Dot ok={status.data.llmConfigured} label="LLM" />
              <Dot ok={status.data.morphAvailable} label="Morfoloji servisi" />
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${status.data.cacheOnly ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                {status.data.cacheOnly ? "Sadece önbellek (çevrimdışı)" : "Canlı mod"}
              </span>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button onClick={warmup} disabled={busy !== null}>
            {busy === "warmup" ? <Spinner /> : "⚡"} Örnek metni uyarla
          </Button>
          <Button variant="secondary" onClick={reset} disabled={busy !== null}>
            {busy === "reset" ? <Spinner /> : "↺"} Sıfırla
          </Button>
        </div>
      </div>
      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
      {info && <p className="mt-3 font-semibold text-green-700">{info}</p>}
    </Card>
  );
}

function AddStudentForm({ onAdded }: { onAdded: () => void }) {
  const [name, setName] = useState("");
  const [band, setBand] = useState(1);
  const [interest, setInterest] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.createStudent({ name: name.trim(), readingLevelBand: band, interest: interest.trim() || null });
      setName("");
      setInterest("");
      setBand(1);
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <h2 className="mb-3 text-lg font-extrabold">➕ Öğrenci ekle</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Ad
          <input className="rounded-lg border-2 border-slate-200 px-3 py-2 text-base" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Başlangıç seviyesi
          <select className="rounded-lg border-2 border-slate-200 px-3 py-2 text-base" value={band} onChange={(e) => setBand(+e.target.value)}>
            {[1, 2, 3, 4, 5, 6].map((b) => <option key={b} value={b}>Seviye {b}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          İlgi alanı (isteğe bağlı)
          <input className="rounded-lg border-2 border-slate-200 px-3 py-2 text-base" placeholder="ör. futbol" value={interest} onChange={(e) => setInterest(e.target.value)} />
        </label>
        <div className="flex items-end">
          <Button type="submit" disabled={busy || !name.trim()} className="w-full">{busy ? <Spinner /> : "Ekle"}</Button>
        </div>
      </form>
      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
    </Card>
  );
}

export function ClassPage() {
  const { data, error, loading, reload } = useAsync(() => api.students(), []);
  const latest = useAsync(() => api.latestText().catch(() => null), []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Sınıfım</h1>
        <div className="flex gap-2">
          {latest.data && (
            <Link to={`/teacher/texts/${latest.data.sourceTextId}/compare`}>
              <Button variant="secondary">📊 Son karşılaştırma</Button>
            </Link>
          )}
          <Link to="/teacher/texts/new"><Button>📄 Yeni metin yükle</Button></Link>
        </div>
      </div>

      <DemoPanel onChanged={() => { void reload(); void latest.reload(); }} />

      {loading && <Spinner label="Öğrenciler yükleniyor…" />}
      {error && <ErrorBox message={error} onRetry={reload} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((s) => {
          const total = s.counts.new + s.counts.learning + s.counts.learned || 1;
          return (
            <Card key={s.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-2xl font-extrabold">{s.name}</h3>
                  <p className="text-sm text-slate-600">
                    Seviye {s.readingLevelBand}{s.interest ? ` · İlgi: ${s.interest}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-black text-brand-700">~{Math.round(s.estimatedVocabulary)}</div>
                  <div className="text-xs font-semibold text-slate-500">tahmini kelime</div>
                </div>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full" title="Yeni / Öğreniyor / Öğrendi">
                <div className="bg-red-300" style={{ width: `${(s.counts.new / total) * 100}%` }} />
                <div className="bg-yellow-300" style={{ width: `${(s.counts.learning / total) * 100}%` }} />
                <div className="bg-green-400" style={{ width: `${(s.counts.learned / total) * 100}%` }} />
              </div>
              <div className="flex gap-3 text-sm font-semibold">
                <span className="text-red-700">Yeni {s.counts.new}</span>
                <span className="text-yellow-700">Öğreniyor {s.counts.learning}</span>
                <span className="text-green-700">Öğrendi {s.counts.learned}</span>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Link to={`/teacher/students/${s.id}`}><Button variant="secondary">📈 Rapor</Button></Link>
                <Link to={`/student/${s.id}`}><Button variant="ghost">🧒 Öğrenci ekranı</Button></Link>
                <Link to={`/student/${s.id}/placement`}><Button variant="ghost">🎯 Yerleştirme</Button></Link>
              </div>
            </Card>
          );
        })}
      </div>

      <AddStudentForm onAdded={reload} />
    </div>
  );
}
