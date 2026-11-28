import { Link, useParams } from "react-router-dom";
import { useAssignment } from "../../api/queries";
import { DraftPage } from "../../design/components/DraftPage";

export default function Reading() {
  const { studentId, assignmentId = "" } = useParams();
  const { data: assignment } = useAssignment(assignmentId);

  return (
    <DraftPage title={assignment?.title ?? "…"} task="A7 · pictogram, yeni kelime, TİD videosu">
      <p>{assignment?.text.words.map((w) => (w.isNew ? `[${w.surface}]` : w.surface)).join(" ")}</p>
      <Link to={`/student/${studentId}/questions/${assignmentId}`}>Sorulara geç</Link>
    </DraftPage>
  );
}
