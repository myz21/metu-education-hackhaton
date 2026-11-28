import { BookOpenCheck, Flame, Footprints, Gamepad2, Hand, Lock, Sparkles, Star } from "lucide-react";
import type { Badge } from "../../api";
import styles from "./BadgeTile.module.css";

const ICONS: Record<string, typeof Star> = {
  "ilk-adim": Footprints,
  "kelime-5": BookOpenCheck,
  "kelime-10": BookOpenCheck,
  "seri-3": Flame,
  kusursuz: Sparkles,
  "oyun-100": Gamepad2,
  "isaret-10": Hand,
};

export function BadgeTile({ badge, fresh }: { badge: Badge; fresh?: boolean }) {
  const Icon = badge.earned ? (ICONS[badge.id] ?? Star) : Lock;
  return (
    <div className={`${styles.badge} ${badge.earned ? "" : styles.locked} ${fresh ? styles.fresh : ""}`}>
      <span className={styles.icon} aria-hidden="true"><Icon size={22} /></span>
      <span className={styles.text}>
        <strong>{badge.title}</strong>
        <span>{badge.earned ? badge.description : `Kilitli: ${badge.description.toLocaleLowerCase("tr")}`}</span>
      </span>
    </div>
  );
}
