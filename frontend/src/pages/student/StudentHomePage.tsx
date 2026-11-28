import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAsync } from "../../api/useAsync";
import { Button, ErrorBox, Spinner } from "../../components/ui";

export function StudentHomePage() {
  const { id } = useParams();
  const sid = Number(id);
  const profile = useAsync(() => api.profile(sid), [sid]);
  const texts = useAsync(() => api.studentAdapted(sid), [sid]);

  return (
    <div className="flex flex-col gap-6">
      {profile.data && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm">
          <div>
            <h1 className="text-4xl font-black">Merhaba {profile.data.student.name}! 👋</h1>
            <p className="mt-1 text-xl text-slate-600">Yaklaşık <b className="text-brand-700">{Math.round(profile.data.student.estimatedVocabulary)}</b> kelime biliyorsun.</p>
          </div>
          <Link to={`/student/${sid}/placement`}><Button big variant="secondary">🎯 Kelime oyunu</Button></Link>
        </div>
      )}
      {profile.error && <ErrorBox message={profile.error} onRetry={profile.reload} />}

      <h2 className="text-2xl font-extrabold">📚 Okuma metinlerim</h2>
      {texts.loading && <Spinner />}
      {texts.error && <ErrorBox message={texts.error} onRetry={texts.reload} />}
      {texts.data?.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-xl text-slate-500">Henüz metin yok. Öğretmenin yakında bir metin hazırlayacak.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {texts.data?.map((t) => (
          <Link
            key={t.id}
            to={`/student/${sid}/read/${t.id}`}
            className="flex flex-col gap-2 rounded-3xl bg-white p-6 shadow-sm ring-4 ring-transparent transition hover:ring-amber-400 active:scale-95"
          >
            <span className="text-5xl">📖</span>
            <span className="text-2xl font-extrabold">{t.title}</span>
            <span className="text-sm text-slate-500">{new Date(t.createdAt).toLocaleDateString("tr-TR")}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
