"""A'nın .NET backend'i üzerinden uçtan uca test: backend -> ML servisi -> model.

Öğrencinin işaretle cevabını taklit eder:
    video -> 75 nokta -> POST /api/assignments/{id}/answers/sign

Ön koşul (üç ayrı terminal, repo kökünden):
    1) python -m uvicorn ml.servis:app --port 8000
    2) backend'i gerçek ML ile başlat:
         cd backend
         $env:ASPNETCORE_ENVIRONMENT="Development"; $env:Ml__UseMock="false"
         $env:Ml__BaseUrl="http://127.0.0.1:8000/ml/"; $env:ASPNETCORE_URLS="http://localhost:5000"
         dotnet run --project src\\Kopru.Api --no-launch-profile
    3) python -m ml.backend_ile_test

Senaryolar backend'in demo verisine göre (DemoSeed): q1 "Ayşe ne aldı?" -> kitap,
q2 "Ayşe kiminle gitti?" -> aile. Backend bellekte çalıştığı için cevaplar yeniden
başlatınca sıfırlanır.
"""

import argparse
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

from tid.core import create_holistic, video_keypoints

ROOT = Path(__file__).resolve().parent.parent
VIDEO_DIR = ROOT / "_local" / "ornek_videolar"

# (açıklama, ödev, soru, gönderilen işaret, beklenen "correct")
SENARYOLAR = [
    ("Ali  'Ayşe ne aldı?'       + KİTAP işareti", "assignment-ali", "q1", "kitap", True),
    ("Ece  'Ayşe ne aldı?'       + KALEM işareti", "assignment-ece", "q1", "kalem", False),
    ("Ali  'Ayşe kiminle gitti?' + ÖĞRETMEN işareti", "assignment-ali", "q2", "ogretmen", False),
    ("Mert 'Ayşe kiminle gitti?' + ARKADAŞ işareti", "assignment-mert", "q2", "arkadas", False),
]


def post(url, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json"})
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"null"), (time.time() - t0) * 1000
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw), (time.time() - t0) * 1000
        except ValueError:
            return e.code, raw[:200].decode(errors="replace"), (time.time() - t0) * 1000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:5000/api")
    args = ap.parse_args()

    holistic = create_holistic()
    gecen = 0
    try:
        for baslik, odev, soru, isaret, beklenen in SENARYOLAR:
            video = next(VIDEO_DIR.glob(f"{isaret}__*.mp4"), None)
            if video is None:
                print(f"{baslik}\n   -> ATLANDI: {VIDEO_DIR} içinde {isaret}__*.mp4 yok")
                continue
            frames = video_keypoints(video, holistic).round(5).tolist()
            status, body, ms = post(f"{args.api}/assignments/{odev}/answers/sign",
                                    {"questionId": soru, "frames": frames})
            if status == 409:
                print(f"{baslik}\n   -> Soru zaten cevaplanmış. Backend'i yeniden başlatın (veri bellekte, sıfırlanır).")
                continue
            ok = status == 200 and body.get("selected") == isaret and body.get("correct") == beklenen
            gecen += ok
            print(f"{baslik}\n   -> HTTP {status} {body}  ({ms:.0f} ms)  {'GEÇTİ' if ok else 'KALDI'}")
    finally:
        holistic.close()

    status, body, _ = post(f"{args.api}/assignments/assignment-ali/answers/sign",
                           {"questionId": "q1", "frames": []})
    print(f"Boş kayıt (frames=[])\n   -> HTTP {status}  (beklenen 422; 500 ise backend ML hatasını yakalamıyor)")
    print(f"\n{gecen}/{len(SENARYOLAR)} senaryo geçti")


if __name__ == "__main__":
    main()
