import { Eye, EyeOff, GraduationCap, LogIn, Smile } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { DEMO_ACCOUNTS } from "../../api/mock";
import { useAuth } from "../../app/auth-context";
import { Button } from "../../design/components/Button";
import { Logo } from "../../design/components/Logo";
import styles from "./Login.module.css";

type Role = "student" | "teacher";

export default function Login() {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("student");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session) {
    return <Navigate to={session.role === "teacher" ? "/teacher" : `/student/${session.studentId}`} replace />;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Kullanıcı adını ve şifreni yaz.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const s = await login(username, password);
      if (s.role !== role) {
        // Yanlış sekmeden girse de doğru yere gider, sadece sekmeyi düzeltiriz
        setRole(s.role);
      }
      navigate(s.role === "teacher" ? "/teacher" : `/student/${s.studentId}`, { replace: true });
    } catch (err) {
      const status = Number(/^(\d{3})/.exec(err instanceof Error ? err.message : "")?.[1]);
      setError(status === 401 ? "Kullanıcı adı ya da şifre yanlış." : "Giriş yapılamadı. Bağlantını kontrol edip tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  function switchRole(next: Role) {
    setRole(next);
    setError(null);
  }

  const demo = DEMO_ACCOUNTS.filter((a) => a.role === role);

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <h1><Logo size={56} /></h1>
          <p>Türk İşaret Dili ile yazılı Türkçe arasında okuma köprüsü</p>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Kim giriyor?">
          <button role="tab" type="button" className={styles.tab} aria-selected={role === "student"} onClick={() => switchRole("student")}>
            <Smile size={22} aria-hidden="true" /> Öğrenci
          </button>
          <button role="tab" type="button" className={styles.tab} aria-selected={role === "teacher"} onClick={() => switchRole("teacher")}>
            <GraduationCap size={22} aria-hidden="true" /> Öğretmen
          </button>
        </div>

        <form className={`card ${styles.panel}`} role="tabpanel" onSubmit={submit} noValidate>
          <h2>{role === "student" ? "Öğrenci girişi" : "Öğretmen girişi"}</h2>

          <label className={styles.field}>
            <span>Kullanıcı adı</span>
            <input className={styles.input} value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" autoCapitalize="none" spellCheck={false} />
          </label>

          <label className={styles.field}>
            <span>Şifre</span>
            <span className={styles.passwordRow}>
              <input className={styles.input} type={showPassword ? "text" : "password"} value={password}
                onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <button type="button" className={styles.reveal} onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"} aria-pressed={showPassword}>
                {showPassword ? <EyeOff size={22} aria-hidden="true" /> : <Eye size={22} aria-hidden="true" />}
              </button>
            </span>
          </label>

          {error && <p className={styles.error} role="alert">{error}</p>}

          <Button type="submit" size="large" block disabled={busy}>
            <LogIn size={22} aria-hidden="true" /> {busy ? "Giriş yapılıyor" : "Giriş yap"}
          </Button>
        </form>

        {(import.meta.env.DEV || import.meta.env.VITE_MOCK === "true") && (
          <aside className={styles.demo} aria-label="Demo hesapları">
            <strong>Demo hesapları</strong>
            <ul>
              {demo.map((a) => (
                <li key={a.username}>
                  <button type="button" onClick={() => { setUsername(a.username); setPassword(a.password); setError(null); }}>
                    {a.name}: <code>{a.username}</code> / <code>{a.password}</code>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}

        <p className={styles.credit}>Resimler: Google Noto Emoji (Apache 2.0) ve Sergio Palao, ARASAAC (Aragon Hükümeti), CC BY-NC-SA</p>
      </div>
    </div>
  );
}
