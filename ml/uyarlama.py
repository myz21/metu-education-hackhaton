"""Metin uyarlama döngüsü (görev B5) ve soru üretimi (görev B6).

Döngü:
  1. LLM metni öğrencinin bildiği kelimelerle yeniden yazar, soruları üretir.
  2. Zeyrek ile her kelimenin kökü bulunur, yeni kelime oranı hesaplanır (B4).
  3. Oran sınırı aşıyorsa yeni kelimeler LLM'e söylenip tekrar yazdırılır (en fazla MAKS_DENEME).
  Ek Köprüsü: öğrencinin ek durumları verilirse çalışılan ek (Practicing) en az HEDEF_EK_TEKRAR kez geçmeli,
  kilitli eklerden (Locked) en fazla bir tür kullanılabilir; aşılırsa aynı döngüyle düzelttirilir.
  4. En iyi deneme döner. Sorular doğrulanır: şıklar AUTSL işaret listesinde olmalı (öğrenci
     işaretle cevap verebilsin), cevap şıklardan biri olmalı. Geçerli soru yoksa yedek soru üretilir.
"""

from __future__ import annotations

import csv
import hashlib
import math
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from . import llm
from .kok import (Kelime, _picto, analiz_et, ascii_kok, bilinen_kume, durak_kelimeler, temel_kelimeler, tr_lower,
                  yeni_oran)

ROOT = Path(__file__).resolve().parent.parent
PROMPT = Path(__file__).resolve().parent / "prompts" / "uyarlama_sistem.txt"
AUTSL_CSV = ROOT / "tid" / "data" / "SignList_ClassId_TR_EN.csv"
DEMO_METINLERI = ROOT / "data" / "seed" / "demo_texts.json"  # python -m ml.demo_metinleri
MAKS_DENEME = 3
HEDEF_EK_TEKRAR = 3
KILITLI_EK_TUR_SINIRI = 1


@dataclass
class EkDurumlari:
    """Öğrencinin ek durumları (backend StudentSuffixState): Mastered serbest, Practicing hedef, Locked kaçınılır."""
    mastered: list[str] = field(default_factory=list)
    practicing: list[str] = field(default_factory=list)
    locked: list[str] = field(default_factory=list)

    @property
    def hedef(self) -> str | None:
        return self.practicing[0] if self.practicing else None


def ek_sayimi(kelimeler: list[Kelime]) -> dict[str, dict]:
    """Ek kodu -> {"count", "words"}: metinde hangi ek kaç kez, hangi kelimelerde geçiyor."""
    sayim: dict[str, dict] = {}
    for k in kelimeler:
        for e in k.suffixes or []:
            if e.get("code"):
                s = sayim.setdefault(e["code"], {"count": 0, "words": []})
                s["count"] += 1
                s["words"].append(k.surface.strip(".,!?;:"))
    return sayim


def ek_kurallari_tamam(kelimeler: list[Kelime], durum: EkDurumlari | None) -> bool:
    if not durum:
        return True
    sayim = ek_sayimi(kelimeler)
    kilitli = {c for c in durum.locked if c in sayim}
    hedef_tamam = not durum.hedef or sayim.get(durum.hedef, {}).get("count", 0) >= HEDEF_EK_TEKRAR
    return len(kilitli) <= KILITLI_EK_TUR_SINIRI and hedef_tamam


def _ek_istemi(durum: EkDurumlari | None) -> str:
    if not durum:
        return ""
    from .ekler import envanter

    def ad(c: str) -> str:
        e = envanter().get(c)
        return f"{c} ({e['label']}, ör. -{e['allomorphs'][0]})" if e else c

    parcalar = ["", "", "Ek kuralları (öğrenci Türkçe ekleri basamak basamak öğreniyor):"]
    if durum.mastered:
        parcalar.append(f"- Serbest ekler (öğrenci biliyor): {', '.join(ad(c) for c in durum.mastered)}.")
    if durum.hedef:
        parcalar.append(f"- Hedef ek: {ad(durum.hedef)}. Metinde en az {HEDEF_EK_TEKRAR} kez geçsin.")
    if durum.locked:
        parcalar.append(f"- Kaçınılacak ekler (öğrenci henüz bilmiyor): {', '.join(ad(c) for c in durum.locked)}. "
                        f"Bunlardan en fazla {KILITLI_EK_TUR_SINIRI} türünü kullanabilirsin.")
    return "\n".join(parcalar)


@lru_cache(maxsize=1)
def isaretler() -> tuple[str, ...]:
    """Modelin tanıdığı 226 AUTSL işareti (ör. 'kitap', 'ogretmen', 'afiyet_olsun')."""
    with open(AUTSL_CSV, encoding="utf-8") as f:
        return tuple(r["TR"] for r in sorted(csv.DictReader(f), key=lambda r: int(r["ClassId"])))


@dataclass
class Deneme:
    metin: str
    kelimeler: list[Kelime]
    oran: float
    sorular_ham: list
    gecti: bool


@dataclass
class UyarlamaSonucu:
    kelimeler: list[Kelime]
    sorular: list[dict]
    oran: float
    gecti: bool
    deneme_sayisi: int
    yeni_kokler: list[str] = field(default_factory=list)
    ek_sayimi: dict[str, dict] = field(default_factory=dict)

    def sozlesme(self) -> dict:
        """Backend'in beklediği cevap (HttpMlService.AdaptResponse, snake_case)."""
        return {
            "words": [k.sozlesme() for k in self.kelimeler],
            "questions": self.sorular,
            "new_word_ratio": round(self.oran, 4),
            # Ek bilgi (backend okumaz, test ve hata ayıklama için)
            "passed_validation": self.gecti,
            "attempts": self.deneme_sayisi,
            "new_roots": self.yeni_kokler,
            # Ek Köprüsü: hangi ek kaç kez, hangi kelimelerde (okuma ekranı ve ek avı için)
            "suffix_counts": self.ek_sayimi,
        }


def _cumle_uzunlugu(bilinen_sayisi: int) -> int:
    return 6 if bilinen_sayisi < 200 else 9 if bilinen_sayisi < 350 else 12


def anahtar_kelimeler(metin: str, bilinen: frozenset[str], bilinen_sayisi: int) -> list[str]:
    """Orijinal metinde öğrencinin bilmediği, ana olay için gerekli isimler (ör. 'kütüphane').

    LLM bunları korumazsa oranı tutturmak için anlamı değiştiriyor (kütüphane -> okul). Bu yüzden
    önceden seçip "mutlaka kullan" diyoruz. Sıra: metinde ilk geçen isimler önce (genelde yer/nesne).
    """
    adet = 1 if bilinen_sayisi < 200 else 2
    yeni_isimler = [k for k in analiz_et(metin, bilinen) if k.is_new and k.tur == "Noun" and len(k.root) > 2]
    # Yedek sıra: resmi olan (somut) isimler önce, sonra metindeki sıra
    adaylar = list(dict.fromkeys(k.root for k in sorted(yeni_isimler, key=lambda k: k.pictogram_url is None)))
    if len(adaylar) <= adet:
        return adaylar
    try:
        cevap = llm.json_uret(
            "Türkçe bir okuma metninin ana olayını anlatmak için en gerekli kelimeleri seçiyorsun. "
            'Sadece JSON döndür: {"anahtarlar": ["..."]}',
            f"Metin:\n{metin}\n\nAdaylar (sadece bunlardan seç): {', '.join(adaylar)}\n"
            f"Ana olayı (kim, nereye, ne yaptı) anlatmak için en gerekli {adet} kelimeyi seç. "
            f"Zaman ifadelerini (hafta sonu gibi) seçme; yer ve nesneleri tercih et.",
            sicaklik=0,
        )
        secilen = [a for a in cevap.get("anahtarlar", []) if a in adaylar][:adet]
        if secilen:
            return secilen
    except llm.LlmHatasi:
        pass
    return adaylar[:adet]


def _min_kelime(yeni_anahtar_sayisi: int, sinir: float) -> int:
    """Yeni anahtar kelimeler sınırı aşmasın diye metnin en az uzunluğu (ör. 2 yeni anahtar, %10 -> 22 kelime)."""
    return math.ceil(max(1, yeni_anahtar_sayisi) / sinir) + 2


def hedef_kokleri(hedefler: list[str] | None) -> list[str]:
    """Öğretmenin hedef kelimelerini (kök ya da çekimli: 'kütüphaneye') köke çevirir."""
    kokler = []
    for h in hedefler or []:
        kelimeler = analiz_et(h.strip(), frozenset()) if h.strip() else []
        if kelimeler:
            kokler.append(kelimeler[0].root)
    return list(dict.fromkeys(kokler))


def _istemler(metin: str, bilinen_kokler: list[str], bilinen_sayisi: int, sinir: float,
              anahtarlar: list[str], min_kelime: int) -> tuple[str, str]:
    sistem = PROMPT.read_text(encoding="utf-8").format(
        cumle_uzunlugu=_cumle_uzunlugu(bilinen_sayisi), soru_sayisi=2, min_kelime=min_kelime)
    durak = durak_kelimeler()
    bilinen = [k for k in dict.fromkeys([*bilinen_kokler, *temel_kelimeler()[:bilinen_sayisi]]) if k not in durak]
    istem = (
        f"Öğrencinin bildiği kelime sayısı: {bilinen_sayisi}\n"
        f"Yeni kelime oranı sınırı: %{sinir * 100:.0f}\n\n"
        f"Anahtar kelimeler (mutlaka kullan, her biri en fazla 2 kez; öğretmenin hedefleri ve ana olay için "
        f"gereken yeni kelimeler): {', '.join(anahtarlar) or 'yok'}\n\n"
        f"Bilinen kelimeler (kök hâli): {', '.join(bilinen)}\n\n"
        f"İşaret listesi (soru seçenekleri sadece bunlardan): {', '.join(isaretler())}\n\n"
        f"Uyarlanacak metin:\n{metin}"
    )
    return sistem, istem


def _geri_bildirim(d: Deneme, sinir: float, anahtarlar: list[str], min_kelime: int,
                   ek_durumu: EkDurumlari | None = None) -> str:
    yeniler = list(dict.fromkeys(k.root for k in d.kelimeler if k.is_new))
    degistir = [k for k in yeniler if k not in anahtarlar]
    metin_kokleri = {k.root for k in d.kelimeler}
    eksik = [a for a in anahtarlar if a not in metin_kokleri]
    toplam = len(d.kelimeler)
    izin = max(1, math.floor(toplam * sinir))
    parcalar = [
        f"\n\nÖnceki denemen:\n{d.metin}\n\n"
        f"Bu metinde {toplam} kelime var ve {sum(k.is_new for k in d.kelimeler)} tanesi öğrenci için yeni "
        f"(oran %{d.oran * 100:.0f}, sınır %{sinir * 100:.0f}). Bu uzunlukta en fazla {izin} yeni kelime geçebilir; "
        f"tekrarlar da sayılır."
    ]
    if degistir:
        parcalar.append(f"Bunları bilinen kelimelerle değiştir ya da çıkar: {', '.join(degistir)}.")
    if anahtarlar:
        parcalar.append(f"Anahtar kelimeleri koru: {', '.join(anahtarlar)} (her biri en fazla 2 kez).")
    if eksik:
        parcalar.append(f"Şu anahtar kelimeler metinde yok, ekle: {', '.join(eksik)}.")
    if toplam < min_kelime:
        parcalar.append(f"Metni uzat: en az {min_kelime} kelime olsun.")
    if ek_durumu:
        sayim = ek_sayimi(d.kelimeler)
        kilitli = [c for c in ek_durumu.locked if c in sayim]
        if len(kilitli) > KILITLI_EK_TUR_SINIRI:
            ornek = "; ".join(f"{c}: {', '.join(sayim[c]['words'][:3])}" for c in kilitli)
            parcalar.append(f"Kaçınılacak eklerden {len(kilitli)} tür kullandın ({ornek}). En fazla "
                            f"{KILITLI_EK_TUR_SINIRI} tür kalsın; o kelimeleri eksiz ya da başka biçimde yaz.")
        hedef = ek_durumu.hedef
        if hedef and sayim.get(hedef, {}).get("count", 0) < HEDEF_EK_TEKRAR:
            parcalar.append(f"Hedef ek {hedef} sadece {sayim.get(hedef, {}).get('count', 0)} kez geçiyor; en az "
                            f"{HEDEF_EK_TEKRAR} kez geçsin.")
    parcalar.append("Türkçe karakter kullan, cümleler doğal olsun. Bilinen kelimelerle ek kısa cümleler oranı "
                    "düşürür. Aynı JSON biçimiyle tekrar yaz.")
    return "\n".join(parcalar)


@lru_cache(maxsize=1)
def _demo_metinleri() -> dict:
    import json

    return json.loads(DEMO_METINLERI.read_text(encoding="utf-8")) if DEMO_METINLERI.exists() else {"texts": []}


def hazir_uyarlama(metin: str, bilinen_kokler: list[str] | None, bilinen_sayisi: int) -> UyarlamaSonucu | None:
    """Demo metinlerinden biriyse (data/seed/demo_texts.json) elle yazılmış uyarlamayı döndürür, LLM çağrılmaz.

    Öğrencinin seviyesine en yakın uyarlama seçilir (Ali 150, Mert 250, Ece 400) ve öğrencinin gerçek bildiği
    kelimelerle yeniden analiz edilir: oran, yeni kelimeler, ekler ve işaret adları canlı hesaplanır.
    """
    veri = _demo_metinleri()
    hedef = _sade(metin)
    bulunan = next((m for m in veri["texts"] if _sade(m["original"]) == hedef), None)
    if not bulunan:
        return None
    seviyeler = {o: s["known_word_count"] for o, s in veri["students"].items() if o in bulunan["adaptations"]}
    ogrenci = min(seviyeler, key=lambda o: abs(seviyeler[o] - bilinen_sayisi))
    u = bulunan["adaptations"][ogrenci]
    kelimeler = analiz_et(u["text"], bilinen_kume(bilinen_kokler, bilinen_sayisi))
    oran = yeni_oran(kelimeler)
    return UyarlamaSonucu(
        kelimeler=kelimeler,
        sorular=u["questions"],
        oran=oran,
        gecti=True,
        deneme_sayisi=0,  # LLM'e gidilmedi
        yeni_kokler=list(dict.fromkeys(k.root for k in kelimeler if k.is_new)),
        ek_sayimi=ek_sayimi(kelimeler),
    )


def uyarla(metin: str, bilinen_kokler: list[str] | None, sinir: float,
           bilinen_sayisi: int | None = None, hedefler: list[str] | None = None,
           ek_durumu: EkDurumlari | None = None) -> UyarlamaSonucu:
    """`hedefler`: öğretmenin metinde geçmesini istediği kelimeler (backend target_words, ör. zorlanılan kelimeler)."""
    bilinen_sayisi = bilinen_sayisi if bilinen_sayisi is not None else 150
    if hazir := hazir_uyarlama(metin, bilinen_kokler, bilinen_sayisi):
        return hazir
    bilinen = bilinen_kume(bilinen_kokler, bilinen_sayisi)
    hedef = hedef_kokleri(hedefler)
    anahtarlar = list(dict.fromkeys([*hedef, *anahtar_kelimeler(metin, bilinen, bilinen_sayisi)]))
    min_kelime = _min_kelime(sum(a not in bilinen for a in anahtarlar), sinir)
    sistem, istem = _istemler(metin, list(bilinen_kokler or []), bilinen_sayisi, sinir, anahtarlar, min_kelime)
    istem += _ek_istemi(ek_durumu)

    denemeler: list[Deneme] = []
    ek = ""
    for _ in range(MAKS_DENEME):
        cevap = llm.json_uret(sistem, istem + ek)
        yazilan = str(cevap.get("metin", "")).strip()
        if not yazilan:
            continue
        kelimeler = analiz_et(yazilan, bilinen)
        oran = yeni_oran(kelimeler)
        kokler = {k.root for k in kelimeler}
        anahtar_tamam = all(a in kokler for a in anahtarlar)  # anlam korunmuş mu (kütüphane okul olmamış)
        d = Deneme(yazilan, kelimeler, oran, cevap.get("sorular") or [],
                   oran <= sinir + 1e-9 and anahtar_tamam and ek_kurallari_tamam(kelimeler, ek_durumu))
        denemeler.append(d)
        if d.gecti:
            break
        ek = _geri_bildirim(d, sinir, anahtarlar, min_kelime, ek_durumu)

    if not denemeler:
        raise llm.LlmHatasi("LLM uyarlanmış metin döndürmedi.")
    # Geçen yoksa: önce anahtar kelimeleri koruyanlar, sonra en düşük oran
    en_iyi = next((d for d in denemeler if d.gecti), None) or min(
        denemeler, key=lambda d: (not all(a in {k.root for k in d.kelimeler} for a in anahtarlar),
                                  not ek_kurallari_tamam(d.kelimeler, ek_durumu), d.oran))
    sorular = sorulari_dogrula(en_iyi.sorular_ham, en_iyi.kelimeler, en_iyi.metin)
    if not sorular:
        sorular = sorulari_dogrula(_soru_uret(en_iyi.metin, en_iyi.kelimeler), en_iyi.kelimeler, en_iyi.metin)
    if not sorular:
        sorular = _yedek_soru(en_iyi.kelimeler)
    return UyarlamaSonucu(
        kelimeler=en_iyi.kelimeler,
        sorular=sorular,
        oran=en_iyi.oran,
        gecti=en_iyi.gecti,
        deneme_sayisi=len(denemeler),
        yeni_kokler=list(dict.fromkeys(k.root for k in en_iyi.kelimeler if k.is_new)),
        ek_sayimi=ek_sayimi(en_iyi.kelimeler),
    )


# --------------------------------------------------------------------------- #
# Sorular (B6)
# --------------------------------------------------------------------------- #
# Yedek sorunun çeldiricileri: somut, resimle gösterilebilir AUTSL işaretleri
SOMUT_ISARETLER = ["kitap", "kalem", "ev", "okul", "araba", "masa", "top", "kedi", "kopek", "elma", "ekmek",
                   "su", "telefon", "anne", "baba", "doktor", "ogretmen", "aile", "arkadas", "hastane", "pazar"]


@lru_cache(maxsize=1)
def _turkce_yazim() -> dict[str, str]:
    """AUTSL adı -> Türkçe yazım (kapi -> kapı), kelime listelerinden."""
    return {ascii_kok(k): k for k in [*temel_kelimeler(), *durak_kelimeler()]}


def _etiket(isaret: str, llm_etiketi: str | None) -> str:
    if llm_etiketi and ascii_kok(llm_etiketi).replace(" ", "_") == isaret:
        return llm_etiketi.strip()
    return _turkce_yazim().get(isaret, isaret.replace("_", " "))


def _secenek(isaret: str, etiket: str | None) -> dict:
    return {"sign": isaret, "label": _etiket(isaret, etiket), "pictogram_url": _picto(isaret)}


def _metindeki_isaretler(kelimeler: list[Kelime]) -> dict[str, str]:
    """Metinde geçen ve işaretle cevaplanabilen kelimeler: AUTSL adı -> metindeki kök."""
    gecerli = set(isaretler())
    return {ascii_kok(k.root): k.root for k in kelimeler if not k.ozel_isim and ascii_kok(k.root) in gecerli}


def _soru_uret(metin: str, kelimeler: list[Kelime]) -> list:
    """İlk cevaptaki sorular geçersizse: cevap adaylarını açıkça verip sadece soru ürettir."""
    adaylar = _metindeki_isaretler(kelimeler)
    if not adaylar:
        return []
    try:
        cevap = llm.json_uret(
            "İşitme engelli çocuklar için okuduğunu anlama soruları yazıyorsun. Sorular kısa, somut ve Türkçe "
            'karakterlerle yazılsın. Sadece JSON döndür: {"sorular": [{"soru": "...", "secenekler": '
            '[{"isaret": "...", "etiket": "..."}], "cevap": "...", "hedef_kok": "...", "kanit": "..."}]}',
            f"Metin:\n{metin}\n\n"
            f"Doğru cevap SADECE şunlardan biri olabilir (metinde geçiyorlar): {', '.join(adaylar)}\n"
            f"Çeldiriciler şu işaret listesinden, somut ve metinde olmayan kelimeler olsun: {', '.join(isaretler())}\n"
            f"En fazla 2 soru yaz, her birinde 4 seçenek. 'isaret' alanı listedeki yazımla, 'etiket' Türkçe yazımla. "
            f"'kanit' soruyu cevaplayan cümle olsun, metinden aynen; hem cevabı hem sorudaki fiili içermeli.",
            sicaklik=0.2,
        )
        return cevap.get("sorular") or []
    except llm.LlmHatasi:
        return []


def _sade(s: str) -> str:
    return " ".join(re.sub(r"[^\w\s]", " ", tr_lower(s)).split())


def _kanit_tutarli(soru: str, kanit: str, cevap: str, metin: str) -> bool:
    """Kanıt cümlesi metinde aynen geçmeli, cevabı ve sorudaki fiil(ler)i içermeli.

    "Ayşe nereye gitti?" -> cevap ev, kanıt "Eve geldi." : fiil (git) kanıtta yok -> reddedilir.
    """
    if not kanit or _sade(kanit) not in _sade(metin):
        return False
    bos: frozenset[str] = frozenset()
    kanit_k = analiz_et(kanit, bos)
    if cevap not in {ascii_kok(k.root) for k in kanit_k}:
        return False
    kanit_fiiller = {k.root for k in kanit_k if k.tur == "Verb"}
    soru_fiiller = {k.root for k in analiz_et(soru, bos) if k.tur == "Verb"}
    return soru_fiiller <= kanit_fiiller


def sorulari_dogrula(ham: list, kelimeler: list[Kelime], metin: str | None = None) -> list[dict]:
    """Geçerli soru: 4 farklı AUTSL şıkkı, cevap şıklardan biri VE metinde geçen bir kelime,
    `metin` verildiyse kanıt cümlesi tutarlı.

    LLM cevabı işaret listesinde olmayan bir şeyi sorunca (ör. "nereye gitti?" -> kütüphane) yanlış
    bir şıkkı doğru diye işaretliyor; öğrenci doğru bilse bile yanlış sayılırdı. Bu kurallar onu eler.
    """
    gecerli_isaret = set(isaretler())
    metindekiler = _metindeki_isaretler(kelimeler)
    sorular: list[dict] = []
    for s in ham if isinstance(ham, list) else []:
        if not isinstance(s, dict):
            continue
        secenekler, gorulen = [], set()
        for o in s.get("secenekler") or []:
            isaret = ascii_kok(str(o.get("isaret", ""))).replace(" ", "_") if isinstance(o, dict) else ""
            if isaret in gecerli_isaret and isaret not in gorulen:
                gorulen.add(isaret)
                secenekler.append(_secenek(isaret, o.get("etiket")))
        cevap = ascii_kok(str(s.get("cevap", ""))).replace(" ", "_")
        if (len(secenekler) != 4 or cevap not in gorulen or cevap not in metindekiler
                or not str(s.get("soru", "")).strip()):
            continue
        # Çeldirici de metinde geçiyorsa soru belirsizdir (iki doğru cevap olabilir)
        if any(o["sign"] in metindekiler and o["sign"] != cevap for o in secenekler):
            continue
        if metin is not None and not _kanit_tutarli(str(s["soru"]), str(s.get("kanit", "")), cevap, metin):
            continue
        sorular.append({
            "id": f"q{len(sorular) + 1}",
            "text": str(s["soru"]).strip(),
            "options": secenekler,
            "answer": cevap,
            "target_root": metindekiler[cevap],
        })
    return sorular


def _yedek_soru(kelimeler: list[Kelime]) -> list[dict]:
    """LLM geçerli soru üretemezse: metinde geçen bir işaret kelimesiyle "Metinde hangisi var?" sorusu."""
    metindekiler = _metindeki_isaretler(kelimeler)
    if not metindekiler:
        return []
    cevap, hedef_kok = next(iter(metindekiler.items()))
    gecerli = set(isaretler())
    adaylar = [i for i in SOMUT_ISARETLER if i in gecerli and i not in metindekiler]
    # Kararlı seçim: aynı metin için hep aynı çeldiriciler
    tohum = int(hashlib.sha256(cevap.encode()).hexdigest(), 16)
    bas = tohum % len(adaylar)
    celdiriciler = (adaylar[bas:] + adaylar[:bas])[:3]  # birbirinden farklı 3 çeldirici
    secenekler = [_secenek(i, None) for i in [cevap, *celdiriciler]]
    secenekler = secenekler[tohum % 4:] + secenekler[: tohum % 4]  # cevap hep ilk sırada olmasın
    return [{
        "id": "q1",
        "text": "Metinde hangisi var?",
        "options": secenekler,
        "answer": cevap,
        "target_root": hedef_kok,
    }]
