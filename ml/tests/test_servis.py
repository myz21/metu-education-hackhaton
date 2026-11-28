"""Servis testleri: python -m pytest ml/tests -q

Video gerektiren test, _local/ornek_videolar/ klasörü yoksa atlanır (videolar repoda değil).
"""

from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from ml.servis import MAX_KARE, MIN_KARE, app

ROOT = Path(__file__).resolve().parents[2]
VIDEO_DIR = ROOT / "_local" / "ornek_videolar"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # lifespan: model bir kez yüklenir
        yield c


def sahte_kareler(t=40, seed=0):
    """Vücut noktaları dolu, eller boş, rastgele ama geçerli bir klip."""
    rng = np.random.default_rng(seed)
    k = np.zeros((t, 75, 2), dtype=np.float32)
    k[:, :33] = rng.uniform(0.2, 0.8, (t, 33, 2))
    return k.tolist()


def test_health(client):
    r = client.get("/ml/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ready"
    assert r.json()["word_count"] == 226


def test_words(client):
    r = client.get("/ml/words")
    assert r.status_code == 200
    kelimeler = r.json()
    assert len(kelimeler) == 226 and "okul" in kelimeler


def test_recognize_tum_kelimeler(client):
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "top": 3})
    assert r.status_code == 200
    body = r.json()
    assert len(body["scores"]) == 3
    assert body["prediction"] == next(iter(body["scores"]))
    assert 0 <= body["confidence"] <= 1


def test_recognize_adaylar_olasiliklar_toplami_bir(client):
    adaylar = ["okul", "kitap", "kalem", "ev"]
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "candidates": adaylar})
    assert r.status_code == 200
    body = r.json()
    assert set(body["scores"]) == set(adaylar)
    assert body["prediction"] in adaylar
    assert abs(sum(body["scores"].values()) - 1) < 1e-3


def test_backend_http_ml_service_formati(client):
    """Backend'deki HttpMlService snake_case gönderir/okur: frames, candidates -> prediction, confidence, scores."""
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "candidates": ["okul", "ev"]})
    assert {"prediction", "confidence", "scores"} <= set(r.json())


@pytest.mark.parametrize("istek, parca", [
    ({"frames": [[[0.5, 0.5]] * 75] * 3}, "Kare sayısı"),
    ({"frames": [[[0.5, 0.5]] * 75] * (MAX_KARE + 1)}, "Kare sayısı"),
    ({"frames": [[[0.5, 0.5]] * 70] * 40}, "boyutu"),
    ({"frames": [[[0.5, 0.5, 0.1]] * 75] * 40}, "boyutu"),
    ({"frames": [[[0.5, 0.5]] * 75] * 20 + [[[0.5, 0.5]] * 74]}, "75 noktadan"),
    ({"frames": np.zeros((40, 75, 2)).tolist()}, "vücut bulunamadı"),
])
def test_gecersiz_kareler_422(client, istek, parca):
    r = client.post("/ml/recognize", json=istek)
    assert r.status_code == 422
    assert parca in r.json()["detail"]


def test_bilinmeyen_aday_422(client):
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "candidates": ["okul", "kütüphane"]})
    assert r.status_code == 422
    assert "kütüphane" in r.json()["detail"]


def test_fiil_kokleri_mastarla_eslesir_bilinmeyenler_atlanir(client):
    """Backend (PracticeService) öğrencinin köklerini gönderebiliyor: 'bak' -> bakmak, 'git' AUTSL'de yok."""
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "candidates": ["kitap", "git", "bak", "kalem"]})
    assert r.status_code == 200
    body = r.json()
    assert set(body["scores"]) == {"kitap", "bak", "kalem"}   # cevap backend'in gönderdiği adla
    assert body["prediction"] in {"kitap", "bak", "kalem"}


def test_turkce_karakterli_aday_eslesir(client):
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "candidates": ["öğretmen", "arkadaş"]})
    assert r.status_code == 200 and set(r.json()["scores"]) == {"öğretmen", "arkadaş"}


def test_tek_aday_422(client):
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(), "candidates": ["okul", "okul"]})
    assert r.status_code == 422


def test_min_kare_sinirda_kabul(client):
    r = client.post("/ml/recognize", json={"frames": sahte_kareler(t=MIN_KARE)})
    assert r.status_code == 200


VIDEOLAR = sorted(VIDEO_DIR.rglob("*__*.mp4")) if VIDEO_DIR.exists() else []


def _video_kareleri(kelime):
    from tid.core import video_keypoints
    return video_keypoints(next(v for v in VIDEOLAR if v.name.startswith(f"{kelime}__"))).tolist()


@pytest.mark.skipif(not VIDEOLAR, reason="_local/ornek_videolar/ yok")
def test_acik_kume_siklarda_olmayan_isaret_dusuk_guven(client):
    """'kitap' işareti, şıkları arkadaş/aile/öğretmen/doktor olan soruya: eskiden 'aile' %100 dönüyordu."""
    r = client.post("/ml/recognize", json={"frames": _video_kareleri("kitap"),
                                           "candidates": ["arkadas", "aile", "ogretmen", "doktor"]})
    body = r.json()
    assert r.status_code == 200
    assert body["confidence"] < 0.5 and body["in_global_top"] is False and body["global_prediction"] == "kitap"


@pytest.mark.skipif(not VIDEOLAR, reason="_local/ornek_videolar/ yok")
def test_acik_kume_kararsiz_ama_dogru_korunur(client):
    """'kalem' videosu 226 kelimede 2. sırada (%32); şıklarda kalem varsa yine yüksek güvenle kalem."""
    r = client.post("/ml/recognize", json={"frames": _video_kareleri("kalem"),
                                           "candidates": ["kalem", "kitap", "ev", "okul"]})
    body = r.json()
    assert body["prediction"] == "kalem" and body["confidence"] > 0.5 and body["in_global_top"] is True


@pytest.mark.skipif(not VIDEOLAR, reason="_local/ornek_videolar/ yok")
def test_gercek_video_servisten_dogru(client):
    """Tarayıcıdaki akışın aynısı: video -> 75 nokta -> /ml/recognize. 'okul' videosu doğru bilinmeli."""
    from tid.core import video_keypoints

    video = next((v for v in VIDEOLAR if v.name.startswith("okul__")), VIDEOLAR[0])
    truth = video.name.split("__")[0]
    kps = video_keypoints(video)
    r = client.post("/ml/recognize", json={"frames": kps.tolist(),
                                           "candidates": list(dict.fromkeys([truth, "kitap", "anne", "evet"]))})
    assert r.status_code == 200
    assert r.json()["prediction"] == truth
