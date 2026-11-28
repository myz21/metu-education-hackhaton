import type { ReactNode } from "react";

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-slate-600">
      <div className="h-6 w-6 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      {label && <span className="font-medium">{label}</span>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-800">
      <span className="text-2xl" aria-hidden>⚠️</span>
      <div className="flex-1">
        <p className="font-semibold">{message}</p>
        {onRetry && (
          <button className="mt-2 rounded-lg bg-red-600 px-3 py-1 font-semibold text-white" onClick={onRetry}>
            Tekrar dene
          </button>
        )}
      </div>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 ${className}`}>{children}</div>;
}

type BtnVariant = "primary" | "secondary" | "success" | "danger" | "ghost";

const variants: Record<BtnVariant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "bg-slate-200 text-slate-900 hover:bg-slate-300",
  success: "bg-green-600 text-white hover:bg-green-700",
  danger: "bg-red-600 text-white hover:bg-red-700",
  ghost: "bg-transparent text-brand-700 hover:bg-brand-50",
};

export function Button({
  children, onClick, variant = "primary", disabled, className = "", type = "button", big = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
  big?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
        big ? "px-6 py-4 text-xl" : "px-4 py-2"
      } ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    New: "bg-red-100 text-red-800",
    Learning: "bg-yellow-100 text-yellow-800",
    Learned: "bg-green-100 text-green-800",
  };
  const label: Record<string, string> = { New: "Yeni", Learning: "Öğreniyor", Learned: "Öğrendi" };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${map[status] ?? ""}`}>{label[status] ?? status}</span>;
}

export function ProgressBar({ value, color = "bg-brand-500" }: { value: number; color?: string }) {
  return (
    <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200">
      <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/** Big visual result feedback: green ✓ / red ✗ with a short animation. */
export function Feedback({ correct, text }: { correct: boolean; text?: string }) {
  return (
    <div
      className={`flex animate-pop items-center justify-center gap-3 rounded-2xl p-4 text-3xl font-extrabold ${
        correct ? "bg-green-100 text-green-700" : "animate-shake bg-red-100 text-red-700"
      }`}
    >
      <span className="text-5xl">{correct ? "✓" : "✗"}</span>
      <span>{text ?? (correct ? "Doğru!" : "Tekrar dene")}</span>
    </div>
  );
}
