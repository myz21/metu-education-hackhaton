import { useParams } from "react-router-dom";
import { useAssignment, useSubmitAnswer } from "../../api/queries";
import { DraftPage } from "../../design/components/DraftPage";

export default function QuestionScreen() {
  const { assignmentId = "" } = useParams();
  const { data: assignment } = useAssignment(assignmentId);
  const answer = useSubmitAnswer(assignmentId);

  const question = assignment?.text.questions[0];
  if (!question) return <DraftPage title="Soru" task="A8" />;

  return (
    <DraftPage title={question.text} task="A8 + kamera (B2)">
      {question.options.map((o) => (
        <button key={o} onClick={() => answer.mutate({ questionId: question.id, selected: o })}>{o}</button>
      ))}
      {answer.data && <p>{answer.data.correct ? "Doğru" : "Yanlış"}: {answer.data.selected}</p>}
    </DraftPage>
  );
}
