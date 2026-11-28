import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAsync } from "../api/useAsync";

export function Attribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-slate-500 ${className}`}>
      Piktogram yazarı: Sergio Palao. Kaynak: ARASAAC (arasaac.org). Lisans: CC BY-NC-SA. Sahibi: Aragon Hükümeti (İspanya).
    </p>
  );
}

function StudentPicker() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data } = useAsync(() => api.students(), []);
  return (
    <select
      className="rounded-lg border-2 border-brand-200 bg-white px-3 py-2 text-base font-semibold"
      value={id ?? ""}
      onChange={(e) => e.target.value && navigate(`/student/${e.target.value}`)}
      aria-label="Öğrenci seç"
    >
      <option value="">Öğrenci seç…</option>
      {data?.map((s) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  );
}

export function Layout() {
  const loc = useLocation();
  const studentMode = loc.pathname.startsWith("/student");
  const navCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 font-semibold ${isActive ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`;

  return (
    <div className={`flex min-h-screen flex-col ${studentMode ? "bg-amber-50" : "bg-slate-50"}`}>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to={studentMode ? "/student" : "/teacher"} className="mr-2 flex items-center gap-2 text-2xl font-black text-brand-700">
            <span aria-hidden>🌉</span> Köprü
          </Link>

          <div className="flex rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Mod">
            <Link
              to="/teacher"
              className={`rounded-lg px-4 py-1.5 font-bold ${!studentMode ? "bg-white text-brand-700 shadow" : "text-slate-500"}`}
            >
              👩‍🏫 Öğretmen
            </Link>
            <Link
              to="/student"
              className={`rounded-lg px-4 py-1.5 font-bold ${studentMode ? "bg-white text-amber-700 shadow" : "text-slate-500"}`}
            >
              🧒 Öğrenci
            </Link>
          </div>

          {studentMode ? (
            <div className="ml-auto"><StudentPicker /></div>
          ) : (
            <nav className="ml-auto flex flex-wrap gap-1">
              <NavLink to="/teacher" end className={navCls}>Sınıf</NavLink>
              <NavLink to="/teacher/texts/new" className={navCls}>Metin yükle</NavLink>
              <NavLink to="/admin/signs" className={navCls}>İşaret şablonları</NavLink>
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 no-print">
        <div className="mx-auto max-w-7xl px-4">
          <Attribution />
        </div>
      </footer>
    </div>
  );
}
