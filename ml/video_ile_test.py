"""Çalışan servise videolardan çıkarılmış noktaları gönderip uçtan uca test eder.

Tarayıcının yapacağı işi taklit eder: video -> MediaPipe -> 75 nokta -> POST /ml/recognize.

Kullanım (önce servisi başlatın: python -m uvicorn ml.servis:app --port 8000):
    python -m ml.video_ile_test _local/ornek_videolar
    python -m ml.video_ile_test _local/ornek_videolar --adaylar okul kitap kalem ev
    python -m ml.video_ile_test _local/ornek_videolar/okul__x.mp4 --istek-kaydet ml/ornek_istek.json

--istek-kaydet: ilk videonun isteğini JSON olarak kaydeder. Frontend tarafı bunu
mock / örnek istek olarak kullanabilir.
"""

import argparse
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

from tid.core import create_holistic, video_keypoints
from tid.predict_video import expand_inputs


def post(url: str, body: dict) -> tuple[int, dict]:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+", type=Path)
    # localhost yerine 127.0.0.1: Windows'ta localhost önce IPv6 dener, istek başına ~2 sn kaybettirir.
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    ap.add_argument("--adaylar", nargs="+")
    ap.add_argument("--istek-kaydet", type=Path)
    args = ap.parse_args()

    videos = expand_inputs(args.videos)
    holistic = create_holistic()
    dogru = toplam = 0
    try:
        for i, v in enumerate(videos):
            kps = video_keypoints(v, holistic)
            body = {"frames": kps.round(5).tolist()}
            if args.adaylar:
                body["candidates"] = args.adaylar
            if i == 0 and args.istek_kaydet:
                args.istek_kaydet.write_text(json.dumps(body), encoding="utf-8")
                print(f"Örnek istek kaydedildi: {args.istek_kaydet.resolve()}")

            t0 = time.time()
            status, cevap = post(args.url.rstrip("/") + "/ml/recognize", body)
            ms = (time.time() - t0) * 1000
            truth = v.name.split("__")[0] if "__" in v.name else None
            if status != 200:
                print(f"{v.name}: HTTP {status} {cevap}")
                continue
            mark = ""
            if truth:
                toplam += 1
                ok = cevap["prediction"] == truth
                dogru += ok
                mark = "DOĞRU" if ok else f"YANLIŞ (doğrusu: {truth})"
            print(f"{v.name}: {cevap['prediction']} %{cevap['confidence'] * 100:.0f}  {mark}  "
                  f"({len(kps)} kare, {len(json.dumps(body)) // 1024} KB, {ms:.0f} ms)")
    finally:
        holistic.close()
    if toplam:
        print(f"\nDoğruluk: {dogru}/{toplam}")


if __name__ == "__main__":
    main()
