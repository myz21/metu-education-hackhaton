import { LogIn } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useStudents } from "../../api/queries";
import { ButtonLink } from "../../design/components/Button";
import { Logo } from "../../design/components/Logo";
import { PaperStrip } from "../../design/components/PaperStrip";
import { studentPaper } from "../../design/paper";
import styles from "./Login.module.css";

export default function Login() {
  const { data: students = [] } = useStudents();

  return (
    <div className={styles.page}>
      <section className={styles.brandSide}>
        <p className={styles.brand}><Logo size={40} /> Köprü</p>
        <h1 className={styles.claim}>
          Her öğrenciye kendi <span className={styles.strip}><PaperStrip seed="okuma">okuma</PaperStrip></span> metni.
        </h1>
        <div className={styles.foot}>
          <p>İşitme engelli öğrenciler için okuma: bildiği kelimelere göre uyarlanmış metin, Türk İşaret Dili ile cevap.</p>
          <p className={styles.credit}>Pictogramlar: Sergio Palao, ARASAAC (Aragon Hükümeti), CC BY-NC-SA</p>
        </div>
      </section>

      <section className={styles.choose}>
        <div>
          <h2>Öğretmen</h2>
          <p>Okul hesabınızla girin.</p>
          <ButtonLink to="/teacher" size="large" block>
            <LogIn size={22} aria-hidden="true" /> Google ile giriş yap
          </ButtonLink>
        </div>
        <div>
          <h2>Öğrenci</h2>
          <p>Kendi kâğıdını seç.</p>
          <ul className={styles.students}>
            {students.map((s) => (
              <li key={s.id}>
                <Link to={`/student/${s.id}`} className={`paper-cut ${styles.student}`}
                  style={{ "--paper": studentPaper(s.id) } as CSSProperties}>
                  <span className={styles.initial} aria-hidden="true">{s.name[0]}</span>
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
