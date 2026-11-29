"""Ek Köprüsü morfoloji katmanı (internetsiz): python -m pytest ml/tests -q"""

import pytest

from ml.ekler import (CORRECT, EXTRA, OMISSION, ROOT_MISMATCH, WRONG_FORM, WRONG_FUNCTION, celdiriciler,
                      cumle_siniflandir, ek_dizisi, ek_kismi, envanter, siniflandir, uret)

# Her ek kodu için en az 10 kök: ünlü uyumu, ünsüz benzeşmesi, kaynaştırma, yumuşama
VARYANTLAR = {
    "PL": [("kitap", "kitaplar"), ("ev", "evler"), ("anne", "anneler"), ("doktor", "doktorlar"), ("göz", "gözler"),
           ("okul", "okullar"), ("çocuk", "çocuklar"), ("kedi", "kediler"), ("hasta", "hastalar"), ("gün", "günler")],
    "DAT": [("kütüphane", "kütüphaneye"), ("ev", "eve"), ("okul", "okula"), ("hasta", "hastaya"), ("kitap", "kitaba"),
            ("ağaç", "ağaca"), ("göz", "göze"), ("hastane", "hastaneye"), ("park", "parka"), ("köy", "köye"),
            ("top", "topa")],
    "LOC": [("kitap", "kitapta"), ("ev", "evde"), ("okul", "okulda"), ("hastane", "hastanede"), ("sokak", "sokakta"),
            ("iş", "işte"), ("masa", "masada"), ("göz", "gözde"), ("bahçe", "bahçede"), ("ağaç", "ağaçta")],
    "ABL": [("ev", "evden"), ("okul", "okuldan"), ("iş", "işten"), ("kitap", "kitaptan"), ("hastane", "hastaneden"),
            ("masa", "masadan"), ("bahçe", "bahçeden"), ("sokak", "sokaktan"), ("göz", "gözden"), ("park", "parktan")],
    "ACC": [("kitap", "kitabı"), ("ilaç", "ilacı"), ("su", "suyu"), ("ev", "evi"), ("top", "topu"), ("göz", "gözü"),
            ("anne", "anneyi"), ("okul", "okulu"), ("kedi", "kediyi"), ("renk", "rengi")],
    "PAST": [("git", "gitti"), ("gel", "geldi"), ("bak", "baktı"), ("oku", "okudu"), ("gör", "gördü"), ("iç", "içti"),
             ("yap", "yaptı"), ("uyu", "uyudu"), ("koş", "koştu"), ("al", "aldı")],
    "PROG": [("oku", "okuyor"), ("bekle", "bekliyor"), ("git", "gidiyor"), ("gel", "geliyor"), ("bak", "bakıyor"),
             ("gör", "görüyor"), ("anla", "anlıyor"), ("uyu", "uyuyor"), ("koş", "koşuyor"), ("iç", "içiyor")],
    "FUT": [("git", "gidecek"), ("gel", "gelecek"), ("bak", "bakacak"), ("oku", "okuyacak"), ("bekle", "bekleyecek"),
            ("gör", "görecek"), ("uyu", "uyuyacak"), ("iç", "içecek"), ("yap", "yapacak"), ("al", "alacak")],
    "NEG": [("git", "gitme"), ("gel", "gelme"), ("bak", "bakma"), ("oku", "okuma"), ("gör", "görme"), ("iç", "içme"),
            ("yap", "yapma"), ("uyu", "uyuma"), ("koş", "koşma"), ("al", "alma")],
    "P1SG": [("kitap", "kitabım"), ("anne", "annem"), ("ev", "evim"), ("okul", "okulum"), ("göz", "gözüm"),
             ("baba", "babam"), ("kalem", "kalemim"), ("oda", "odam"), ("top", "topum"), ("ilaç", "ilacım")],
    "Q": [("geldi", "mi"), ("gitti", "mi"), ("okul", "mu"), ("kitap", "mı"), ("göz", "mü"), ("ev", "mi"),
          ("baktı", "mı"), ("oldu", "mu"), ("gördü", "mü"), ("hasta", "mı")],
}


@pytest.mark.parametrize("kod, kok, beklenen", [(k, kok, b) for k, liste in VARYANTLAR.items() for kok, b in liste])
def test_varyant_uretici(kod, kok, beklenen):
    assert uret(kok, kod) == beklenen


def test_her_ek_icin_en_az_10_kok():
    assert set(VARYANTLAR) == set(envanter())
    assert all(len(v) >= 10 for v in VARYANTLAR.values())


def test_zincir_ve_dogrulanmayan_bicim():
    assert uret("git", ["NEG", "PAST"]) == "gitmedi"
    assert uret("gel", ["NEG", "PROG"]) == "gelmiyor"
    assert uret("qwxz", "DAT") is None  # Zeyrek doğrulamıyorsa doğru cevap olarak kullanılmaz


def test_ek_dizisi_karakter_araliklari():
    a = ek_dizisi("kütüphaneye")
    assert a.kok == "kütüphane" and a.sozlesme()["suffixes"] == [
        {"surface": "ye", "tag": "Dat", "code": "DAT", "start": 9, "end": 11}]
    assert [(e.surface, e.code) for e in ek_dizisi("gitmedi").ekler] == [("me", "NEG"), ("di", "PAST")]
    assert [(e.surface, e.code) for e in ek_dizisi("okuyor").ekler] == [("yor", "PROG")]  # Zeyrek: ok+uyor
    assert ek_dizisi("kitabı").kodlar == ["ACC"]
    assert ek_dizisi("Ayşe'ye").kok == "ayşe" and ek_dizisi("Ayşe'ye").kodlar == ["DAT"]
    # Envanterde olmayan etiket (P3sg) kod almaz, arayüzde nötr gösterilir
    assert [e.code for e in ek_dizisi("babası").ekler] == [None]


def test_ek_kismi():
    assert ek_kismi("kitap", "kitabı") == "ı"
    assert ek_kismi("bekle", "bekliyor") == "iyor"
    assert ek_kismi("hasta", "hastaya") == "ya"


def test_celdiriciler():
    c = celdiriciler("hasta", "DAT")
    assert c["target"] == "hastaya"
    assert c["function"] == [{"surface": "hastada", "code": "LOC"}, {"surface": "hastadan", "code": "ABL"}]
    assert c["form"] == ["hastaa", "hastaye"]
    assert "eva" in celdiriciler("ev", "DAT")["form"]          # ünlü uyumu hatası
    assert "kitapı" in celdiriciler("kitap", "ACC")["form"]    # yumuşama hatası
    assert "hastane" not in celdiriciler("hasta", "DAT")["form"]  # gerçek kelime çeldirici olmaz
    assert celdiriciler("kütüphaneye", "DAT")["function"][0]["surface"] == "kütüphanede"


SINIFLANDIRMA = [
    (CORRECT, "kütüphaneye", "kütüphaneye"), (CORRECT, "baktı", "baktı"), (CORRECT, "kitapta", "kitapta"),
    (OMISSION, "kütüphaneye", "kütüphane"), (OMISSION, "baktı", "bak"), (OMISSION, "evde", "ev"),
    (WRONG_FUNCTION, "kütüphaneye", "kütüphanede"), (WRONG_FUNCTION, "hastaya", "hastada"),
    (WRONG_FUNCTION, "gitti", "gidiyor"),
    (WRONG_FORM, "kütüphaneye", "kütüphanea"), (WRONG_FORM, "eve", "eva"), (WRONG_FORM, "baktı", "bakdı"),
    (WRONG_FORM, "kitabı", "kitapı"),
    (EXTRA, "ayşe", "ayşeye"), (EXTRA, "kitap", "kitabı"), (EXTRA, "doktor", "doktorlar"),
]


@pytest.mark.parametrize("hata, hedef, verilen", SINIFLANDIRMA)
def test_hata_siniflandirici(hata, hedef, verilen):
    s = siniflandir(hedef, verilen)
    assert s["root_match"] and [y["error"] for y in s["slots"]] == [hata]


def test_her_hata_turu_icin_en_az_3_ornek():
    for hata in (CORRECT, OMISSION, WRONG_FUNCTION, WRONG_FORM, EXTRA):
        assert sum(h == hata for h, _, _ in SINIFLANDIRMA) >= 3


@pytest.mark.parametrize("hedef, verilen", [("gitti", "geldi"), ("hastaya", "doktora"), ("kitabı", "kalemi")])
def test_kok_uyusmazligi_ek_hatasi_sayilmaz(hedef, verilen):
    s = siniflandir(hedef, verilen)
    assert s["error"] == ROOT_MISMATCH and s["slots"] == []


def test_cumle_siniflandirma():
    s = cumle_siniflandir("Ayşe dün kütüphaneye gitti.", "Ayşeye dün kütüphane gitti")
    hatalar = {x["target"]: [y["error"] for y in x["slots"]] for x in s}
    assert hatalar == {"Ayşe": [EXTRA], "dün": [], "kütüphaneye": [OMISSION], "gitti": [CORRECT]}
    assert cumle_siniflandir("Doktor hastaya baktı.", "Doktor baktı")[1]["error"] == "MISSING_WORD"


@pytest.mark.parametrize("kod", list(VARYANTLAR))
def test_morph_tags_gercek_zeyrek_ciktisiyla_eslesir(kod):
    """Envanterdeki her ekin morphTags değeri, üretilen biçimin Zeyrek çözümünde gerçekten geçiyor."""
    kok, bicim = VARYANTLAR[kod][0]
    a = ek_dizisi(bicim, [kod])
    assert any(e.tag in envanter()[kod]["morphTags"] and e.code == kod for e in a.ekler), (kod, bicim)
