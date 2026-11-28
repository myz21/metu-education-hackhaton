// Köprü işareti: üst üste yapıştırılmış iki elişi kâğıdı şeridi.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <polygon points="2,9 28,6 29,15 3,17" fill="var(--yellow)" />
      <polygon points="5,16 30,18 29,27 4,25" fill="#fff" />
    </svg>
  );
}
