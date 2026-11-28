"""Kök analizi testleri (B4). İnternet gerekmez."""

import pytest

from ml.kok import analiz_et, ascii_kok, bilinen_kume, normalize_kok, tr_lower, yeni_oran

ALI = ["kitap", "ev", "okul", "anne", "git", "kalem", "öğretmen"]


@pytest.fixture(scope="module")
def ali():
    return bilinen_kume(ALI, 150)


def kelime(metin, bilinen, surface):
    return next(k for k in analiz_et(metin, bilinen) if k.surface.rstrip(".") == surface)


@pytest.mark.parametrize("surface, kok, ek", [
    ("kütüphaneye", "kütüphane", "-ye"),
    ("gitti", "git", "-ti"),
    ("aldı", "al", "-dı"),
    ("görevliden", "görevli", "-den"),   # türemiş kelime kendi kökü
    ("Raflardaki", "raf", "-lardaki"),
    ("kitaplara", "kitap", "-lara"),
    ("annesiyle", "anne", "-siyle"),
    ("kitap", "kitap", None),
])
def test_kokler_backend_bicimiyle_ayni(ali, surface, kok, ek):
    k = kelime(f"Ayşe {surface} baktı.", ali, surface)
    assert k.root == kok
    assert k.suffix == ek


def test_ek_anlami(ali):
    assert kelime("Ayşe kütüphaneye gitti.", ali, "kütüphaneye").suffix_meaning == "bir yere doğru"
    assert "geçmişte" in kelime("Ayşe kütüphaneye gitti.", ali, "gitti").suffix_meaning


def test_ozel_isim_yeni_sayilmaz(ali):
    for metin, surface in [("Ayşe eve gitti.", "Ayşe"), ("Okulda Ayşe'nin kitabı var.", "Ayşe'nin")]:
        k = kelime(metin, ali, surface)
        assert k.ozel_isim and not k.is_new and k.root == "ayşe"


def test_yeni_kelimeler_ali_icin(ali):
    kelimeler = analiz_et("Ayşe annesiyle kütüphaneye gitti. Orada çok kitap vardı. Ayşe bir kitap aldı.", ali)
    assert [k.root for k in kelimeler if k.is_new] == ["kütüphane"]
    assert yeni_oran(kelimeler) == pytest.approx(1 / 12)


def test_bilinen_kelime_sayisi_etkiler():
    metin = "Ayşe şehir parkına gitti."
    az = {k.root: k.is_new for k in analiz_et(metin, bilinen_kume([], 150))}
    cok = {k.root: k.is_new for k in analiz_et(metin, bilinen_kume([], 400))}
    assert az["şehir"] and not cok["şehir"]


def test_dis_kokler_normalize_edilir():
    assert normalize_kok("Gitmek") == "git"
    assert normalize_kok(" KİTAP ") == "kitap"
    bilinen = bilinen_kume(["Görmek"], 0)
    assert not kelime("Ayşe kuşu gördü.", bilinen, "gördü").is_new


def test_turkce_harfler():
    assert tr_lower("IŞIK İPEK") == "ışık ipek"
    assert ascii_kok("Öğretmen") == "ogretmen"
    assert ascii_kok("kütüphane") == "kutuphane"


def test_noktalama_ve_sayi(ali):
    kelimeler = analiz_et("Ayşe 2 kitap aldı!", ali)
    assert [k.surface for k in kelimeler] == ["Ayşe", "2", "kitap", "aldı!"]
    assert not kelimeler[1].is_new
