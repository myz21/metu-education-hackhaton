import { Link, Outlet, useParams } from "react-router-dom";

// Öğrenci ekranları: tablet, büyük dokunma alanları, az yazı.
export default function StudentLayout() {
  const { studentId } = useParams();
  return (
    <>
      <header>
        <nav>
          <Link to={`/student/${studentId}`}>Ödevlerim</Link> · <Link to="/">Çıkış</Link>
        </nav>
      </header>
      <Outlet />
    </>
  );
}
