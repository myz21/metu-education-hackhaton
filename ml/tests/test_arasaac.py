"""ARASAAC pictogram eşlemesi (internetsiz): python -m pytest ml/tests -q"""

import pytest

from ml import arasaac
from ml.arasaac import _ingilizce_adaylar, adres, eslestir, picto_url
from ml.kok import _picto, ascii_kok


def _p(pid, *kelimeler, **bayrak):
    return {"_id": pid, "keywords": [{"keyword": k} for k in kelimeler], **bayrak}


TR = [_p(4654, "ateş", "alev"), _p(2432, "gitmek"), _p(2458, "anne"), _p(900, "ve"), _p(10, "anne", **{"sex": True})]
EN = [_p(32530, "fever", "febrility"), _p(5470, "fever"), _p(4654, "fire", "flame"), _p(11708, "come", "arrive"),
      _p(8359, "powdered medicine", "medicine"), _p(8163, "medicines", "medicine")]
TID = {"ateş": {"ingilizce": "Fever"}, "gel": {"ingilizce": "To come"}, "ilaç": {"ingilizce": "Medicine"},
       "dikkat": {"ingilizce": "Attention"}}


@pytest.mark.parametrize("ingilizce, beklenen", [
    ("To talk, To speak", ["talk", "speak"]),
    ("Hundred (number)", ["hundred"]),
    ("Fever", ["fever"]),
    ("", []),
])
def test_ingilizce_adaylar(ingilizce, beklenen):
    assert _ingilizce_adaylar(ingilizce) == beklenen


def test_eslestir():
    e = eslestir(TR, EN, TID, ["anne", "gel"])
    assert e["ateş"] == 5470        # TİD anlamı (Fever) Türkçe "ateş" (alev) eşleşmesinden önce; iki "fever"dan eskisi
    assert e["gel"] == 11708        # Türkçede yok, TİD'in İngilizcesinden
    assert e["ilaç"] == 8163        # birden fazla aday: en eski numara
    assert e["git"] == 2432 and e["gitmek"] == 2432   # fiil kökü
    assert e["anne"] == 2458        # cinsel içerik işaretli pictogram atlanır
    assert "ve" not in e            # durak kelime
    assert "dikkat" not in e        # bulunamayan (soyut) kelimenin resmi yok


@pytest.fixture
def sahte_eslesme(monkeypatch):
    monkeypatch.setattr(arasaac, "_eslesme", lambda: ({"ilaç": 8163, "hemşire": 2375}, {"ilac": 8163, "hemsire": 2375}))


def test_picto_url(sahte_eslesme):
    assert picto_url("İlaç") == adres(8163) == "https://static.arasaac.org/pictograms/8163/8163_300.png"
    assert picto_url("ilac") == adres(8163)          # AUTSL adı
    assert picto_url("dikkat") is None
    assert picto_url("ve") is None


def test_yerel_dosya_once_gelir(sahte_eslesme):
    assert _picto("kitap") == "/pictograms/kitap.png"  # frontend/public/pictograms/kitap.png (Köprü sembolü)
    assert _picto("hemşire") == "/pictograms/hemsire.png"
    assert _picto("ilaç") == adres(8163)  # yerel PNG yok: ARASAAC


def test_gercek_eslesme_yuklenir():
    arasaac._eslesme.cache_clear()
    for kok in ["hemşire", "hastane", "ilaç", "baba", "gel", "çocuk"]:
        assert picto_url(kok), kok


ROOT = __import__("pathlib").Path(__file__).resolve().parents[2]


@pytest.mark.parametrize("dosya, desen", [
    ("backend/src/Kopru.Infrastructure/Demo/DemoContent.cs", r'\["([^"]+)"\] = (\d+)'),
    ("frontend/src/api/mock.ts", r'"([^"]+)": (\d+)'),
])
def test_demo_pictogram_tablolari_eslemeyle_ayni(dosya, desen):
    """Seed ve mock'taki elle yazılmış ARASAAC numaraları ml/data/arasaac.json ile aynı olmalı."""
    import re
    yol = ROOT / dosya
    if not yol.exists():
        pytest.skip(f"{dosya} yok")
    arasaac._eslesme.cache_clear()
    eslesmeler = re.findall(desen, yol.read_text(encoding="utf-8"))
    if not eslesmeler:
        pytest.skip(f"{dosya} içinde ARASAAC tablosu yok")
    for kok, pid in eslesmeler:
        # Yerel Köprü sembolü olan kelimede (frontend/public/pictograms/<ad>.png) yerel dosya önce gelir
        assert _picto(kok) in (adres(int(pid)), f"/pictograms/{ascii_kok(kok)}.png"), kok
