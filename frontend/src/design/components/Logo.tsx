import { Hand } from "lucide-react";

/** Köprü işareti: kobalt kare içinde el. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: "var(--blue)",
        color: "#fff",
        flex: "none",
      }}
    >
      <Hand size={size * 0.58} strokeWidth={2.2} />
    </span>
  );
}
