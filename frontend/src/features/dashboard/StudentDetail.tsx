import { useParams } from "react-router-dom";
import { DraftPage } from "../../design/components/DraftPage";

export default function StudentDetail() {
  const { studentId } = useParams();
  return <DraftPage title={`Öğrenci detayı: ${studentId}`} task="A9 · kelime haritası" />;
}
