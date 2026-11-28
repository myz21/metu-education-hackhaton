import type { ReactNode } from "react";
import styles from "./StateNote.module.css";

export function Loading({ children = "Yükleniyor" }: { children?: ReactNode }) {
  return (
    <div className={`${styles.note} ${styles.loading}`} role="status">
      <span className={styles.dots} aria-hidden="true"><span /><span /><span /></span>
      <span>{children}</span>
    </div>
  );
}

export function ErrorNote({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={`${styles.note} ${styles.error}`} role="alert">
      <span>{children}</span>
      {action}
    </div>
  );
}
