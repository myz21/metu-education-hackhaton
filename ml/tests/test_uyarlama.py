"""Uyarlama döngüsü (B5) ve soru doğrulama (B6) testleri. Gemini yerine sahte LLM: internet gerekmez."""

import pytest
from fastapi.testclient import TestClient

from ml import llm, uyarlama
from ml.servis import app

ALI = ["kitap", "ev", "okul", "anne", "git", "kalem", "öğretmen"]
ORIJINAL = ("Ayşe hafta sonu ailesiyle birlikte şehir kütüphanesine gitti. Raflardaki kitaplara tek tek baktı "
            "ve görevliden iki kitap ödünç aldı.")

SORU_IYI = {
    "soru": "Ayşe ne aldı?",
    "secenekler": [{"isaret": "kitap", "etiket": "kitap"}, {"isaret": "kalem", "etiket": "kalem"},
                   {"isaret": "ev", "etiket": "ev"}, {"isaret": "okul", "etiket": "okul"}],
    "cevap": "kitap",
    "hedef_kok": "kitap",
    "kanit": "Ayşe bir kitap aldı.",
}
COK_YENI = {"metin": "Ayşe şehir kütüphanesine gitti. Raflardaki kitaplara baktı. Görevliden ödünç aldı.",
            "sorular": [SORU_IYI]}
UYGUN = {"metin": "Ayşe annesiyle kütüphaneye gitti. Orada çok kitap vardı. Ayşe bir kitap aldı.",
         "sorular": [SORU_IYI]}


class SahteLlm:
    """Uyarlama çağrılarına sırayla verilen cevapları döndürür. Anahtar kelime ön sorusuna `anahtarlar` döner."""

    def __init__(self, *cevaplar, anahtarlar=("kütüphane",)):
        self.cevaplar = list(cevaplar)
        self.anahtarlar = list(anahtarlar)
        self.istemler = []

    def __call__(self, sistem, istem, **_):
        if "Adaylar (sadece bunlardan seç)" in istem:
            return {"anahtarlar": self.anahtarlar}
        self.istemler.append(istem)
        return self.cevaplar.pop(0) if len(self.cevaplar) > 1 else self.cevaplar[0]


def test_ilk_deneme_gecerse_tek_cagri(monkeypatch):
    sahte = SahteLlm(UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert s.gecti and s.deneme_sayisi == 1 and len(sahte.istemler) == 1
    assert s.yeni_kokler == ["kütüphane"]


def test_oran_asilinca_geri_bildirimle_tekrar_yazdirir(monkeypatch):
    sahte = SahteLlm(COK_YENI, UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert s.gecti and s.deneme_sayisi == 2
    # İkinci istem, ilk denemedeki yeni kelimeleri LLM'e söylemeli
    assert "görevli" in sahte.istemler[1] and "ödünç" in sahte.istemler[1]


def test_hic_gecmezse_en_dusuk_oranli_deneme_doner(monkeypatch):
    biraz_iyi = {"metin": "Ayşe kütüphaneye gitti. Raflara baktı.", "sorular": [SORU_IYI]}
    monkeypatch.setattr(llm, "json_uret", SahteLlm(COK_YENI, biraz_iyi, COK_YENI))
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert not s.gecti and s.deneme_sayisi == uyarlama.MAKS_DENEME
    assert s.kelimeler[0].surface == "Ayşe" and "Raflara" in [k.surface for k in s.kelimeler]


def test_anahtar_kelimeyi_atan_metin_gecmez(monkeypatch):
    """Oranı tutturmak için kütüphaneyi okul yapan metin kabul edilmez, LLM'e 'ekle' denir."""
    anlam_degisti = {"metin": "Ayşe annesiyle okula gitti. Orada çok kitap vardı. Ayşe bir kitap aldı.",
                     "sorular": [SORU_IYI]}
    sahte = SahteLlm(anlam_degisti, UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert s.gecti and s.deneme_sayisi == 2
    assert "kütüphane" in sahte.istemler[0]                          # ilk istemde anahtar kelime
    assert "metinde yok, ekle: kütüphane" in sahte.istemler[1]       # geri bildirimde eksik uyarısı


def test_anahtar_kelime_on_sorusu_adaylardan_secer(monkeypatch):
    from ml.kok import bilinen_kume
    monkeypatch.setattr(llm, "json_uret", SahteLlm(UYGUN, anahtarlar=["kütüphane", "uydurma"]))
    assert uyarlama.anahtar_kelimeler(ORIJINAL, bilinen_kume(ALI, 150), 150) == ["kütüphane"]


def test_anahtar_kelime_llm_yoksa_resimli_isim_once(monkeypatch):
    from ml.kok import bilinen_kume

    def patla(*_, **__):
        raise llm.LlmHatasi("ağ yok")
    monkeypatch.setattr(llm, "json_uret", patla)
    from ml import kok
    monkeypatch.setattr(kok, "_picto", lambda k: "/pictograms/kutuphane.png" if k == "kütüphane" else None)
    # "son" (hafta sonu) metinde önce geçiyor ama resmi yok; kütüphanenin resmi var
    assert uyarlama.anahtar_kelimeler(ORIJINAL, bilinen_kume(ALI, 150), 150) == ["kütüphane"]


def test_ogretmenin_hedef_kelimeleri_zorunlu(monkeypatch):
    """target_words: öğretmen 'görevli' isterse metinde yoksa geçmez, LLM'e eklemesi söylenir."""
    gorevli_li = {"metin": "Ayşe annesiyle kütüphaneye gitti. Orada bir görevli vardı. Görevli ona çok güzel "
                           "bir kitap verdi. Ayşe kitabı aldı. Sonra eve gitti. Ayşe çok mutlu oldu.",
                  "sorular": [SORU_IYI]}
    sahte = SahteLlm(UYGUN, gorevli_li)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1, hedefler=["görevliden"])   # çekimli verilse de köke çevrilir
    assert "görevli" in sahte.istemler[0]
    assert "metinde yok, ekle: görevli" in sahte.istemler[1]
    assert "görevli" in {k.root for k in s.kelimeler}


def test_adapt_endpoint_target_words_alir(client, monkeypatch):
    sahte = SahteLlm(UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    r = client.post("/ml/adapt", json={"text": ORIJINAL, "known_roots": ALI, "target_words": ["raf"]})
    assert r.status_code == 200
    assert "raf" in sahte.istemler[0]


def test_istemde_bilinen_kelimeler_ve_isaret_listesi_var(monkeypatch):
    sahte = SahteLlm(UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert "öğretmen" in sahte.istemler[0]       # öğrencinin kendi kökleri
    assert "ogretmen" in sahte.istemler[0]       # AUTSL işaret listesi
    assert ORIJINAL in sahte.istemler[0]


KOTU_SORULAR = [
    dict(SORU_IYI, secenekler=[{"isaret": "kütüphane"}, {"isaret": "kitap"}, {"isaret": "ev"}, {"isaret": "okul"}]),
    dict(SORU_IYI, cevap="pasta"),
    # Cevap işaret listesinde ama metinde yok: "nereye gitti?" -> ev (doğrusu kütüphane, şıklarda olamaz)
    dict(SORU_IYI, soru="Ayşe nereye gitti?", cevap="ev"),
]


def test_cevabi_metinde_olmayan_soru_elenir():
    from ml.kok import analiz_et, bilinen_kume
    kelimeler = analiz_et(UYGUN["metin"], bilinen_kume(ALI, 150))
    assert uyarlama.sorulari_dogrula(KOTU_SORULAR, kelimeler) == []
    assert len(uyarlama.sorulari_dogrula([SORU_IYI], kelimeler)) == 1


def test_kanit_cumlesi_soruyla_tutarli_olmali():
    """'Nereye gitti?' -> ev, kanıt 'Eve geldi.': ev metinde geçiyor ama soru gidilen yeri soruyor."""
    from ml.kok import analiz_et, bilinen_kume
    metin = "Ayşe kütüphaneye gitti. Orada kitap aldı. Eve geldi."
    kelimeler = analiz_et(metin, bilinen_kume(ALI, 150))
    secenekler = [{"isaret": i} for i in ("ev", "okul", "hastane", "pazar")]
    yanlis = {"soru": "Ayşe nereye gitti?", "secenekler": secenekler, "cevap": "ev", "kanit": "Eve geldi."}
    dogru = {"soru": "Ayşe ne aldı?", "cevap": "kitap", "kanit": "Orada kitap aldı.",
             "secenekler": [{"isaret": i} for i in ("kitap", "kalem", "masa", "okul")]}
    uydurma_kanit = dict(dogru, kanit="Ayşe kitap satın aldı.")  # metinde yok
    sonuc = uyarlama.sorulari_dogrula([yanlis, dogru, uydurma_kanit], kelimeler, metin)
    assert [q["text"] for q in sonuc] == ["Ayşe ne aldı?"]


def test_gecersiz_sorular_gelince_ayri_soru_istegi_atilir(monkeypatch):
    sahte = SahteLlm({"metin": UYGUN["metin"], "sorular": KOTU_SORULAR}, {"sorular": [SORU_IYI]})
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert [q["text"] for q in s.sorular] == ["Ayşe ne aldı?"]
    assert "Doğru cevap SADECE şunlardan biri olabilir" in sahte.istemler[1] and "kitap" in sahte.istemler[1]


def test_soru_istegi_de_basarisizsa_yedek_soru(monkeypatch):
    monkeypatch.setattr(llm, "json_uret", SahteLlm({"metin": UYGUN["metin"], "sorular": KOTU_SORULAR}, {"sorular": []}))
    s = uyarlama.uyarla(ORIJINAL, ALI, 0.1)
    assert len(s.sorular) == 1 and s.sorular[0]["text"] == "Metinde hangisi var?"
    q = s.sorular[0]
    signs = [o["sign"] for o in q["options"]]
    # Metinde geçen ilk işaret kelimesi ("annesiyle" -> anne)
    assert q["answer"] == "anne" and q["target_root"] == "anne"
    assert len(set(signs)) == 4 and all(sgn in uyarlama.isaretler() for sgn in signs)
    assert all(o["label"] for o in q["options"])


def test_soru_sozlesmesi_backend_bicimi(monkeypatch):
    monkeypatch.setattr(llm, "json_uret", SahteLlm(UYGUN))
    q = uyarlama.uyarla(ORIJINAL, ALI, 0.1).sorular[0]
    assert set(q) == {"id", "text", "options", "answer", "target_root"}
    assert set(q["options"][0]) == {"sign", "label", "pictogram_url"}
    assert q["id"] == "q1" and q["answer"] == "kitap"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_adapt_endpoint_backend_sozlesmesi(client, monkeypatch):
    monkeypatch.setattr(llm, "json_uret", SahteLlm(UYGUN))
    r = client.post("/ml/adapt", json={"text": ORIJINAL, "known_roots": ALI, "new_word_limit": 0.1})
    assert r.status_code == 200
    body = r.json()
    assert {"words", "questions", "new_word_ratio"} <= set(body)
    w = next(w for w in body["words"] if w["surface"] == "kütüphaneye")
    assert w == {"surface": "kütüphaneye", "root": "kütüphane", "is_new": True, "suffix": "-ye",
                 "suffix_meaning": "bir yere doğru", "pictogram_url": w["pictogram_url"], "sign_video_url": None,
                 "suffixes": [{"surface": "ye", "tag": "Dat", "code": "DAT", "start": 9, "end": 11}], "sign": None}
    assert body["new_word_ratio"] <= 0.1


def test_adapt_llm_hatasinda_503(client, monkeypatch):
    def patla(*_, **__):
        raise llm.LlmHatasi("GEMINI_API_KEY tanımlı değil")
    monkeypatch.setattr(llm, "json_uret", patla)
    r = client.post("/ml/adapt", json={"text": ORIJINAL, "known_roots": ALI})
    assert r.status_code == 503 and "GEMINI_API_KEY" in r.json()["detail"]


def test_roots_endpoint(client):
    r = client.post("/ml/roots", json={"text": "Ayşe kütüphaneye gitti.", "known_roots": ALI})
    assert r.status_code == 200
    assert [w["root"] for w in r.json()["words"]] == ["ayşe", "kütüphane", "git"]


# --- Ek Köprüsü: uyarlamada ek farkındalığı ---------------------------------------------------------
EK_DURUMU = uyarlama.EkDurumlari(mastered=["PAST"], practicing=["DAT"], locked=["PL", "ACC", "ABL"])
KILITLI_COK = {"metin": "Ayşe evden kütüphaneye gitti. Kütüphaneye girdi. Kitapları gördü. Kitabı aldı ve eve geldi.",
               "sorular": [SORU_IYI]}
EK_UYGUN = {"metin": "Ayşe kütüphaneye gitti. Sonra eve geldi. Ertesi gün yine kütüphaneye gitti. Kitap aldı.",
            "sorular": [SORU_IYI]}


def test_kilitli_ek_siniri_asilinca_tekrar_yazdirir(monkeypatch):
    sahte = SahteLlm(KILITLI_COK, EK_UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 1.0, ek_durumu=EK_DURUMU)
    assert s.gecti and s.deneme_sayisi == 2
    assert "Ek kuralları" in sahte.istemler[0] and "Hedef ek: DAT" in sahte.istemler[0]
    assert "Kaçınılacak eklerden 2 tür kullandın (ACC: Kitabı; ABL: evden)" in sahte.istemler[1]


def test_hedef_ek_en_az_3_kez_gecmeli(monkeypatch):
    sahte = SahteLlm(UYGUN, EK_UYGUN)  # UYGUN'da yönelme eki 1 kez (kütüphaneye)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 1.0, ek_durumu=EK_DURUMU)
    assert s.deneme_sayisi == 2 and "Hedef ek DAT sadece 1 kez" in sahte.istemler[1]
    assert s.ek_sayimi["DAT"]["count"] >= uyarlama.HEDEF_EK_TEKRAR
    assert s.ek_sayimi["DAT"]["words"][:2] == ["kütüphaneye", "eve"]
    assert s.sozlesme()["suffix_counts"]["DAT"]["count"] == 3


def test_ek_durumu_yoksa_ek_kurali_yok(monkeypatch):
    sahte = SahteLlm(KILITLI_COK)
    monkeypatch.setattr(llm, "json_uret", sahte)
    s = uyarlama.uyarla(ORIJINAL, ALI, 1.0)
    assert s.deneme_sayisi == 1 and "Ek kuralları" not in sahte.istemler[0]


def test_adapt_endpoint_ek_durumlarini_alir(client, monkeypatch):
    sahte = SahteLlm(KILITLI_COK, EK_UYGUN)
    monkeypatch.setattr(llm, "json_uret", sahte)
    r = client.post("/ml/adapt", json={"text": ORIJINAL, "known_roots": ALI, "new_word_limit": 1.0,
                                       "suffix_states": {"mastered": ["PAST"], "practicing": ["DAT"],
                                                         "locked": ["PL", "ACC", "ABL"]}})
    assert r.status_code == 200 and r.json()["attempts"] == 2
    assert r.json()["suffix_counts"]["DAT"]["count"] == 3
