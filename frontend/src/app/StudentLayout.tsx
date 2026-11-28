import { House } from "lucide-react";
import type { CSSProperties } from "react";
import { Link, Outlet, useParams } from "react-router-dom";
import { useStudents } from "../api/queries";
import { studentPaper } from "../design/paper";
import styles from "./StudentLayout.module.css";

// Öğrenci ekranları: telefon önce, büyük dokunma alanları, az yazı.
export default function StudentLayout() {
  const { studentId = "" } = useParams();
  const { data: students } = useStudents();
  const student = students?.find((s) => s.id === studentId);
  const style = { "--paper": studentPaper(studentId) } as CSSProperties;

  return (
    <div className={styles.shell} style={style}>
      <header className={styles.bar}>
        <Link to={`/student/${studentId}`} className={styles.home} aria-label="Ödevlerim">
          <House size={28} aria-hidden="true" />
        </Link>
        {student && (
          <span className={styles.who}>
            <span className={styles.initial} aria-hidden="true">{student.name[0]}</span>
            {student.name}
          </span>
        )}
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
