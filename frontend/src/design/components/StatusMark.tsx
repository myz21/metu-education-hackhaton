import type { WordStatus } from "../../api";
import styles from "./StatusMark.module.css";

export function StatusMark({ status }: { status: WordStatus }) {
  return <span className={`${styles.mark} ${styles[status]}`} aria-hidden="true" />;
}
