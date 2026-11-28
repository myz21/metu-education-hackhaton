"""Kamerayla canlı TİD kelime tanıma denemesi.

Kullanım:
    python -m tid.kamera_demo
    python -m tid.kamera_demo --adaylar okul kitap kalem ogretmen
    python -m tid.kamera_demo --sure 4 --kamera 1

Tuşlar:
    BOŞLUK  3'ten geri sayar, sonra --sure saniye kayıt yapar ve tahmin eder
    Q / ESC çıkış

İpuçları (AUTSL videolarına benzer koşullar daha iyi sonuç verir):
    - Belden yukarın ve iki elin kadrajda olsun, kameraya karşıdan bak.
    - Kayda elleriniz aşağıda başla, işareti yap, elleri indir.
"""

import argparse
import time

import cv2
import mediapipe as mp
import numpy as np

from .core import create_holistic, frame_keypoints, load_labels, load_model, predict

POSE_EDGES = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24)]
HAND_EDGES = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (5, 9), (9, 10),
              (10, 11), (11, 12), (9, 13), (13, 14), (14, 15), (15, 16), (13, 17), (17, 18),
              (18, 19), (19, 20), (0, 17)]


def draw_skeleton(img, kps75, color_pose=(200, 200, 200), color_hand=(0, 220, 255)):
    h, w = img.shape[:2]
    pts = (kps75 * [w, h]).astype(int)
    parts = [(pts[:33], POSE_EDGES, color_pose), (pts[33:54], HAND_EDGES, color_hand),
             (pts[54:75], HAND_EDGES, color_hand)]
    for p, edges, c in parts:
        if not p.any():
            continue
        for a, b in edges:
            cv2.line(img, tuple(p[a]), tuple(p[b]), c, 2)
        for q in p:
            cv2.circle(img, tuple(q), 3, c, -1)


def put(img, text, y, scale=0.8, color=(255, 255, 255)):
    cv2.putText(img, text, (16, y), cv2.FONT_HERSHEY_SIMPLEX, scale, (0, 0, 0), 4, cv2.LINE_AA)
    cv2.putText(img, text, (16, y), cv2.FONT_HERSHEY_SIMPLEX, scale, color, 2, cv2.LINE_AA)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--adaylar", nargs="+", help="Sadece bu kelimeler arasından seç")
    ap.add_argument("--sure", type=float, default=3.0, help="Kayıt süresi (sn)")
    ap.add_argument("--kamera", type=int, default=0)
    args = ap.parse_args()

    labels = load_labels()
    if args.adaylar:
        bad = [a for a in args.adaylar if a not in labels]
        if bad:
            raise SystemExit(f"AUTSL listesinde yok: {bad}\nListe: tid/data/SignList_ClassId_TR_EN.csv")
    model = load_model()
    holistic = create_holistic()

    cap = cv2.VideoCapture(args.kamera)
    if not cap.isOpened():
        raise SystemExit(f"Kamera açılamadı (index {args.kamera}). --kamera 1 deneyebilirsin.")

    state, t_state, clip, result = "bekle", 0.0, [], None
    t_start = time.monotonic()
    last_ts = -1
    win = "TID kelime tanima"
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            # MediaPipe'a aynalanmamış kare veriyoruz (sol/sağ el doğru kalsın).
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            ts = max(int((time.monotonic() - t_start) * 1000), last_ts + 1)
            last_ts = ts
            res = holistic.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ts)
            kps = frame_keypoints(res)

            view = bgr.copy()
            draw_skeleton(view, kps)
            view = cv2.flip(view, 1)  # ekranda ayna görüntüsü
            now = time.monotonic()

            if state == "geri_say":
                left = 3 - int(now - t_state)
                if left <= 0:
                    state, t_state, clip = "kayit", now, []
                else:
                    put(view, str(left), 120, 3.0, (0, 220, 255))
            if state == "kayit":
                clip.append(kps)
                put(view, f"KAYIT  {args.sure - (now - t_state):.1f} sn", 40, 1.0, (0, 0, 255))
                if now - t_state >= args.sure:
                    arr = np.stack(clip)
                    hands = int((arr[:, 33:].any(axis=(1, 2))).sum())
                    result = (predict(model, labels, arr, args.adaylar, 5), len(arr), hands)
                    state = "bekle"
            if state == "bekle":
                put(view, "BOSLUK: kaydet   Q: cikis", 40)
                if args.adaylar:
                    put(view, "Adaylar: " + ", ".join(args.adaylar), 75, 0.6)
                if result:
                    preds, n, hands = result
                    put(view, f"Tahmin: {preds[0][0]}  %{preds[0][1] * 100:.0f}", 130, 1.2, (0, 255, 0))
                    for i, (w, p) in enumerate(preds[1:], 1):
                        put(view, f"{w}  %{p * 100:.0f}", 130 + 38 * i, 0.7)
                    put(view, f"{n} kare, elin goruldugu kare: {hands}", view.shape[0] - 20, 0.6)

            cv2.imshow(win, view)
            key = cv2.waitKey(1) & 0xFF
            if key in (ord("q"), 27):
                break
            if key == ord(" ") and state == "bekle":
                state, t_state = "geri_say", now
    finally:
        cap.release()
        holistic.close()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
