import { Accessibility, Contrast, Type } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { applyA11yPrefs, loadA11yPrefs, saveA11yPrefs, type A11yPref } from "../a11y";
import styles from "./A11yMenu.module.css";

/** Üst çubuktaki erişilebilirlik menüsü: büyük yazı ve yüksek kontrast. */
export function A11yMenu() {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<A11yPref[]>(loadA11yPrefs);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyA11yPrefs(prefs);
    saveA11yPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const toggle = (p: A11yPref) => setPrefs((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  return (
    <div className={styles.wrap} ref={ref}>
      <button type="button" className={styles.trigger} aria-expanded={open} aria-label="Erişilebilirlik ayarları"
        onClick={() => setOpen(!open)}>
        <Accessibility size={24} aria-hidden="true" />
      </button>
      {open && (
        <div className={styles.menu} role="group" aria-label="Erişilebilirlik">
          <label className={styles.option}>
            <Type size={20} aria-hidden="true" /> Büyük yazı
            <input type="checkbox" checked={prefs.includes("large-text")} onChange={() => toggle("large-text")} />
          </label>
          <label className={styles.option}>
            <Contrast size={20} aria-hidden="true" /> Yüksek kontrast
            <input type="checkbox" checked={prefs.includes("high-contrast")} onChange={() => toggle("high-contrast")} />
          </label>
        </div>
      )}
    </div>
  );
}
