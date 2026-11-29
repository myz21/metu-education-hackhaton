import { Award, ChevronDown, Flame, Trophy } from "lucide-react";
import type { Rewards } from "../../api";
import { Pill } from "../../design/components/Pill";
import { BadgeTile } from "./BadgeTile";
import styles from "./RewardsCard.module.css";

/** Öğrencinin seviyesi, puanı, günlük serisi ve rozetleri. Sıralama yok, sadece kendi ilerlemesi. */
export function RewardsCard({ rewards }: { rewards: Rewards }) {
  const earned = rewards.badges.filter((b) => b.earned);
  const pct = Math.round((rewards.levelXp / rewards.levelGoal) * 100);

  return (
    <section className={`card ${styles.card}`} aria-labelledby="rewards-heading">
      <div className={styles.top}>
        <span className={styles.level} aria-hidden="true">
          <span><strong>{rewards.level}</strong><small>seviye</small></span>
        </span>
        <div className={styles.progress}>
          <h2 id="rewards-heading" className={styles.progressTop}>
            Seviye {rewards.level}
            <span>{rewards.levelXp} / {rewards.levelGoal} puan</span>
          </h2>
          <div className={styles.bar} role="img" aria-label={`Sonraki seviyeye %${pct}`}>
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className={styles.facts}>
        <Pill tone="blue"><Flame size={14} aria-hidden="true" /> {rewards.streakDays} gün seri</Pill>
        <Pill tone="neutral"><Award size={14} aria-hidden="true" /> {earned.length} / {rewards.badges.length} rozet</Pill>
        {rewards.bestGameScore > 0 && <Pill tone="neutral"><Trophy size={14} aria-hidden="true" /> En iyi oyun {rewards.bestGameScore}</Pill>}
      </div>

      <details className={styles.badges}>
        <summary>Rozetlerim <ChevronDown size={22} className={styles.chevron} aria-hidden="true" /></summary>
        <div className={styles.badgeList}>
          {[...earned, ...rewards.badges.filter((b) => !b.earned)].map((b) => <BadgeTile key={b.id} badge={b} />)}
        </div>
      </details>
    </section>
  );
}
