import { studentPaper } from "../paper";

/** Öğrencinin baş harfi, kendi renginde daire. Fotoğraf kullanılmaz. */
export function Avatar({ studentId, name, size = 40 }: { studentId: string; name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-grid",
        placeItems: "center",
        flex: "none",
        width: size,
        height: size,
        borderRadius: "9999px",
        background: studentPaper(studentId),
        color: "#fff",
        fontFamily: "var(--font-read)",
        fontWeight: 700,
        fontSize: size * 0.45,
      }}
    >
      {name[0]}
    </span>
  );
}
