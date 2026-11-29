import { ArrowRight, Check, Dumbbell, Hand, Lock, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Suffix, SuffixStatus } from "../../api";
import { useStudentSuffixes, useSuffixes } from "../../api/queries";
import { Button, ButtonLink } from "../../design/components/Button";
import { ErrorNote, Loading } from "../../design/components/StateNote";
import { SUFFIX_STATUS_LABEL, suffixStyle } from "../../design/suffix";
import { BridgeCard } from "./BridgeCard";
import styles from "./MySuffixes.module.css";
import { SkillBars } from "./SkillBars";
import { SuffixTag } from "./SuffixTag";

const ICON: Record<SuffixStatus, typeof Lock> = {
  locked: Lock,
  introduced: Sparkles,
  practicing: Dumbbell,
  mastered: Check,
};

/** Öğrencinin "Eklerim" ekranı: her ek bir durak. Çalışılan ekin durağından alıştırma başlar. */
export default function MySuffixes() {
  const { studentId = "" } = useParams();
  const { data: inventory } = useSuffixes();
  const { data: states, isPending, isError } = useStudentSuffixes(studentId);
  const [bridge, setBridge] = useState<Suffix | null>(null);

  if (isPending) return <Loading />;
  if (isError || !states) return <ErrorNote>Ekler açılamadı.</ErrorNote>;

  const byCode = new Map((inventory ?? []).map((s) => [s.code, s]));
  const base = `/student/${studentId}/suffixes`;
  const active = states.filter((s) => s.status === "practicing" || s.status === "introduced");

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Eklerim</h1>
        <p className={styles.lead}>Her ek bir durak. Renkli eke dokun, işaret dilinde nasıl söylendiğini gör.</p>
      </header>

      {active.length > 0 && (
        <Link to={`${base}/production`} className={styles.cta}>
          <span className={styles.ctaIcon} aria-hidden="true"><Hand size={26} /></span>
          <span className={styles.ctaText}>
            <strong>İşaretten Türkçeye</strong>
            <span>İşaretle anlat, ekleri kelimelere tak</span>
          </span>
          <ArrowRight size={24} aria-hidden="true" />
        </Link>
      )}

      <ol className={styles.road}>
        {[...states].sort((a, b) => a.order - b.order).map((st) => {
          const s = byCode.get(st.code);
          if (!s) return null;
          const Icon = ICON[st.status];
          const waiting = st.status === "locked" && st.unlocked;
          return (
            <li key={st.code} className={`${styles.stop} ${styles[st.status]} ${waiting ? styles.waiting : ""}`} style={suffixStyle(s)}>
              <span className={styles.node} aria-hidden="true"><Icon size={20} /></span>
              <div className={styles.body}>
                <div className={styles.head}>
                  <SuffixTag suffix={s} text={`-${s.allomorphs[0]}`} size="md" />
                  <strong>{s.childLabel}</strong>
                  <span className={styles.status}>{waiting ? "Yeni ek hazır" : SUFFIX_STATUS_LABEL[st.status]}</span>
                </div>

                {st.status !== "locked" && <SkillBars pFunction={st.pFunction} pForm={st.pForm} />}

                {st.status === "locked" && !st.unlocked ? (
                  <p className={styles.note}>Önceki ekleri öğrenince açılır.</p>
                ) : (
                  <div className={styles.actions}>
                    <Button variant={waiting ? "primary" : "secondary"} onClick={() => setBridge(s)}>
                      <Sparkles size={18} aria-hidden="true" /> Köprü kartı
                    </Button>
                    {st.status !== "locked" && s.exercises.includes("meaning") && (
                      <ButtonLink variant="secondary" to={`${base}/${s.code}/meaning`}>Anlamını seç</ButtonLink>
                    )}
                    {st.status !== "locked" && s.exercises.includes("harmony") && (
                      <ButtonLink variant="secondary" to={`${base}/${s.code}/harmony`}>Uyumla</ButtonLink>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <BridgeCard suffix={bridge} onClose={() => setBridge(null)} studentId={studentId} />
    </div>
  );
}
