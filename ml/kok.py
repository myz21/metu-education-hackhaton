"""Türkçe kök analizi (görev B4). Zeyrek ile her kelimenin kökünü, ekini ve ekin anlamını bulur.

Kök biçimi A'nın veri modeliyle aynı (backend DemoContent/DemoSeed):
  - fiiller mastarsız: "gitti" -> "git", "aldı" -> "al"
  - sözlükleşmiş türemiş kelimeler kendi kökü: "görevliden" -> "görevli", "kitaplığa" -> "kitaplık"
  - küçük harf (Türkçe kurallarıyla), şapkasız: "metîn" -> "metin"
  - özel isimler: "Ayşe'nin" -> kök "ayşe", özel isim, hiçbir zaman "yeni" sayılmaz

Bir kelimenin "yeni" olup olmadığı: kökü öğrencinin bilinen kökleri, temel kelime listesinin ilk N'i
(N = öğrencinin bildiği kelime sayısı) ve durak kelimeler (ve, bir, bu...) dışındaysa yeni.
"""

from __future__ import annotations

import logging
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
PICTO_DIR = Path(__file__).resolve().parent.parent / "frontend" / "public" / "pictograms"

# Kökün parçası sayılan (sözlükleşmiş kelime üreten) türetme ekleri.
# Rel (-ki), Ly (-ce), Zero gibi ekler kökü değiştirmez.
SOZLUK_TURETME = {"With", "Without", "Ness", "Agt", "Related", "FitFor", "Dim", "JustLike"}

# Ek anlamları (öğrenciye kelime kartında gösterilir). Öncelik sırasıyla en fazla iki anlam.
EK_ANLAMI = [
    ("Dat", "bir yere doğru"),
    ("Loc", "bir yerde"),
    ("Abl", "bir yerden"),
    ("Ins", "onunla birlikte"),
    ("Gen", "birinin"),
    ("Past", "geçmişte oldu"),
    ("Narr", "geçmişte olmuş"),
    ("Prog1", "şu anda oluyor"),
    ("Fut", "gelecekte olacak"),
    ("Neg", "olmuyor"),
    ("A3pl", "birden çok"),
    ("Acc", "onu"),
]

SERT = {"ğ": "k", "b": "p", "c": "ç", "d": "t"}  # kitaplığ -> kitaplık


def tr_lower(s: str) -> str:
    return s.replace("I", "ı").replace("İ", "i").lower()


def sapkasiz(s: str) -> str:
    return s.replace("â", "a").replace("î", "i").replace("û", "u").replace("Â", "A").replace("Î", "İ").replace("Û", "U")


def ascii_kok(s: str) -> str:
    """Pictogram ve AUTSL adları için: kütüphane -> kutuphane, öğretmen -> ogretmen."""
    s = tr_lower(s).replace("ı", "i")
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()


def normalize_kok(kok: str) -> str:
    """Dışarıdan gelen kökleri aynı biçime getirir (ör. 'Gitmek' -> 'git')."""
    k = sapkasiz(tr_lower(kok.strip()))
    if len(k) > 4 and (k.endswith("mek") or k.endswith("mak")):
        k = k[:-3]
    return k


def _liste(dosya: str) -> list[str]:
    satirlar = (DATA / dosya).read_text(encoding="utf-8").splitlines()
    kelimeler: list[str] = []
    for s in satirlar:
        s = s.split("#", 1)[0].strip()
        if s:
            # Liste zaten kök biçiminde: mastar kısaltması yapılmaz ("ekmek" "ek" olmasın, "yemek" "ye" olmasın)
            kelimeler.extend(sapkasiz(tr_lower(k)) for k in s.split())
    return list(dict.fromkeys(kelimeler))


@lru_cache(maxsize=1)
def durak_kelimeler() -> frozenset[str]:
    return frozenset(_liste("durak_kelimeler.txt"))


@lru_cache(maxsize=1)
def temel_kelimeler() -> tuple[str, ...]:
    """Sıklık sırasına göre temel kelimeler (en yaygın başta)."""
    return tuple(_liste("temel_kelimeler.txt"))


def bilinen_kume(bilinen_kokler: list[str] | None, bilinen_sayisi: int | None) -> frozenset[str]:
    """Öğrencinin bildiği kabul edilen kökler: kendi listesi + temel listenin ilk N'i + durak kelimeler."""
    n = bilinen_sayisi if bilinen_sayisi is not None else VARSAYILAN_BILINEN_SAYISI
    temel = temel_kelimeler()[: max(0, n)]
    return frozenset({normalize_kok(k) for k in bilinen_kokler or []} | set(temel) | durak_kelimeler())


# Backend bilinen kelime sayısını göndermezse (HttpMlService şu an göndermiyor) varsayılan.
VARSAYILAN_BILINEN_SAYISI = 150


@lru_cache(maxsize=1)
def _analizci():
    logging.getLogger("zeyrek").setLevel(logging.ERROR)
    import zeyrek

    return zeyrek.MorphAnalyzer()


def isin() -> None:
    """Zeyrek'i yükler ve ilk analizin gecikmesini (~0,5 sn) servis açılırken öder."""
    _analizci().analyze("kitaplar")


@dataclass
class Kelime:
    surface: str          # metindeki hâli, noktalamasıyla: "kütüphaneye."
    root: str             # "kütüphane"
    is_new: bool
    suffix: str | None = None          # "-ye"
    suffix_meaning: str | None = None  # "bir yere doğru"
    pictogram_url: str | None = None
    ozel_isim: bool = False
    tur: str | None = None  # Zeyrek'in sözcük türü: Noun, Verb, Adj... (sözleşmede yok)
    sign_video_url: str | None = None  # Bakanlığın TİD Sözlüğü'ndeki video (ml/tid_sozluk.py)
    suffixes: list[dict] | None = None  # Ek Köprüsü: [{surface, tag, code, start, end}] (ml/ekler.py)
    sign: str | None = None  # tanıma modelinin (AUTSL, 226 işaret) bu kelime için işaret adı; yoksa None

    def sozlesme(self) -> dict:
        """Backend'in Word kaydı (snake_case)."""
        return {
            "surface": self.surface,
            "root": self.root,
            "is_new": self.is_new,
            "suffix": self.suffix,
            "suffix_meaning": self.suffix_meaning,
            "pictogram_url": self.pictogram_url,
            "sign_video_url": self.sign_video_url,
            "suffixes": self.suffixes or [],
            "sign": self.sign,
        }


@dataclass
class _Cozum:
    kok: str
    kok_uzunlugu: int  # kelimenin başındaki kök kısmının harf sayısı (ek buradan sonra başlar)
    etiketler: list[str]
    ozel: bool
    turetme_sayisi: int
    tur: str = ""


_FORMAT = re.compile(r"^\[(?P<lemma>[^:\]]+):(?P<pos>[^\]]+)\]\s+(?P<govde>.+)$")


def _coz(formatted: str, kelime_kucuk: str) -> _Cozum | None:
    """Zeyrek'in "[görev:Noun] görev:Noun+A3sg|li:With→Adj|Zero→Noun+A3sg+den:Abl" çıktısını çözer."""
    m = _FORMAT.match(formatted)
    if not m:
        return None
    lemma, pos, govde = m["lemma"], m["pos"], m["govde"]
    gruplar = govde.split("|")
    ilk = gruplar[0].split("+")
    gövde_yuzey = ilk[0].split(":")[0]
    kok_yuzey = gövde_yuzey
    etiketler = [p.split(":")[-1] for p in ilk[1:]]
    turetme = 0
    sozlukte = True  # türetme zinciri hâlâ kökün parçası mı
    for g in gruplar[1:]:
        parcalar = g.split("+")
        bas = parcalar[0]  # "li:With→Adj" ya da "Zero→Noun"
        yuzey, _, etiket = bas.partition(":")
        etiket = etiket.split("→")[0] if etiket else yuzey.split("→")[0]
        if sozlukte and etiket in SOZLUK_TURETME and ":" in bas:
            kok_yuzey += yuzey
            turetme += 1
        else:
            sozlukte = sozlukte and etiket == "Zero"
            etiketler.append(etiket)
        etiketler += [p.split(":")[-1] for p in parcalar[1:]]

    if turetme:
        kok = sapkasiz(tr_lower(kok_yuzey))
        if kok[-1] in SERT:  # kitaplığ -> kitaplık
            kok = kok[:-1] + SERT[kok[-1]]
    else:
        kok = normalize_kok(lemma) if pos.startswith("Verb") else sapkasiz(tr_lower(lemma))
    tur = "Noun" if turetme and gruplar[-1].split("+")[0].endswith("Noun") else pos.split(",")[0]
    return _Cozum(kok, len(kok_yuzey), etiketler, ",Prop" in pos, turetme, tur)


def _ek_anlami(etiketler: list[str]) -> str | None:
    anlamlar = [a for e, a in EK_ANLAMI if e in etiketler][:2]
    return ", ".join(anlamlar) or None


def _picto(kok: str) -> str | None:
    """Önce frontend/public/pictograms/ (elle seçilmiş), yoksa ARASAAC eşlemesi (ml/data/arasaac.json)."""
    from .arasaac import picto_url  # döngüsel import olmasın diye

    ad = ascii_kok(kok)
    return f"/pictograms/{ad}.png" if (PICTO_DIR / f"{ad}.png").exists() else picto_url(kok)


_NOKTALAMA = re.compile(r"^(?P<on>[^\w']*)(?P<cekirdek>[\w'’]*?)(?P<son>[^\w]*)$", re.UNICODE)


def analiz_et(metin: str, bilinen: frozenset[str]) -> list[Kelime]:
    """Metni kelimelere ayırır (boşluktan, noktalama kelimede kalır) ve her birini analiz eder."""
    sonuc: list[Kelime] = []
    cumle_basi = True
    for token in metin.split():
        m = _NOKTALAMA.match(token)
        cekirdek = (m["cekirdek"] if m else token).replace("’", "'")
        if not cekirdek or not any(ch.isalpha() for ch in cekirdek):
            # sayı ya da sadece noktalama: yeni sayılmaz
            sonuc.append(Kelime(token, cekirdek or token, False))
            cumle_basi = cumle_basi or token[-1:] in ".!?"
            continue
        k = _kelime(token, cekirdek, bilinen, cumle_basi)
        k.sign = None if k.ozel_isim else isaret_adi(k.root)
        sonuc.append(k)
        cumle_basi = token[-1] in ".!?…"
    return sonuc


def _kelime(token: str, cekirdek: str, bilinen: frozenset[str], cumle_basi: bool) -> Kelime:
    buyuk = cekirdek[0].isupper()
    kesme = "'" in cekirdek
    ozel_ipucu = buyuk and (kesme or not cumle_basi)  # "Ayşe'nin" ya da cümle ortasında büyük harf
    kucuk = tr_lower(cekirdek)

    cozumler = [c for c in (_coz(p.formatted, kucuk) for p in _parse(cekirdek)) if c]
    if not cozumler:
        kok = tr_lower(cekirdek.split("'")[0])
        ek = cekirdek.split("'", 1)[1] if kesme else None
        ozel = buyuk and (kesme or not cumle_basi or kok not in bilinen)
        return Kelime(token, kok, not ozel and kok not in bilinen, f"-{ek}" if ek else None, ozel_isim=ozel,
                      sign_video_url=None if ozel else _isaret_videosu(kok), suffixes=_ekler(cekirdek, kok))

    def puan(c: _Cozum):
        return (
            c.kok in bilinen,           # öğrencinin bildiği çözümü tercih et
            c.ozel == ozel_ipucu,       # büyük harf ipucuyla uyumlu
            -c.turetme_sayisi,          # daha sade çözüm
        )

    en_iyi = max(cozumler, key=puan)  # max, eşitlikte ilk (Zeyrek'in sıralaması) kalır
    ozel = en_iyi.ozel and (ozel_ipucu or (buyuk and en_iyi.kok not in bilinen))
    ek_yuzey = kucuk[en_iyi.kok_uzunlugu:].lstrip("'")
    return Kelime(
        surface=token,
        root=en_iyi.kok,
        is_new=not ozel and en_iyi.kok not in bilinen,
        suffix=f"-{ek_yuzey}" if ek_yuzey else None,
        suffix_meaning=_ek_anlami(en_iyi.etiketler) if ek_yuzey else None,
        pictogram_url=None if ozel else _picto(en_iyi.kok),
        ozel_isim=ozel,
        tur=en_iyi.tur,
        sign_video_url=None if ozel else _isaret_videosu(en_iyi.kok),
        suffixes=_ekler(cekirdek, en_iyi.kok),
    )


def _ekler(cekirdek: str, kok: str) -> list[dict]:
    """Ek Köprüsü için ek dizisi; kök analiziyle aynı köke sahip çözüm seçilir."""
    from .ekler import cozumler, ek_dizisi  # ekler kok'u içe aktarıyor; döngü olmasın diye burada

    if "'" in cekirdek:
        return [e.sozlesme() for e in ek_dizisi(cekirdek).ekler]
    es = next((a for a in cozumler(cekirdek) if a.kok == kok), None)
    return [e.sozlesme() for e in es.ekler] if es else []


AUTSL_CSV = Path(__file__).resolve().parent.parent / "tid" / "data" / "SignList_ClassId_TR_EN.csv"


@lru_cache(maxsize=1)
def _autsl() -> frozenset[str]:
    import csv

    with open(AUTSL_CSV, encoding="utf-8") as f:
        return frozenset(r["TR"] for r in csv.DictReader(f))


def isaret_adi(kok: str) -> str | None:
    """Kökün tanıma modelindeki (AUTSL) işaret adı: "öğretmen" -> "ogretmen", fiilde mastar: "bak" -> "bakmak".

    Durak kelimeler (var, yok, ben, nasıl...) AUTSL'de olsa da pratik edilmez: None. Pratik ve oyun ekranı
    sadece işaret adı olan kelimeleri gösterir (model diğerlerini tanıyamaz).
    """
    if not kok or kok in durak_kelimeler():
        return None
    a = ascii_kok(kok).replace(" ", "_")
    for ad in (a, a + "mek", a + "mak"):
        if ad in _autsl():
            return ad
    return None


def _isaret_videosu(kok: str) -> str | None:
    """Durak kelimelere (ve, bir, o, on...) video verilmez: işe yaramaz ve yanlış anlam riski var
    ("ona" bazen "on" köküyle çözülüyor, sözlükte "on" = 10 sayısı)."""
    from .tid_sozluk import video_url  # tid_sozluk kok'u içe aktarıyor; döngü olmasın diye burada

    return None if kok in durak_kelimeler() else video_url(kok)


@lru_cache(maxsize=20000)
def _parse_cache(kelime: str):
    sonuc = _analizci().analyze(kelime)
    return tuple(sonuc[0]) if sonuc else ()


def _parse(kelime: str):
    return _parse_cache(kelime)


def yeni_oran(kelimeler: list[Kelime]) -> float:
    """Backend'deki Adaptation.NewWordRatio ile aynı tanım: yeni kelime / tüm kelime."""
    return sum(k.is_new for k in kelimeler) / len(kelimeler) if kelimeler else 0.0
