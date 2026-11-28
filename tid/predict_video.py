"""Video dosyalarındaki TİD işaretini tahmin eder.

Kullanım:
    python -m tid.predict_video video1.mp4 video2.mp4 ...
    python -m tid.predict_video _local/ornek_videolar      (klasördeki tüm .mp4'ler)
    python -m tid.predict_video video.mp4 --adaylar okul kitap anne evet
    python -m tid.predict_video _local/ornek_videolar --json ml/sonuclar/sonuc.json

Dosya adı "kelime__....mp4" biçimindeyse (ör. okul__signer27_sample162_color.mp4)
doğru cevap olarak kabul edilir ve sonuçta doğru/yanlış gösterilir.
"""

import argparse
import json
import time
from datetime import datetime
from pathlib import Path

from .core import create_holistic, load_labels, load_model, predict, video_keypoints

VIDEO_EXTS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}


def expand_inputs(paths: list[Path]) -> list[Path]:
    """Klasör verilirse içindeki (alt klasörler dahil) videoları ekler."""
    out = []
    for p in paths:
        if p.is_dir():
            out += sorted(f for f in p.rglob("*") if f.suffix.lower() in VIDEO_EXTS)
        else:
            out.append(p)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+", type=Path, help="Video dosyaları veya klasörler")
    ap.add_argument("--adaylar", nargs="+", help="Sadece bu kelimeler arasından seç")
    ap.add_argument("--top", type=int, default=5)
    ap.add_argument("--json", type=Path, help="Sonuçları bu JSON dosyasına kaydet")
    args = ap.parse_args()

    videos = expand_inputs(args.videos)
    if not videos:
        raise SystemExit("Hiç video bulunamadı.")

    model, labels = load_model(), load_labels()
    holistic = create_holistic()
    correct = total = 0
    results = []
    try:
        for v in videos:
            t0 = time.time()
            kps = video_keypoints(v, holistic)
            t1 = time.time()
            top = predict(model, labels, kps, args.adaylar, args.top)
            t2 = time.time()

            truth = v.name.split("__")[0] if "__" in v.name else None
            ok = None
            mark = ""
            if truth:
                total += 1
                ok = top[0][0] == truth
                correct += ok
                mark = "DOĞRU" if ok else f"YANLIŞ (doğrusu: {truth})"
            preds = ", ".join(f"{w} %{p * 100:.0f}" for w, p in top)
            print(f"{v.name}\n  -> {preds}  {mark}\n"
                  f"     {len(kps)} kare | MediaPipe {t1 - t0:.1f} sn | model {t2 - t1:.2f} sn")

            hand_frames = int((kps[:, 33:].any(axis=(1, 2))).sum())
            results.append({
                "video": v.name,
                "dogru_cevap": truth,
                "tahmin": top[0][0],
                "guven": round(top[0][1], 4),
                "dogru_mu": ok,
                "dogru_cevabin_sirasi": next((i + 1 for i, (w, _) in enumerate(top) if w == truth), None)
                if truth else None,
                "ilk_tahminler": [{"kelime": w, "olasilik": round(p, 4)} for w, p in top],
                "kare_sayisi": int(len(kps)),
                "elin_goruldugu_kare": hand_frames,
                "sure_mediapipe_sn": round(t1 - t0, 2),
                "sure_model_sn": round(t2 - t1, 3),
            })
    finally:
        holistic.close()
    if total:
        print(f"\nDoğruluk: {correct}/{total}")

    if args.json:
        report = {
            "tarih": datetime.now().isoformat(timespec="seconds"),
            "mod": f"{len(args.adaylar)} aday arasından" if args.adaylar else f"{len(labels)} kelime arasından",
            "adaylar": args.adaylar,
            "video_sayisi": len(results),
            "ozet": {
                "degerlendirilen": total,
                "dogru": correct,
                "dogruluk": round(correct / total, 4) if total else None,
                "yanlislar": [r["video"] for r in results if r["dogru_mu"] is False],
            },
            "sonuclar": results,
        }
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"JSON kaydedildi: {args.json.resolve()}")


if __name__ == "__main__":
    main()
