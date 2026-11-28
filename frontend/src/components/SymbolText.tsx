import type { Token } from "../api/types";
import { Pictogram } from "./Pictogram";

interface Props {
  sentences: { tokens: Token[] }[];
  onWordClick?: (token: Token) => void;
  /** Font size of the words in px (reading pages use >= 28). */
  fontSize?: number;
  pictoSize?: number;
  selectedLemma?: string | null;
}

/**
 * Symbol-supported text: every word token is an inline-block column with a pictogram above it.
 * Stopwords / proper nouns keep an empty pictogram slot so the line stays aligned.
 * New words get a thick coloured frame.
 */
export function SymbolText({ sentences, onWordClick, fontSize = 28, pictoSize = 56, selectedLemma }: Props) {
  return (
    <div className="leading-none">
      {sentences.map((s, si) => (
        <div key={si} className="mb-4 flex flex-wrap items-end gap-x-2 gap-y-4">
          {s.tokens.map((t, ti) => {
            if (!t.isWord) {
              return (
                <span key={ti} className="self-end pb-2 font-semibold text-slate-800" style={{ fontSize }}>
                  {t.text}
                </span>
              );
            }
            const showPicto = !t.isStopword && !t.isProperNoun;
            const selected = selectedLemma != null && t.lemma === selectedLemma;
            const clickable = !!onWordClick;
            return (
              <button
                key={ti}
                type="button"
                disabled={!clickable}
                onClick={() => onWordClick?.(t)}
                className={`inline-flex flex-col items-center rounded-xl px-1.5 pb-1 pt-1.5 transition ${
                  t.isNew ? "border-4 border-newword bg-amber-50" : "border-4 border-transparent"
                } ${selected ? "ring-4 ring-brand-500" : ""} ${clickable ? "hover:bg-brand-50 active:scale-95" : "cursor-default"}`}
                title={t.isNew ? "Yeni kelime" : undefined}
              >
                <Pictogram url={showPicto ? t.pictogramUrl : null} alt={t.text} size={pictoSize} empty={!showPicto} />
                <span
                  className={`mt-1 whitespace-nowrap ${t.isNew ? "font-extrabold text-amber-900" : "font-semibold text-slate-900"}`}
                  style={{ fontSize }}
                >
                  {t.text}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
