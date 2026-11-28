import { FilePlus2, LayoutGrid, LogOut } from "lucide-react";
import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { A11yMenu } from "../design/components/A11yMenu";
import { Logo } from "../design/components/Logo";
import { Pill } from "../design/components/Pill";
import { useAuth } from "./auth-context";
import styles from "./TeacherLayout.module.css";

// Öğretmen ekranları: masaüstü, geniş alan, veri ağırlıklı.
export default function TeacherLayout() {
  // Önizleme, "Yeni metin" akışının ikinci adımı
  const inPreview = useMatch("/teacher/preview/*");
  const { logout } = useAuth();
  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <Link to="/teacher" className={styles.brand}>
            <Logo />
            <span className={styles.brandText}>
              <span className={styles.brandName}>Köprü</span>
              <span className={styles.brandRole}>Öğretmen</span>
            </span>
          </Link>
          <nav className={styles.nav} aria-label="Öğretmen menüsü">
            <NavLink to="/teacher" end aria-label="Sınıfım">
              <LayoutGrid size={18} aria-hidden="true" /> <span className={styles.navLabel}>Sınıfım</span>
            </NavLink>
            <NavLink to="/teacher/upload" aria-label="Yeni metin" className={({ isActive }) => (isActive || inPreview ? styles.current : undefined)}>
              <FilePlus2 size={18} aria-hidden="true" /> <span className={styles.navLabel}>Yeni metin</span>
            </NavLink>
          </nav>
          <div className={styles.meta}>
            <span className={styles.className}><Pill tone="blue">4-A sınıfı</Pill></span>
            <A11yMenu />
            <button type="button" className={styles.logout} onClick={logout}>
              <LogOut size={18} aria-hidden="true" /> Çıkış
            </button>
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
