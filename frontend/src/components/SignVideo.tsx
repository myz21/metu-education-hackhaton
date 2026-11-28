import { useState } from "react";

interface Props {
  url: string | null | undefined;
  className?: string;
}

/** Silent, looping TİD sign video. Shows a visual "video yok" box when unavailable. */
export function SignVideo({ url, className = "" }: Props) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <div className={`flex aspect-video w-full flex-col items-center justify-center rounded-xl bg-slate-100 text-slate-500 ${className}`}>
        <span className="text-4xl" aria-hidden>🎬</span>
        <span className="mt-1 font-semibold">İşaret videosu yok</span>
      </div>
    );
  }
  return (
    <video
      key={url}
      src={url}
      className={`aspect-video w-full rounded-xl bg-black object-contain ${className}`}
      autoPlay
      loop
      muted
      playsInline
      onError={() => setFailed(true)}
    />
  );
}
