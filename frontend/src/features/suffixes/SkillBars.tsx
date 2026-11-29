import { percent } from "../../design/paper";
import styles from "./Suffixes.module.css";

/** İki beceri: "Anlamı" (işlev) ve "Yazılışı" (biçim). Değer çubukla ve yüzdeyle (renk tek başına değil). */
export function SkillBars({ pFunction, pForm }: { pFunction: number; pForm: number }) {
  return (
    <div>
      <Bar label="Anlamı" value={pFunction} />
      <Bar label="Yazılışı" value={pForm} />
    </div>
  );
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className={styles.bar}>
      <span>{label}</span>
      <span className={styles.track} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}>
        <span className={styles.fill} style={{ width: `${Math.round(value * 100)}%` }} />
      </span>
      <span className={styles.value}>{percent(value)}</span>
    </div>
  );
}
