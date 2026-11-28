import { GraduationCap, LogIn, Smile } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useStudents } from "../../api/queries";
import { Avatar } from "../../design/components/Avatar";
import { ButtonLink } from "../../design/components/Button";
import { Logo } from "../../design/components/Logo";
import styles from "./Login.module.css";

export default function Login() {
  const { data: students = [] } = useStudents();
  const [role, setRole] = useState<"student" | "teacher">("student");

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Logo size={72} />
          <h1>Köprü</h1>
          <p>Türk İşaret Dili ile yazılı Türkçe arasında okuma köprüsü</p>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Kim giriyor?">
          <button role="tab" className={styles.tab} aria-selected={role === "student"} onClick={() => setRole("student")}>
            <Smile size={22} aria-hidden="true" /> Öğrenci
          </button>
          <button role="tab" className={styles.tab} aria-selected={role === "teacher"} onClick={() => setRole("teacher")}>
            <GraduationCap size={22} aria-hidden="true" /> Öğretmen
          </button>
        </div>

        {role === "student" ? (
          <section className={`card ${styles.panel}`} role="tabpanel">
            <h2>Kendini seç</h2>
            <ul className={styles.students}>
              {students.map((s) => (
                <li key={s.id}>
                  <Link to={`/student/${s.id}`} className={`tile ${styles.student}`}>
                    <Avatar studentId={s.id} name={s.name} size={56} />
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className={`card ${styles.panel}`} role="tabpanel">
            <h2>Öğretmen girişi</h2>
            <p className={styles.hint}>Okul hesabınızla girin.</p>
            <ButtonLink to="/teacher" size="large" block>
              <LogIn size={22} aria-hidden="true" /> Google ile giriş yap
            </ButtonLink>
          </section>
        )}

        <p className={styles.credit}>Pictogramlar: Sergio Palao, ARASAAC (Aragon Hükümeti), CC BY-NC-SA</p>
      </div>
    </div>
  );
}
