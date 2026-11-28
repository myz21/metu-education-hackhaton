import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useAsync } from "../../api/useAsync";
import { ErrorBox, Spinner } from "../../components/ui";

const AVATARS = ["🦊", "🐼", "🐯", "🐸", "🐨", "🦁", "🐰", "🐙"];

export function StudentSelectPage() {
  const { data, error, loading, reload } = useAsync(() => api.students(), []);
  return (
    <div className="flex flex-col items-center gap-8 py-6">
      <h1 className="text-4xl font-black">Sen kimsin?</h1>
      {loading && <Spinner />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
        {data?.map((s, i) => (
          <Link
            key={s.id}
            to={`/student/${s.id}`}
            className="flex flex-col items-center gap-2 rounded-3xl bg-white p-8 shadow-md ring-4 ring-transparent transition hover:ring-amber-400 active:scale-95"
          >
            <span className="text-7xl">{AVATARS[i % AVATARS.length]}</span>
            <span className="text-3xl font-extrabold">{s.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
