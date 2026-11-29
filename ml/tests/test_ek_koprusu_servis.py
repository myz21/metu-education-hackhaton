"""Ek Köprüsü: işaret dizisi bölütleme, /ml/ekler/* uç noktaları, alıştırma bankası (internetsiz)."""

import json

import numpy as np
import pytest
from fastapi.testclient import TestClient

from ml import dizi
from ml.ek_bankasi import DOSYA, uret_banka
from ml.servis import app


def _kayit(isaretler: list[int], duraklama: int = 15, seed: int = 0) -> tuple[np.ndarray, list[tuple[int, int]]]:
    """Sahte kayıt: vücut sabit, eller işaret sırasında hareketli, duraklamada hareketsiz."""
    rng = np.random.default_rng(seed)
    kareler, sinirlar, t = [], [], 0
    govde = rng.uniform(0.3, 0.7, (33, 2))
    el = rng.uniform(0.3, 0.7, (42, 2))
    for i, uzunluk in enumerate(isaretler):
        for _ in range(duraklama):
            kareler.append(np.vstack([govde, el]))
        t += duraklama
        for k in range(uzunluk):
            el = el + 0.03 * np.array([np.sin(k / 3 + i), np.cos(k / 4 + i)])
            kareler.append(np.vstack([govde, el]))
        sinirlar.append((t, t + uzunluk))
        t += uzunluk
    for _ in range(duraklama):
        kareler.append(np.vstack([govde, el]))
    return np.asarray(kareler, dtype=np.float32), sinirlar


@pytest.mark.parametrize("uzunluklar", [[30, 40, 25, 35], [45, 30], [20, 20, 20]])
def test_duraklamalardan_bolutler(uzunluklar):
    kps, gercek = _kayit(uzunluklar)
    parcalar = dizi.bolutle(kps, len(uzunluklar))
    assert len(parcalar) == len(uzunluklar)
    for (a, b), (ga, gb) in zip(parcalar, gercek):
        assert b - a >= dizi.MIN_PARCA
        orta = (ga + gb) // 2
        assert a <= orta < b  # her parça kendi işaretinin ortasını kapsıyor


def test_parca_sayisi_uymazsa_birlestirir_ya_da_boler():
    kps, _ = _kayit([30, 30, 30, 30])
    assert len(dizi.bolutle(kps, 2)) == 2
    assert len(dizi.bolutle(kps, 6)) == 6


def test_hareketsiz_kayit_esit_bolunur():
    kps = np.full((120, 75, 2), 0.5, dtype=np.float32)
    assert dizi.bolutle(kps, 4) == [(0, 30), (30, 60), (60, 90), (90, 120)]


def test_banka_guncel_ve_dogrulanmis():
    """data/seed/suffix_exercises.json, ml/ek_bankasi.py ile aynı (cümle değişince betik çalıştırılmalı)."""
    dosya = json.loads(DOSYA.read_text(encoding="utf-8"))
    yeni = uret_banka()
    assert dosya["meaning"] == yeni["meaning"]
    assert dosya["harmony"] == yeni["harmony"]
    assert dosya["production"] == yeni["production"]
    demo = next(p for p in dosya["production"] if p["id"] == "p1")
    assert demo["turkish"] == "Dün doktor hastaya baktı."
    assert [t["sign"] for t in demo["tokens"]] == ["dun", "doktor", "hasta", "bakmak"]
    assert demo["timeIndex"] == 0 and demo["codes"] == ["DAT", "PAST"]
    hasta = demo["tokens"][2]
    assert hasta["expected"] == {"code": "DAT", "suffix": "ya"}
    paleti = {(c["suffix"], c["code"]) for c in demo["palette"]}
    assert {("ya", "DAT"), ("da", "LOC"), ("tı", "PAST")} <= paleti


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_ekler_uc_noktalari(client):
    r = client.post("/ml/ekler/analiz", json={"words": ["kütüphaneye", "gitmedi"]})
    assert r.status_code == 200
    assert r.json()["words"][0]["suffixes"][0] == {"surface": "ye", "tag": "Dat", "code": "DAT", "start": 9, "end": 11}

    r = client.post("/ml/ekler/varyant", json={"kok": "kitap", "suffix_code": "ACC"})
    assert r.json() == {"root": "kitap", "codes": ["ACC"], "surface": "kitabı", "suffix": "ı", "verified": True}
    assert client.post("/ml/ekler/varyant", json={"kok": "kitap", "suffix_code": "XYZ"}).status_code == 422

    r = client.post("/ml/ekler/celdirici", json={"kelime": "kütüphaneye", "suffix_code": "DAT"})
    assert [f["surface"] for f in r.json()["function"]] == ["kütüphanede", "kütüphaneden"]

    r = client.post("/ml/ekler/siniflandir", json={"hedef": "kütüphaneye", "verilen": "kütüphanede"})
    assert r.json()["words"][0]["slots"][0]["error"] == "WRONG_FUNCTION"
    r = client.post("/ml/ekler/siniflandir", json={"hedef": "Ayşe dün kütüphaneye gitti", "verilen": "Ayşe dün kütüphane gitti"})
    assert r.json()["words"][2]["slots"][0]["error"] == "OMISSION"


def test_isaret_dizisi_uc_noktasi(client):
    kps, _ = _kayit([30, 30, 30, 30])
    pozisyonlar = [["dun", "yarin"], ["doktor", "ogretmen", "polis"], ["hasta", "yorgun"], ["bakmak", "gormek"]]
    r = client.post("/ml/recognize_sequence", json={"frames": kps.tolist(), "positions": pozisyonlar})
    assert r.status_code == 200
    segmentler = r.json()["segments"]
    assert len(segmentler) == 4
    for s, adaylar in zip(segmentler, pozisyonlar):
        assert s["prediction"] in adaylar and set(s["scores"]) == set(adaylar)
