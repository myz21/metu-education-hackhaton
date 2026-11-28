import { Link } from "react-router-dom";
import { useStudents } from "../../api/queries";
import { DraftPage } from "../../design/components/DraftPage";

export default function TeacherDashboard() {
  const { data: students = [], isPending } = useStudents();

  return (
    <DraftPage title="Öğretmen paneli" task="A9">
      <p><Link to="/teacher/upload">Yeni metin yükle</Link></p>
      {isPending && <p>Yükleniyor…</p>}
      <ul>
        {students.map((s) => (
          <li key={s.id}>
            <Link to={`/teacher/students/${s.id}`}>{s.name}</Link> ({s.knownWordCount} kelime)
          </li>
        ))}
      </ul>
    </DraftPage>
  );
}
