import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import type { AdaptedTextDto, SourceTextDto } from "../../api/types";
import { useAsync } from "../../api/useAsync";
import { RatioBadge } from "../../components/RatioBadge";
import { Button, Card, ErrorBox, Spinner } from "../../components/ui";

type Progress = { state: "pending" | "running" | "done" | "error"; result?: AdaptedTextDto; error?: string };

export function NewTextPage() {
  const navigate = useNavigate();
  const students = useAsync(() => api.students(), []);
  const [tab, setTab] = useState<"text" | "image">("text");
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [source, setSource] = useState<SourceTextDto | null>(null);
  const [edited, setEdited] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [progress, setProgress] = useState<Record<number, Progress>>({});
  const [adapting, setAdapting] = useState(false);

  useEffect(() => {
    if (students.data && selected.length === 0) setSelected(students.data.map((s) => s.id));
  }, [students.data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const extract = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = tab === "image" && file ? await api.createTextFromImage(file) : await api.createTextFromString(rawText);
      setSource(r);
      setEdited(r.originalText);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const saveEdits = async (): Promise<SourceTextDto | null> => {
    if (!source) return null;
    if (edited.trim() === source.originalText.trim()) return source;
    const r = await api.updateText(source.sourceTextId, edited);
    setSource(r);
    return r;
  };

  const adapt = async () => {
    if (!source || selected.length === 0) return;
    setAdapting(true);
    setError(null);
    try {
      const s = await saveEdits();
      if (!s) return;
      const init: Record<number, Progress> = {};
      selected.forEach((id) => (init[id] = { state: "running" }));
      setProgress(init);
      // One request per student so each gets its own progress indicator (backend parallelises anyway).
      await Promise.all(
        selected.map(async (id) => {
          try {
            const [r] = await api.adapt(s.sourceTextId, [id]);
            setProgress((p) => ({ ...p, [id]: { state: "done", result: r } }));
          } catch (e) {
            setProgress((p) => ({ ...p, [id]: { state: "error", error: e instanceof Error ? e.message : String(e) } }));
          }
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAdapting(false);
    }
  };

  const allDone = Object.keys(progress).length > 0 && Object.values(progress).every((p) => p.state === "done" || p.state === "error");
  const anyDone = Object.values(progress).some((p) => p.state === "done");

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-black">Yeni metin yükle</h1>

      <Card>
        <div className="mb-4 flex gap-2">
          <Button variant={tab === "text" ? "primary" : "secondary"} onClick={() => setTab("text")}>✍️ Metin yapıştır</Button>
          <Button variant={tab === "image" ? "primary" : "secondary"} onClick={() => setTab("image")}>📷 Fotoğraf yükle</Button>
        </div>
        {tab === "text" ? (
          <textarea
            className="h-40 w-full rounded-xl border-2 border-slate-200 p-3 text-lg"
            placeholder="Ders kitabındaki metni buraya yapıştırın…"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            {preview && <img src={preview} alt="Yüklenen sayfa" className="max-h-72 w-fit rounded-xl ring-1 ring-slate-200" />}
          </div>
        )}
        <div className="mt-4">
          <Button onClick={extract} disabled={busy || (tab === "text" ? !rawText.trim() : !file)}>
            {busy ? <Spinner /> : "🔎"} {tab === "image" ? "Metni çıkar" : "Metni hazırla"}
          </Button>
        </div>
        {error && <div className="mt-3"><ErrorBox message={error} /></div>}
      </Card>

      {source && (
        <Card>
          <h2 className="mb-2 text-lg font-extrabold">Metni kontrol edin ve düzeltin</h2>
          <textarea className="h-40 w-full rounded-xl border-2 border-brand-200 p-3 text-lg" value={edited} onChange={(e) => setEdited(e.target.value)} />
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-slate-600">Anahtar kelimeler:</span>
            {source.keyLemmas.map((k) => (
              <span key={k} className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">{k}</span>
            ))}
          </div>

          <h2 className="mb-2 mt-6 text-lg font-extrabold">Öğrencileri seçin</h2>
          <div className="flex flex-wrap gap-2">
            {students.data?.map((s) => {
              const on = selected.includes(s.id);
              const p = progress[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelected((sel) => (on ? sel.filter((x) => x !== s.id) : [...sel, s.id]))}
                  className={`flex min-w-[10rem] flex-col items-start gap-1 rounded-xl border-4 px-4 py-2 text-left ${
                    on ? "border-brand-500 bg-brand-50" : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="text-lg font-bold">{on ? "☑" : "☐"} {s.name}</span>
                  <span className="text-xs text-slate-500">Seviye {s.readingLevelBand}</span>
                  {p?.state === "running" && <Spinner label="Uyarlanıyor…" />}
                  {p?.state === "done" && p.result && (
                    <span className="flex items-center gap-1 text-sm font-bold text-green-700">✓ <RatioBadge ratio={p.result.newWordRatio} passed={p.result.passedValidation} /></span>
                  )}
                  {p?.state === "error" && <span className="text-sm font-bold text-red-700">✗ {p.error}</span>}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button big onClick={adapt} disabled={adapting || selected.length === 0}>
              {adapting ? <Spinner /> : "✨"} Uyarla
            </Button>
            {allDone && anyDone && (
              <Button big variant="success" onClick={() => navigate(`/teacher/texts/${source.sourceTextId}/compare`)}>
                📊 Karşılaştırmayı aç
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
