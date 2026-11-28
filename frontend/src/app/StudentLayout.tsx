import { Link, Outlet, useParams } from "react-router-dom";
import { useStudents } from "../api/queries";
import { Avatar } from "../design/components/Avatar";
import { Logo } from "../design/components/Logo";
import styles from "./StudentLayout.module.css";

// Öğrenci ekranları: telefon önce, büyük dokunma alanları, az yazı.
export default function StudentLayout() {
  const { studentId = "" } = useParams();
  const { data: students } = useStudents();
  const student = students?.find((s) => s.id === studentId);

  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <Link to={`/student/${studentId}`} className={styles.home} aria-label="Ödevlerim">
          <Logo />
          <span className={styles.brandName}>Köprü</span>
        </Link>
        {student && (
          <span className={styles.who}>
            {student.name}
            <Avatar studentId={student.id} name={student.name} size={36} />
          </span>
        )}
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
