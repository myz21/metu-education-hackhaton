import type { PictoOption } from "../api/types";
import { Pictogram } from "./Pictogram";

interface Props {
  options: PictoOption[];
  onChoose: (lemma: string) => void;
  chosen?: string | null;
  /** Once known, the correct lemma is highlighted green and a wrong choice red. */
  correctLemma?: string | null;
  disabled?: boolean;
  showLabels?: boolean;
}

/** Four big pictogram cards. Feedback is purely visual (colour, ✓/✗, animation). */
export function PictoChoiceGrid({ options, onChoose, chosen, correctLemma, disabled, showLabels = true }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {options.map((o) => {
        const isChosen = chosen === o.lemma;
        const isCorrect = correctLemma != null && o.lemma === correctLemma;
        const isWrongChosen = isChosen && correctLemma != null && !isCorrect;
        let ring = "border-slate-200 hover:border-brand-500";
        if (isCorrect && chosen) ring = "border-green-500 bg-green-50 animate-pop";
        else if (isWrongChosen) ring = "border-red-500 bg-red-50 animate-shake";
        else if (isChosen) ring = "border-brand-500";
        return (
          <button
            key={o.lemma}
            type="button"
            disabled={disabled}
            onClick={() => onChoose(o.lemma)}
            className={`relative flex flex-col items-center gap-2 rounded-2xl border-8 bg-white p-4 shadow-sm transition active:scale-95 disabled:cursor-default ${ring}`}
          >
            <Pictogram url={o.pictogramUrl} alt={o.label} size={140} />
            {showLabels && <span className="text-2xl font-bold">{o.label}</span>}
            {isCorrect && chosen && <span className="absolute right-2 top-2 rounded-full bg-green-500 px-2 text-3xl font-black text-white">✓</span>}
            {isWrongChosen && <span className="absolute right-2 top-2 rounded-full bg-red-500 px-2 text-3xl font-black text-white">✗</span>}
          </button>
        );
      })}
    </div>
  );
}
