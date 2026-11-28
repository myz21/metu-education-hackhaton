import type { ReactNode } from "react";
import styles from "./Pill.module.css";

export type PillTone = "blue" | "teal" | "amber" | "coral" | "green" | "red" | "neutral";

export function Pill({ tone = "neutral", children }: { tone?: PillTone; children: ReactNode }) {
  return <span className={`${styles.pill} ${styles[tone]}`}>{children}</span>;
}
