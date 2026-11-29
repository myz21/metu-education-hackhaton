"""Demo metinleri ve öğrenci kelime listeleri: `python -m ml.demo_metinleri` -> data/seed/demo_texts.json

Metinleri ve her öğrenciye uyarlanmış hâllerini elle yazdık (LLM yok). Betik her uyarlamayı Zeyrek ile analiz
eder ve şunları doğrular, biri bozulursa hata verir:
  - yeni kelime oranı öğretmenin sınırını (%10) aşmıyor (öğrencinin bildiği kelimeler + temel listenin ilk N'i),
  - öğretilen her yeni kelime tanıma modelinde (AUTSL, 226 işaret) var: öğrenci pratikte ve oyunda deneyebilir,
  - sorular geçerli: cevap metinde ve AUTSL'de, çeldiriciler metinde yok, kanıt cümlesi metinde aynen var.

Öğrenci kelime listeleri de buradan gelir: hepsi AUTSL kelimesi, böylece TİD pratik ve Yakala oyunu sadece modelin
tanıyabildiği kelimelerle çalışır. Backend seed'i (DemoSeed) ve ML'in /ml/adapt hazır uyarlamaları bu dosyayı okur.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from .kok import _picto, analiz_et, bilinen_kume, isaret_adi, yeni_oran
from .tid_sozluk import video_url

DOSYA = Path(__file__).resolve().parent.parent / "data" / "seed" / "demo_texts.json"
SINIR = 0.10
CUMLE_UZUNLUGU = {"ali": 6, "mert": 9, "ece": 12}

# --- Öğrenciler: bildiği kelime sayısı ve kelime haritası (hepsi AUTSL kelimesi) --------------------
ORTAK = ["anne", "baba", "ev", "okul", "yemek", "yap", "bak", "çocuk", "kız", "erkek", "kardeş", "abla", "ağabey",
         "dede", "nine", "aile", "arkadaş", "öğretmen", "iyi", "kötü", "sev", "kapı", "oda", "masa", "yatak", "kitap",
         "kalem"]
ALI_OGRENDI = ORTAK + ["bebek", "süt", "yumurta", "çay", "kahvaltı", "köpek", "yol", "bahçe", "ağaç", "yıldız",
                       "yavaş", "doktor", "hasta"]
MERT_OGRENDI = ALI_OGRENDI + ["getir", "bekle", "yardım", "pazar", "hastane", "ilaç", "duvar", "ayakkabı", "şapka",
                              "para", "müdür", "polis", "dolu", "ağır", "hafif", "hediye", "patates", "bardak",
                              "çatal", "telefon"]
ECE_OGRENDI = MERT_OGRENDI + ["orman", "saat", "dakika", "zor", "yanlış", "bayram", "tatil", "düğün", "misafir",
                              "yorgun"]

OGRENCILER = {
    "ali": {"known_word_count": 150, "learned": ALI_OGRENDI,
            "learning": ["getir", "bekle", "yardım", "pazar"], "unknown": ["ayakkabı", "şapka", "para", "telefon"]},
    "mert": {"known_word_count": 250, "learned": MERT_OGRENDI,
             "learning": ["orman", "saat", "dakika"], "unknown": ["zor", "yanlış", "yorgun"]},
    "ece": {"known_word_count": 400, "learned": ECE_OGRENDI,
            "learning": ["anahtar", "ayna"], "unknown": ["bayrak", "merdiven", "kemer"]},
}

# --- Metinler -----------------------------------------------------------------------------------------
# Her soru: (soru, cevap, [çeldiriciler], kanıt cümlesi). Kanıt her uyarlamada aynen geçmeli.
METINLER = [
    {
        "id": "kaza",
        "title": "Bahçede kaza",
        "published": True,
        "original": (
            "Pazartesi öğleden sonra Ahmet okulun bahçesinde arkadaşlarıyla futbol oynuyordu. Topa vurmak için hızlı "
            "koşarken bir taşa takıldı ve yere düştü. Dizi çok acıdı, gözleri doldu. Öğretmeni hemen yanına koştu "
            "ve ona yardım etti. Sonra okul müdürü Ahmet'in babasını telefonla aradı. Babası yarım saat sonra okula "
            "geldi. Ahmet'i arabaya bindirdi ve hastaneye götürdü. Hastanede bir doktor Ahmet'in dizine dikkatle baktı. "
            "\"Korkma, ciddi bir şey yok\" dedi. Doktor yarayı temizledi ve Ahmet'e bir ilaç verdi. Akşam Ahmet eve "
            "dönünce çok yorgundu ve hemen yatağına uzandı. Annesi ona sıcak bir süt getirdi. Ertesi gün Ahmet okula "
            "gitti ve arkadaşlarına kazayı anlattı. Öğretmeni sınıfa \"Bahçede yavaş koşalım\" dedi."),
        "teach": {"ali": ["kaza", "futbol"], "mert": ["kaza", "futbol"], "ece": ["kaza", "futbol"]},
        "adapted": {
            "ali": (
                "Ahmet okulda futbol oynadı. Ahmet bahçede futbol oynadı. Sonra Ahmet düştü. "
                "Öğretmeni hemen geldi. Öğretmeni ona yardım etti. Babası okula geldi. "
                "Babası Ahmet'i hastaneye götürdü. Doktor Ahmet'e baktı. Doktor ona bir ilaç verdi. "
                "Ahmet eve gitti. Annesi ona süt verdi. Ahmet annesine kazayı anlattı. Sonra yatağına yattı."),
            "mert": (
                "Pazartesi günü Ahmet okulda arkadaşlarıyla oynadı. Ahmet bahçede futbol oynadı. Koşarken yere düştü "
                "ve çok ağladı. Öğretmeni hemen geldi ve ona yardım etti. Okul müdürü Ahmet'in babasını aradı. "
                "Babası okula geldi. Babası Ahmet'i hastaneye götürdü. Doktor Ahmet'e dikkatle baktı. Doktor ona bir "
                "ilaç verdi. Akşam Ahmet eve döndü ve yatağına yattı. Annesi ona sıcak bir süt getirdi. Ertesi gün "
                "Ahmet arkadaşlarına kazayı anlattı."),
            "ece": (
                "Pazartesi öğleden sonra Ahmet okulun bahçesinde arkadaşlarıyla oynuyordu. Ahmet bahçede futbol oynadı. "
                "Hızlı koşarken yere düştü ve çok ağladı. Öğretmeni hemen yanına geldi ve ona yardım etti. Sonra "
                "okul müdürü Ahmet'in babasını telefonla aradı. Babası yarım saat sonra okula geldi. Babası Ahmet'i "
                "hastaneye götürdü. Hastanede bir doktor Ahmet'e dikkatle baktı. Doktor ona bir ilaç verdi. Akşam Ahmet "
                "eve dönünce çok yorgundu ve yatağına yattı. Annesi ona sıcak bir süt getirdi. Ertesi gün Ahmet okula "
                "gitti ve arkadaşlarına kazayı anlattı. Öğretmeni \"Bahçede yavaş koşalım\" dedi."),
        },
        "questions": [
            ("Ahmet bahçede ne oynadı?", "futbol", ["piknik", "kitap", "ayakkabı"], "Ahmet bahçede futbol oynadı."),
            ("Ahmet'i kim hastaneye götürdü?", "baba", ["polis", "dede", "abla"], "Babası Ahmet'i hastaneye götürdü."),
        ],
    },
    {
        "id": "piknik",
        "title": "Ormanda piknik",
        "published": False,
        "original": (
            "Cumartesi sabahı Deniz'in ailesi pikniğe gitmeye karar verdi. Annesi erkenden kalktı ve kahvaltılık "
            "hazırladı. Babası arabaya katlanır bir masa, sandalyeler ve büyük bir sepet koydu. Sepette ekmek, "
            "peynir, domates ve bir kavanoz bal vardı. Deniz, küçük kardeşi ve köpekleri de arabaya bindi. Yol biraz "
            "uzundu ama herkes şarkı söyledi. Ormana vardıklarında büyük bir çam ağacının gölgesine oturdular. Babası "
            "çay demledi, annesi masayı kurdu. Deniz ekmeğine bal sürdü. Kardeşi süt içti ve köpekle oynadı. Öğleden "
            "sonra hep birlikte ormanda yürüyüş yaptılar ve kuş seslerini dinlediler. Akşam olunca eşyalarını "
            "topladılar, çöplerini de yanlarına aldılar. Eve dönerken Deniz \"Ormanı çok sevdim\" dedi."),
        "teach": {"ali": ["piknik", "orman"], "mert": ["piknik", "bal"], "ece": ["piknik", "bal"]},
        "adapted": {
            "ali": (
                "Deniz'in ailesi pikniğe gitti. Annesi kahvaltı yaptı. Babası masayı arabaya koydu. "
                "Deniz ve kardeşi arabaya bindi. Köpek de geldi. Aile ormana gitti. Orada büyük bir ağaç vardı. "
                "Ağacın altına oturdular. Babası çay yaptı. Kardeşi süt içti. Deniz köpekle oynadı. "
                "Akşam eve döndüler. Herkes çok mutluydu."),
            "mert": (
                "Cumartesi sabahı Deniz'in ailesi pikniğe gitti. Annesi erkenden kalktı ve kahvaltı yaptı. "
                "Babası masayı ve çantayı arabaya koydu. Deniz, kardeşi ve köpekleri arabaya bindi. Yolda hep "
                "birlikte şarkı söylediler. Aile ormana gitti. Büyük bir ağacın altına oturdular. Babası çay yaptı, "
                "annesi masayı hazırladı. Deniz ekmeğine bal sürdü. Kardeşi süt içti ve köpekle oynadı. Akşam eve "
                "döndüler. Deniz \"Ormanı "
                "çok sevdim\" dedi."),
            "ece": (
                "Cumartesi sabahı Deniz'in ailesi pikniğe gitmeye karar verdi. Annesi erkenden kalktı ve kahvaltı "
                "hazırladı. Babası arabaya bir masa ve büyük bir çanta koydu. Çantada ekmek, yumurta ve bal vardı. Deniz, küçük kardeşi ve köpekleri de arabaya bindi. Aile ormana gitti. Büyük bir ağacın "
                "altına oturdular. Babası çay yaptı, annesi masayı hazırladı. Deniz ekmeğine bal sürdü. Kardeşi süt "
                "içti ve köpekle oynadı. Öğleden sonra hep birlikte ormanda yürüdüler. Akşam eve dönerken Deniz "
                "\"Ormanı çok sevdim\" dedi."),
        },
        "questions": [
            ("Aile nereye gitti?", "orman", ["okul", "hastane", "pazar"], "Aile ormana gitti."),
            ("Kardeşi ne içti?", "süt", ["patates", "telefon", "kalem"], "Kardeşi süt içti."),
        ],
    },
    {
        "id": "bayram",
        "title": "Bayram ziyareti",
        "published": False,
        "original": (
            "Bayram sabahı Zeynep erkenden uyandı. Yeni elbisesini giydi ve saçlarını taradı. Annesi, babası ve "
            "ağabeyiyle birlikte dedesinin evine gitti. Kapıyı ninesi açtı. Zeynep ninesinin ve dedesinin elini "
            "öptü. Dedesi Zeynep'e bir hediye verdi. Hediyenin içinde renkli bir kitap vardı. Evde başka akrabalar "
            "da vardı. Teyzesi, amcası ve kuzenleri de bayram için gelmişti. Ninesi misafirlere çay ve tatlı "
            "ikram etti. Çocuklar bahçede saklambaç oynadı. Öğleden sonra misafirler birer birer gitti. Zeynep "
            "akşam eve dönerken çok mutluydu. Yatmadan önce yeni kitabını okudu ve bayramı ne kadar çok sevdiğini "
            "düşündü."),
        "teach": {"ali": ["bayram", "hediye"], "mert": ["bayram", "misafir"], "ece": ["akraba"]},
        "adapted": {
            "ali": (
                "Bugün bayram. Zeynep erken kalktı. Ailesiyle dedesinin evine gitti. Kapıyı ninesi açtı. "
                "Zeynep ninesini öptü. Annesi ve babası da geldi. Ağabeyi de geldi. Dedesi Zeynep'e bir hediye verdi. "
                "Hediye bir kitaptı. Ninesi çok mutlu oldu. Ninesi çay yaptı. Herkes çay içti. "
                "Çocuklar bahçede oynadı. Akşam eve döndüler. Zeynep bayramı çok sevdi."),
            "mert": (
                "Bayram sabahı Zeynep erken kalktı. Annesi, babası ve ağabeyiyle dedesinin evine gitti. "
                "Kapıyı ninesi açtı. Zeynep ninesinin ve dedesinin elini öptü. Dedesi Zeynep'e bir hediye verdi. "
                "Evde başka misafirler de vardı. Ninesi misafirlere çay verdi. Çocuklar bahçede oynadı. Akşam "
                "Zeynep eve dönerken çok mutluydu. Bayramı çok seviyordu."),
            "ece": (
                "Bayram sabahı Zeynep erkenden kalktı. Yeni elbisesini giydi. Annesi, babası ve ağabeyiyle "
                "birlikte dedesinin evine gitti. Kapıyı ninesi açtı. Zeynep ninesinin ve dedesinin elini öptü. "
                "Dedesi Zeynep'e bir hediye verdi. Hediyenin içinde renkli bir kitap vardı. Evde başka akrabalar "
                "da vardı. Bütün akrabalar bayram için gelmişti. Ninesi misafirlere çay verdi. Çocuklar bahçede "
                "oynadı. Akşam Zeynep eve dönerken çok mutluydu. Yatmadan önce yeni kitabını okudu."),
        },
        "questions": [
            ("Dedesi Zeynep'e ne verdi?", "hediye", ["kalem", "telefon", "ayakkabı"], "Dedesi Zeynep'e bir hediye verdi."),
            ("Kapıyı kim açtı?", "nine", ["polis", "doktor", "öğretmen"], "Kapıyı ninesi açtı."),
        ],
    },
]


def _bilinen(ogrenci: str) -> frozenset[str]:
    o = OGRENCILER[ogrenci]
    return bilinen_kume(o["learned"], o["known_word_count"])


def _cumleler(metin: str) -> list[str]:
    return [c.strip() for c in re.split(r"(?<=[.!?])\s+", metin) if c.strip()]


def kontrol(metin_id: str | None = None) -> list[str]:
    """Her uyarlamanın raporu (geliştirirken): oran, yeni kelimeler, uzun cümleler."""
    satirlar = []
    for m in METINLER:
        if metin_id and m["id"] != metin_id:
            continue
        for ogr, metin in m["adapted"].items():
            kelimeler = analiz_et(metin, _bilinen(ogr))
            yeniler = [k.root for k in kelimeler if k.is_new]
            uzun = [c for c in _cumleler(metin) if len(c.split()) > CUMLE_UZUNLUGU[ogr]]
            satirlar.append(f"{m['id']:7} {ogr:5} {len(kelimeler):3} kelime  %{yeni_oran(kelimeler) * 100:4.1f}  "
                            f"yeni={yeniler}  uzun={len(uzun)}")
    return satirlar


def _sorular(m: dict, metin: str, kelimeler) -> list[dict]:
    from .kok import ascii_kok
    from .uyarlama import sorulari_dogrula

    ham = []
    for soru, cevap, celdiriciler, kanit in m["questions"]:
        secenekler = [{"isaret": ascii_kok(w).replace(" ", "_"), "etiket": w} for w in [cevap, *celdiriciler]]
        # cevap hep ilk sırada olmasın: soru metnine göre kararlı karıştırma
        kay = sum(map(ord, soru)) % 4
        secenekler = secenekler[kay:] + secenekler[:kay]
        ham.append({"soru": soru, "secenekler": secenekler, "cevap": ascii_kok(cevap), "kanit": kanit})
    return sorulari_dogrula(ham, kelimeler, metin)


def _kelime_haritasi(ogr: str, yayinlanan: dict | None) -> list[dict]:
    o = OGRENCILER[ogr]
    durumlar: dict[str, str] = {}
    for durum, liste in (("learned", o["learned"]), ("learning", o["learning"]), ("unknown", o["unknown"])):
        for k in liste:
            durumlar.setdefault(k, durum)
    if yayinlanan:  # yayınlanmış ödevin yeni kelimeleri öğreniliyor (IntroduceNewWords ile aynı)
        for k in yayinlanan["teach"][ogr]:
            durumlar[k] = "learning"
    harita = []
    for kok, durum in durumlar.items():
        isaret = isaret_adi(kok)
        if not isaret:
            raise SystemExit(f"{ogr}: '{kok}' tanıma modelinde (AUTSL) yok; pratik ve oyunda kullanılamaz")
        harita.append({"root": kok, "status": durum, "sign": isaret, "pictogram_url": _picto(kok),
                       "sign_video_url": video_url(kok)})
    return harita


def uret() -> dict:
    hatalar = []
    metinler = []
    for m in METINLER:
        uyarlamalar = {}
        for ogr, metin in m["adapted"].items():
            kelimeler = analiz_et(metin, _bilinen(ogr))
            oran = yeni_oran(kelimeler)
            yeniler = sorted({k.root for k in kelimeler if k.is_new})
            sorular = _sorular(m, metin, kelimeler)
            if oran > SINIR + 1e-9:
                hatalar.append(f"{m['id']}/{ogr}: oran %{oran * 100:.1f} > %{SINIR * 100:.0f}")
            if set(yeniler) != set(m["teach"][ogr]):
                hatalar.append(f"{m['id']}/{ogr}: yeni kelimeler {yeniler}, beklenen {m['teach'][ogr]}")
            for k in m["teach"][ogr]:
                if not isaret_adi(k) or not video_url(k):
                    hatalar.append(f"{m['id']}/{ogr}: öğretilen '{k}' için işaret ya da TİD videosu yok")
            if len(sorular) != len(m["questions"]):
                hatalar.append(f"{m['id']}/{ogr}: {len(m['questions'])} sorudan {len(sorular)} tanesi geçerli")
            uzun = [c for c in _cumleler(metin) if len(c.split()) > CUMLE_UZUNLUGU[ogr]]
            if uzun:
                hatalar.append(f"{m['id']}/{ogr}: uzun cümle {uzun}")
            uyarlamalar[ogr] = {"text": metin, "words": [k.sozlesme() for k in kelimeler], "questions": sorular,
                                "new_word_ratio": round(oran, 4), "new_roots": yeniler}
        metinler.append({"id": m["id"], "title": m["title"], "original": m["original"], "published": m["published"],
                         "new_word_limit": SINIR, "adaptations": uyarlamalar})
    if hatalar:
        raise SystemExit("Demo metinleri doğrulanamadı:\n  " + "\n  ".join(hatalar))
    yayinlanan = next((m for m in METINLER if m["published"]), None)
    ogrenciler = {ogr: {"known_word_count": o["known_word_count"], "words": _kelime_haritasi(ogr, yayinlanan)}
                  for ogr, o in OGRENCILER.items()}
    return {
        "not": "python -m ml.demo_metinleri ile üretildi; elle düzenleme. Metinler ve uyarlamalar elle yazıldı, "
               "Zeyrek ile doğrulandı (oran, yeni kelimeler, sorular). Öğrenci kelimeleri hepsi AUTSL kelimesi.",
        "students": ogrenciler,
        "texts": metinler,
    }


def main() -> None:
    if "--kontrol" in sys.argv:
        print("\n".join(kontrol()))
        return
    veri = uret()
    DOSYA.write_text(json.dumps(veri, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    sayi = {o: len(v["words"]) for o, v in veri["students"].items()}
    print(f"{len(veri['texts'])} metin, öğrenci kelimeleri {sayi} -> {DOSYA}", file=sys.stderr)


if __name__ == "__main__":
    main()
