import { BookA, BookOpen, Gamepad2, Hand, LogOut, Puzzle } from "lucide-react";
import { Link, NavLink, Outlet, useMatch, useParams } from "react-router-dom";
import { A11yMenu } from "../design/components/A11yMenu";
import { Avatar } from "../design/components/Avatar";
import { Logo } from "../design/components/Logo";
import { useAuth } from "./auth-context";
import styles from "./StudentLayout.module.css";

// Öğrenci ekranları: telefon önce, büyük dokunma alanları, az yazı.
export default function StudentLayout() {
  const { studentId = "" } = useParams();
  const { session, logout } = useAuth();
  // Okuma, soru, sonuç, pratik kelimesi ve oyunda alt menü gizli: çocuk tek işe odaklansın
  const focused = useMatch("/student/:studentId/:task/:id");
  const playing = useMatch("/student/:studentId/game");
  const hideTabs = !!focused || !!playing;
  const base = `/student/${studentId}`;

  return (
    <div className={`${styles.shell} ${hideTabs ? "" : styles.withTabs}`}>
      <header className={styles.bar}>
        <Link to={base} className={styles.home} aria-label="Ödevlerim">
          <Logo />
          <span className={styles.brandName}>Köprü</span>
        </Link>
        <div className={styles.right}>
          <A11yMenu />
          {session && (
            <span className={styles.who}>
              <Avatar studentId={studentId} name={session.name} size={36} />
              <span className="visually-hidden">{session.name}</span>
            </span>
          )}
          <button type="button" className={styles.logout} onClick={logout} aria-label="Çıkış yap">
            <LogOut size={22} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
      {!hideTabs && (
        <nav className={styles.tabs} aria-label="Öğrenci menüsü">
          <NavLink to={base} end><BookOpen size={24} aria-hidden="true" /> Okuma</NavLink>
          <NavLink to={`${base}/words`}><BookA size={24} aria-hidden="true" /> Sözlüğüm</NavLink>
          <NavLink to={`${base}/suffixes`}><Puzzle size={24} aria-hidden="true" /> Eklerim</NavLink>
          <NavLink to={`${base}/practice`} className={styles.tid}><Hand size={24} aria-hidden="true" /> Pratik</NavLink>
          <NavLink to={`${base}/game`} className={styles.tid}><Gamepad2 size={24} aria-hidden="true" /> Oyun</NavLink>
        </nav>
      )}
    </div>
  );
}
