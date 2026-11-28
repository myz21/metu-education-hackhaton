import { FilePlus2, LayoutGrid } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Logo } from "../design/components/Logo";
import styles from "./TeacherLayout.module.css";

// Öğretmen ekranları: masaüstü, geniş alan, veri ağırlıklı.
export default function TeacherLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link to="/teacher" className={styles.brand}>
            <Logo /> Köprü
          </Link>
          <nav className={styles.nav} aria-label="Öğretmen menüsü">
            <NavLink to="/teacher" end>
              <LayoutGrid size={18} aria-hidden="true" /> <span className={styles.navLabel}>Sınıfım</span>
            </NavLink>
            <NavLink to="/teacher/upload">
              <FilePlus2 size={18} aria-hidden="true" /> <span className={styles.navLabel}>Yeni metin</span>
            </NavLink>
          </nav>
          <div className={styles.meta}>
            <span className={styles.className}>4-A sınıfı</span>
            <Link to="/">Çıkış</Link>
          </div>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
      <footer className={styles.footer}>Pictogramlar: Sergio Palao, ARASAAC (Aragon Hükümeti), CC BY-NC-SA</footer>
    </div>
  );
}
