"""Servis testleri: python -m pytest ml/tests -q

Video gerektiren test, ornek_videolar/ klasörü yoksa atlanır (videolar repoda değil).
"""

from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from ml.servis import MAX_KARE, MIN_KARE, app

ROOT = Path(__file__).resolve().parents[2]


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


def test_saglik(client):
    r = client.get("/saglik")
    assert r.status_code == 200
    assert r.json()["durum"] == "hazir"
    assert r.json()["kelime_sayisi"] == 226


def test_kelimeler(client):
    r = client.get("/kelimeler")
    assert r.status_code == 200
    kelimeler = r.json()
    assert len(kelimeler) == 226 and "okul" in kelimeler


def test_tani_tum_kelimeler(client):
    r = client.post("/tani", json={"kareler": sahte_kareler(), "top": 3})
    assert r.status_code == 200
    body = r.json()
    assert len(body["skorlar"]) == 3
    assert body["tahmin"] == next(iter(body["skorlar"]))
    assert 0 <= body["guven"] <= 1


def test_tani_adaylar_olasiliklar_toplami_bir(client):
    adaylar = ["okul", "kitap", "kalem", "ev"]
    r = client.post("/tani", json={"kareler": sahte_kareler(), "adaylar": adaylar})
    assert r.status_code == 200
    body = r.json()
    assert set(body["skorlar"]) == set(adaylar)
    assert body["tahmin"] in adaylar
    assert abs(sum(body["skorlar"].values()) - 1) < 1e-3


@pytest.mark.parametrize("istek, parca", [
    ({"kareler": [[[0.5, 0.5]] * 75] * 3}, "Kare sayısı"),
    ({"kareler": [[[0.5, 0.5]] * 75] * (MAX_KARE + 1)}, "Kare sayısı"),
    ({"kareler": [[[0.5, 0.5]] * 70] * 40}, "boyutu"),
    ({"kareler": [[[0.5, 0.5, 0.1]] * 75] * 40}, "boyutu"),
    ({"kareler": [[[0.5, 0.5]] * 75] * 20 + [[[0.5, 0.5]] * 74]}, "75 noktadan"),
    ({"kareler": np.zeros((40, 75, 2)).tolist()}, "vücut bulunamadı"),
])
def test_gecersiz_kareler_422(client, istek, parca):
    r = client.post("/tani", json=istek)
    assert r.status_code == 422
    assert parca in r.json()["detail"]


def test_bilinmeyen_aday_422(client):
    r = client.post("/tani", json={"kareler": sahte_kareler(), "adaylar": ["okul", "kütüphane"]})
    assert r.status_code == 422
    assert "kütüphane" in r.json()["detail"]


def test_tek_aday_422(client):
    r = client.post("/tani", json={"kareler": sahte_kareler(), "adaylar": ["okul", "okul"]})
    assert r.status_code == 422


def test_min_kare_sinirda_kabul(client):
    r = client.post("/tani", json={"kareler": sahte_kareler(t=MIN_KARE)})
    assert r.status_code == 200


VIDEOLAR = sorted((ROOT / "ornek_videolar").rglob("*__*.mp4")) if (ROOT / "ornek_videolar").exists() else []


@pytest.mark.skipif(not VIDEOLAR, reason="ornek_videolar/ yok")
def test_gercek_video_servisten_dogru(client):
    """Tarayıcıdaki akışın aynısı: video -> 75 nokta -> /tani. 'okul' videosu doğru bilinmeli."""
    from tid.core import video_keypoints

    video = next((v for v in VIDEOLAR if v.name.startswith("okul__")), VIDEOLAR[0])
    truth = video.name.split("__")[0]
    kps = video_keypoints(video)
    r = client.post("/tani", json={"kareler": kps.tolist(),
                                   "adaylar": list(dict.fromkeys([truth, "kitap", "anne", "evet"]))})
    assert r.status_code == 200
    assert r.json()["tahmin"] == truth
