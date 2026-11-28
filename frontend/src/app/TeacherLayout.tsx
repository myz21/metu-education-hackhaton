import { Link, Outlet } from "react-router-dom";

// Öğretmen ekranları: masaüstü, geniş alan, veri ağırlıklı.
export default function TeacherLayout() {
  return (
    <>
      <header>
        <nav>
          <Link to="/teacher">Köprü · Öğretmen</Link> · <Link to="/">Çıkış</Link>
        </nav>
      </header>
      <Outlet />
    </>
  );
}
