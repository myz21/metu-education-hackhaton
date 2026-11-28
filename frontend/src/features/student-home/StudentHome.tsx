import { Link, useParams } from "react-router-dom";
import { useAssignments } from "../../api/queries";
import { DraftPage } from "../../design/components/DraftPage";

export default function StudentHome() {
  const { studentId = "" } = useParams();
  const { data: assignments = [] } = useAssignments(studentId);

  return (
    <DraftPage title="Ödevlerim" task="Öğrenci ana sayfası">
      <ul>
        {assignments.map((a) => (
          <li key={a.id}><Link to={`/student/${studentId}/read/${a.id}`}>{a.title}</Link></li>
        ))}
      </ul>
    </DraftPage>
  );
}
