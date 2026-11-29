"""TİD Sözlüğü video adresleri (internetsiz): python -m pytest ml/tests -q"""

import pytest

from ml import tid_sozluk
from ml.kok import analiz_et, bilinen_kume
from ml.tid_sozluk import _anahtarlar, _sayfa_kayitlari, kayit, video_url

# Sözlüğün alfabetik liste sayfasındaki bir kaydın (sadeleştirilmiş) HTML'i
KAYIT_HTML = """
<div class="rezult_item row" style="border-bottom:1px solid #ddd;">
<div class="col-xs-4"><video class="vid vid_81x54"><source src="/vidz_proc/0019/degiske/19-01_cr_0.1.mp4#t=0.001" /></video>
<video class="vid vid_81x54"><source src="/vidz_proc/0019/degiske/19-03_cr_0.1.mp4#t=0.001" /></video></div>
<a href="/tr/Konu%C5%9Fmak?d=0019" style="color:#000;">
<div class="col-md-8 result_item_to_detail" id="s_0019">
<h3 style="position:relative;">Konuşmak</h3>
<span class="rezult_item_en_span">To talk, To speak</span>
</div>
</a>
</div>
"""


def test_liste_sayfasi_ayristirilir_ilk_varyant_buyuk_boyut():
    [k] = _sayfa_kayitlari(KAYIT_HTML)
    assert k["baslik"] == "Konuşmak" and k["id"] == "0019"
    assert k["video"] == "https://tidsozluk.aile.gov.tr/vidz_proc/0019/degiske/19-01_cr_0.5.mp4"
    assert k["sayfa"] == "https://tidsozluk.aile.gov.tr/tr/Konu%C5%9Fmak?d=0019"


@pytest.mark.parametrize("baslik, ingilizce, tam, fiil", [
    ("Gitmek", "To go", ["gitmek"], ["git"]),
    ("Ekmek", "Bread", ["ekmek"], []),                      # isim: "ek" kökü üretilmez
    ("Ceza kesmek, ceza vermek", "To fine", ["ceza kesmek", "ceza vermek"], ["ceza kes", "ceza ver"]),
    ("Yüz (sayı)", "Hundred", ["yüz"], []),
    ("İLK", "First", ["ilk"], []),
])
def test_anahtarlar(baslik, ingilizce, tam, fiil):
    assert _anahtarlar(baslik, ingilizce) == (tam, fiil)


@pytest.fixture
def sahte_sozluk(monkeypatch):
    kelimeler = {
        "kitap": {"baslik": "Kitap", "video": "https://x/61-01_cr_0.5.mp4", "sayfa": "https://x/Kitap?d=0061"},
        "git": {"baslik": "Gitmek", "video": "https://x/5-01_cr_0.5.mp4", "sayfa": "https://x/Gitmek?d=0005"},
    }
    monkeypatch.setattr(tid_sozluk, "_sozluk", lambda: kelimeler)
    return kelimeler


def test_kok_ile_arama_turkce_buyuk_harf(sahte_sozluk):
    assert video_url("Kitap") == "https://x/61-01_cr_0.5.mp4"
    assert kayit("kütüphane") is None


def test_analizde_video_doldurulur_ozel_isimde_bos(sahte_sozluk):
    kelimeler = analiz_et("Ayşe kitapları aldı ve eve gitti.", bilinen_kume([], 150))
    k = {x.surface: x for x in kelimeler}
    assert k["kitapları"].sozlesme()["sign_video_url"] == "https://x/61-01_cr_0.5.mp4"
    assert k["gitti."].sign_video_url == "https://x/5-01_cr_0.5.mp4"
    assert k["Ayşe"].sign_video_url is None        # özel isim
    assert k["aldı"].sign_video_url is None        # sözlükte (sahte listede) yok


def test_durak_kelimelere_video_verilmez(monkeypatch):
    monkeypatch.setattr(tid_sozluk, "_sozluk", lambda: {"on": {"video": "https://x/on.mp4"},
                                                         "ve": {"video": "https://x/ve.mp4"}})
    kelimeler = analiz_et("Doktor ona ve annesine baktı.", bilinen_kume([], 150))
    assert all(k.sign_video_url is None for k in kelimeler)


ROOT = __import__("pathlib").Path(__file__).resolve().parents[2]


@pytest.mark.parametrize("dosya, desen", [
    ("backend/src/Kopru.Infrastructure/Demo/DemoContent.cs", r'\["([^"]+)"\] = "(\d+/degiske/[^"]+)"'),
    ("frontend/src/api/mock.ts", r'"([^"]+)": "(\d+/degiske/[^"]+)"'),
])
def test_demo_video_tablolari_sozlukle_ayni(dosya, desen):
    """Seed ve mock'taki elle yazılmış video adresleri ml/data/tid_sozluk.json ile aynı olmalı."""
    import re
    yol = ROOT / dosya
    if not yol.exists():
        pytest.skip(f"{dosya} yok")
    tid_sozluk._sozluk.cache_clear()
    eslesmeler = re.findall(desen, yol.read_text(encoding="utf-8"))
    if not eslesmeler:  # backend seed'i artık data/seed/demo_texts.json'u okuyor (test_demo_metinleri.py)
        pytest.skip(f"{dosya} içinde elle yazılmış video tablosu yok")
    for kok, yol_parcasi in eslesmeler:
        assert video_url(kok) == f"https://tidsozluk.aile.gov.tr/vidz_proc/{yol_parcasi}", kok


def test_gercek_liste_yuklenir():
    """ml/data/tid_sozluk.json repoda: yaygın kelimeler 810x540 videoyla bulunur."""
    tid_sozluk._sozluk.cache_clear()
    for kok in ["kitap", "okul", "anne", "öğretmen", "git"]:
        url = video_url(kok)
        assert url and url.startswith("https://tidsozluk.aile.gov.tr/vidz_proc/") and url.endswith("_cr_0.5.mp4"), kok
