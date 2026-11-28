import type { ReactNode } from "react";
import styles from "./DraftPage.module.css";

// Henüz tasarlanmamış ekranlar için geçici çerçeve. Ekran yapıldıkça kaldırılır.
export function DraftPage({ title, task, children }: { title: string; task: string; children?: ReactNode }) {
  return (
    <main className={styles.page}>
      <p className={styles.label}>Taslak ekran · {task}</p>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
