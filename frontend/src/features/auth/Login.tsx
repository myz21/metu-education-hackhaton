import { Link } from "react-router-dom";
import { DraftPage } from "../../design/components/DraftPage";

export default function Login() {
  return (
    <DraftPage title="Köprü" task="A11 Giriş">
      <ul>
        <li><Link to="/teacher">Öğretmen olarak gir</Link></li>
        <li><Link to="/student/ali">Öğrenci: Ali</Link></li>
        <li><Link to="/student/ece">Öğrenci: Ece</Link></li>
        <li><Link to="/student/mert">Öğrenci: Mert</Link></li>
      </ul>
    </DraftPage>
  );
}
