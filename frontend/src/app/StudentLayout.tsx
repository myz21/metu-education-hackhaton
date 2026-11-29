import { BookA, BookOpen, Hand, Puzzle } from "lucide-react";
import { Link, NavLink, Outlet, useMatch, useParams } from "react-router-dom";
import { useStudents } from "../api/queries";
import { A11yMenu } from "../design/components/A11yMenu";
import { Avatar } from "../design/components/Avatar";
import { Logo } from "../design/components/Logo";
import styles from "./StudentLayout.module.css";

// Öğrenci ekranları: telefon önce, büyük dokunma alanları, az yazı.
export default function StudentLayout() {
  const { studentId = "" } = useParams();
  const { data: students } = useStudents();
  const student = students?.find((s) => s.id === studentId);
  // Okuma, soru ve sonuçta alt menü gizli: çocuk tek işe odaklansın
  const focused = useMatch("/student/:studentId/:task/:id");
  const base = `/student/${studentId}`;

  return (
    <div className={`${styles.shell} ${focused ? "" : styles.withTabs}`}>
      <header className={styles.bar}>
        <Link to={base} className={styles.home} aria-label="Ödevlerim">
          <Logo />
          <span className={styles.brandName}>Köprü</span>
        </Link>
        <div className={styles.right}>
          <A11yMenu />
          {student && (
            <span className={styles.who}>
              <Avatar studentId={student.id} name={student.name} size={36} />
              <span className="visually-hidden">{student.name}</span>
            </span>
          )}
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
      {!focused && (
        <nav className={styles.tabs} aria-label="Öğrenci menüsü">
          <NavLink to={base} end><BookOpen size={24} aria-hidden="true" /> Okuma</NavLink>
          <NavLink to={`${base}/words`}><BookA size={24} aria-hidden="true" /> Sözlüğüm</NavLink>
          <NavLink to={`${base}/suffixes`}><Puzzle size={24} aria-hidden="true" /> Eklerim</NavLink>
          <NavLink to={`${base}/practice`} className={styles.tid}><Hand size={24} aria-hidden="true" /> TİD Pratik</NavLink>
        </nav>
      )}
    </div>
  );
}
