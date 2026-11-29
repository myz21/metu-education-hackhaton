"""Demo metinleri (elle yazılmış uyarlamalar) ve öğrenci kelime listeleri: python -m pytest ml/tests -q"""

import json

import pytest
from fastapi.testclient import TestClient

from ml import llm, uyarlama
from ml.demo_metinleri import DOSYA, METINLER, OGRENCILER, uret
from ml.kok import analiz_et, isaret_adi
from ml.servis import app


@pytest.fixture(scope="module")
def veri():
    return json.loads(DOSYA.read_text(encoding="utf-8"))


def test_dosya_guncel(veri):
    """data/seed/demo_texts.json, ml/demo_metinleri.py ile aynı (metin değişince betik çalıştırılmalı)."""
    assert uret() == veri


def test_metinler_uzun_ve_uc_seviyeli(veri):
    assert len(veri["texts"]) >= 3
    assert sum(t["published"] for t in veri["texts"]) == 1
    for t in veri["texts"]:
        assert len(t["original"].split()) >= 80
        assert set(t["adaptations"]) == {"ali", "mert", "ece"}
        for u in t["adaptations"].values():
            assert u["new_word_ratio"] <= t["new_word_limit"] and len(u["questions"]) == 2
            assert all(isaret_adi(k) for k in u["new_roots"])  # öğretilen her kelime pratik edilebilir


def test_ogrenci_kelimeleri_hepsi_taninabilir(veri):
    for ogr, s in veri["students"].items():
        assert len(s["words"]) >= 40, ogr
        assert all(w["sign"] for w in s["words"]), ogr
        assert sum(w["pictogram_url"] is not None for w in s["words"]) >= len(s["words"]) - 2


def test_kelime_sozlesmesinde_isaret_adi():
    k = {x.surface: x for x in analiz_et("Ahmet öğretmenine baktı ve hemşire geldi.", frozenset())}
    assert k["öğretmenine"].sign == "ogretmen" and k["baktı"].sign == "bakmak"
    assert k["hemşire"].sign is None and k["Ahmet"].sign is None and k["ve"].sign is None
    assert k["baktı"].sozlesme()["sign"] == "bakmak"


def _patla(*_, **__):
    raise AssertionError("hazır metinde LLM çağrılmamalı")


@pytest.mark.parametrize("bilinen_sayisi, beklenen", [(150, "ali"), (260, "mert"), (420, "ece")])
def test_hazir_uyarlama_llm_cagirmaz(monkeypatch, bilinen_sayisi, beklenen):
    monkeypatch.setattr(llm, "json_uret", _patla)
    m = METINLER[1]
    o = OGRENCILER[beklenen]
    s = uyarlama.uyarla("  " + m["original"].replace(" ", "  ") + " ", o["learned"], 0.1, bilinen_sayisi)
    assert s.deneme_sayisi == 0 and s.gecti
    assert " ".join(k.surface for k in s.kelimeler) == " ".join(m["adapted"][beklenen].split())
    assert len(s.sorular) == 2


def test_adapt_endpoint_hazir_metin(monkeypatch):
    monkeypatch.setattr(llm, "json_uret", _patla)
    m = METINLER[0]
    with TestClient(app) as c:
        r = c.post("/ml/adapt", json={"text": m["original"], "known_roots": OGRENCILER["ali"]["learned"],
                                      "known_word_count": 150, "new_word_limit": 0.1})
    assert r.status_code == 200
    body = r.json()
    assert body["attempts"] == 0 and body["new_word_ratio"] <= 0.1
    yeni = {w["root"] for w in body["words"] if w["is_new"]}
    assert yeni == {"kaza", "futbol"}
    assert next(w for w in body["words"] if w["root"] == "futbol")["sign"] == "futbol"
