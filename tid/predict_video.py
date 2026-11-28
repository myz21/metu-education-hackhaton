"""Video dosyalarındaki TİD işaretini tahmin eder.

Kullanım:
    python -m tid.predict_video video1.mp4 video2.mp4 ...
    python -m tid.predict_video video.mp4 --adaylar okul kitap anne evet

Dosya adı "kelime__....mp4" biçimindeyse (ör. okul__signer27_sample162_color.mp4)
doğru cevap olarak kabul edilir ve sonuçta doğru/yanlış gösterilir.
"""

import argparse
import time
from pathlib import Path

from .core import create_holistic, load_labels, load_model, predict, video_keypoints


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+", type=Path)
    ap.add_argument("--adaylar", nargs="+", help="Sadece bu kelimeler arasından seç")
    ap.add_argument("--top", type=int, default=5)
    args = ap.parse_args()

    model, labels = load_model(), load_labels()
    holistic = create_holistic()
    correct = total = 0
    try:
        for v in args.videos:
            t0 = time.time()
            kps = video_keypoints(v, holistic)
            t1 = time.time()
            top = predict(model, labels, kps, args.adaylar, args.top)
            t2 = time.time()

            truth = v.name.split("__")[0] if "__" in v.name else None
            mark = ""
            if truth:
                total += 1
                ok = top[0][0] == truth
                correct += ok
                mark = "DOĞRU" if ok else f"YANLIŞ (doğrusu: {truth})"
            preds = ", ".join(f"{w} %{p * 100:.0f}" for w, p in top)
            print(f"{v.name}\n  -> {preds}  {mark}\n"
                  f"     {len(kps)} kare | MediaPipe {t1 - t0:.1f} sn | model {t2 - t1:.2f} sn")
    finally:
        holistic.close()
    if total:
        print(f"\nDoğruluk: {correct}/{total}")


if __name__ == "__main__":
    main()
