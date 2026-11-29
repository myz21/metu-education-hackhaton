import { X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Suffix, TidBridge } from "../../../api";
import { useUpdateBridge } from "../../../api/queries";
import { Button } from "../../../design/components/Button";
import { ErrorNote } from "../../../design/components/StateNote";
import styles from "./SuffixMap.module.css";

/** Öğretmen köprü kartının metnini düzenler ve "doğrulandı" olarak işaretler. */
export function BridgeEditor({ suffix, onClose }: { suffix: Suffix | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const update = useUpdateBridge();
  const [draft, setDraft] = useState<TidBridge | null>(null);
  const [gloss, setGloss] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (suffix) {
      setDraft(suffix.bridge);
      setGloss(suffix.bridge.tidGloss.join(" "));
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) dialog.close();
  }, [suffix]);

  function save(e: FormEvent) {
    e.preventDefault();
    if (!suffix || !draft) return;
    const tidGloss = gloss.split(/\s+/).filter(Boolean).map((g) => g.toLocaleUpperCase("tr"));
    const bridge = { ...draft, tidGloss, tidHighlightIndex: Math.min(draft.tidHighlightIndex, Math.max(0, tidGloss.length - 1)) };
    update.mutate({ code: suffix.code, bridge }, { onSuccess: onClose });
  }

  const set = (patch: Partial<TidBridge>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const glosses = gloss.split(/\s+/).filter(Boolean);

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose} aria-labelledby="bridge-edit-title">
      {suffix && draft && (
        <form className={styles.form} onSubmit={save}>
          <div className={styles.formHead}>
            <h2 id="bridge-edit-title">{suffix.label}: köprü kartı</h2>
            <button type="button" className={styles.icon} onClick={onClose} aria-label="Kapat"><X size={20} aria-hidden="true" /></button>
          </div>
          <label>
            TİD stratejisi
            <textarea rows={3} value={draft.strategy} onChange={(e) => set({ strategy: e.target.value })} required />
          </label>
          <label>
            TİD glossları (boşlukla)
            <input value={gloss} onChange={(e) => setGloss(e.target.value)} />
          </label>
          <label>
            Vurgulanan işaret
            <select value={draft.tidHighlightIndex} onChange={(e) => set({ tidHighlightIndex: Number(e.target.value) })}>
              {glosses.map((g, i) => <option key={i} value={i}>{g.toLocaleUpperCase("tr")}</option>)}
            </select>
          </label>
          <label>
            Türkçe cümle
            <input value={draft.turkish} onChange={(e) => set({ turkish: e.target.value })} />
          </label>
          <div className={styles.row2}>
            <label>
              Vurgulanan kelime
              <input value={draft.turkishHighlight.word}
                onChange={(e) => set({ turkishHighlight: { ...draft.turkishHighlight, word: e.target.value } })} />
            </label>
            <label>
              Ek
              <input value={draft.turkishHighlight.suffix}
                onChange={(e) => set({ turkishHighlight: { ...draft.turkishHighlight, suffix: e.target.value } })} />
            </label>
          </div>
          <label className={styles.check}>
            <input type="checkbox" checked={draft.verified} onChange={(e) => set({ verified: e.target.checked })} />
            Bir TİD uzmanı doğruladı
          </label>
          {update.isError && <ErrorNote>Kaydedilemedi.</ErrorNote>}
          <Button type="submit" size="large" block disabled={update.isPending}>Kaydet</Button>
        </form>
      )}
    </dialog>
  );
}
