"""Ek Köprüsü morfoloji katmanı: ek analizi, varyant üretici, çeldirici, hata sınıflandırıcı.

Ek envanteri `data/seed/suffixes.json` dosyasında (backend ile ortak). Zeyrek etiketi -> bizim ek kodu
eşlemesi oradaki `morphTags` alanından okunur.

- ek_dizisi("kütüphaneye") -> kök "kütüphane", ekler [{surface "ye", tag "Dat", code "DAT", start 9, end 11}]
- uret("kitap", ["ACC"]) -> "kitabı". Kural tabanlı üretilir, Zeyrek ile doğrulanır; doğrulanmayan biçim
  doğru cevap olarak kullanılmaz (None döner).
- celdiriciler("hasta", "DAT") -> işlev: hastada, hastadan (contrastSet); biçim: hastaa, hastaye
- siniflandir("kütüphaneye", "kütüphanede") -> yuva bazında WRONG_FUNCTION ...
Plan: docs/ek-koprusu-plan.md
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from .kok import _FORMAT, _parse, normalize_kok, sapkasiz, tr_lower

ENVANTER = Path(__file__).resolve().parent.parent / "data" / "seed" / "suffixes.json"

KALIN, INCE = set("aıou"), set("eiöü")
UNLU = KALIN | INCE
YUVARLAK = set("oöuü")
SERT_UNSUZ = set("fstkçşhp")  # "fıstıkçı şahap": -de/-di -> -te/-ti
YUMUSAMA = {"p": "b", "ç": "c", "t": "d", "k": "ğ"}

# Bir kelimede her yuvada en fazla bir ek olur; hizalama bu yuvalara göre yapılır.
YUVA = {"PL": "sayi", "P1SG": "iyelik", "DAT": "hal", "LOC": "hal", "ABL": "hal", "ACC": "hal",
        "NEG": "olumsuz", "PAST": "zaman", "PROG": "zaman", "FUT": "zaman", "Q": "soru"}
FIIL_EKLERI = {"NEG", "PAST", "PROG", "FUT"}

CORRECT, OMISSION, WRONG_FUNCTION, WRONG_FORM, EXTRA = "CORRECT", "OMISSION", "WRONG_FUNCTION", "WRONG_FORM", "EXTRA"
ROOT_MISMATCH = "ROOT_MISMATCH"


# --- envanter ------------------------------------------------------------------------------------

@lru_cache(maxsize=1)
def envanter() -> dict[str, dict]:
    veri = json.loads(ENVANTER.read_text(encoding="utf-8"))
    return {e["code"]: e for e in veri["suffixes"]}


@lru_cache(maxsize=1)
def _etiket_kodu() -> dict[str, str]:
    return {etiket: kod for kod, e in envanter().items() for etiket in e["morphTags"]}


def kod(etiket: str) -> str | None:
    """Zeyrek etiketi -> ek kodu ("Dat" -> "DAT"); envanterde yoksa None."""
    return _etiket_kodu().get(etiket)


# --- ek analizi ----------------------------------------------------------------------------------

@dataclass
class Ek:
    surface: str
    tag: str
    code: str | None
    start: int
    end: int

    def sozlesme(self) -> dict:
        return {"surface": self.surface, "tag": self.tag, "code": self.code, "start": self.start, "end": self.end}


@dataclass
class EkAnalizi:
    kelime: str
    kok: str
    ekler: list[Ek] = field(default_factory=list)
    tur: str = ""
    cozuldu: bool = True

    @property
    def kodlar(self) -> list[str]:
        return [e.code for e in self.ekler if e.code]

    def sozlesme(self) -> dict:
        return {"word": self.kelime, "root": self.kok, "suffixes": [e.sozlesme() for e in self.ekler]}


def _morfemler(formatted: str) -> tuple[str, str, str, list[tuple[str, str]]] | None:
    """'[kitap:Noun] kitab:Noun+A3sg+ı:Acc' -> (lemma, tür, gövde yüzeyi, [("", "A3sg"), ("ı", "Acc")])"""
    m = _FORMAT.match(formatted)
    if not m:
        return None
    morfemler: list[tuple[str, str]] = []
    gruplar = m["govde"].split("|")
    ilk = gruplar[0].split("+")
    govde = ilk[0].split(":")[0]
    parcalar = ilk[1:] + [p for g in gruplar[1:] for p in g.split("+")]
    for p in parcalar:
        yuzey, _, etiket = p.partition(":")
        if not etiket:  # "A3sg" ya da "Zero→Noun": yüzeysiz
            yuzey, etiket = "", yuzey
        morfemler.append((yuzey, etiket.split("→")[0]))
    return m["lemma"], m["pos"], govde, morfemler


def _kok_bicimi(lemma: str, pos: str) -> str:
    return normalize_kok(lemma) if pos.startswith("Verb") else sapkasiz(tr_lower(lemma))


def _analiz_et(kucuk: str, formatted: str) -> EkAnalizi | None:
    m = _morfemler(formatted)
    if not m:
        return None
    lemma, pos, govde, morfemler = m
    kok = _kok_bicimi(lemma, pos)
    if pos.startswith("Ques"):  # "mi" ayrı kelime: tamamı soru eki
        return EkAnalizi(kucuk, "", [Ek(kucuk, "Ques", kod("Ques"), 0, len(kucuk))], "Ques")
    govde = tr_lower(govde)
    # Zeyrek ünlü düşmesinde gövdeyi kısa verir: "okuyor" -> ok + uyor. Kök kelimenin başındaysa öne al.
    kayma = len(kok) - len(govde) if kok.startswith(govde) and kucuk.startswith(kok) else 0
    konum = len(govde)
    ekler: list[Ek] = []
    for yuzey, etiket in morfemler:
        yuzey = tr_lower(yuzey)
        if kayma and yuzey:
            kirp = min(kayma, len(yuzey))
            yuzey, kayma, konum = yuzey[kirp:], kayma - kirp, konum + kirp
        if not yuzey:
            continue
        ekler.append(Ek(yuzey, etiket, kod(etiket), konum, konum + len(yuzey)))
        konum += len(yuzey)
    return EkAnalizi(kucuk, kok, ekler, pos.split(",")[0])


def cozumler(kelime: str) -> list[EkAnalizi]:
    kucuk = tr_lower(kelime.strip()).replace("’", "'")
    sonuc = []
    for p in _parse(kucuk):
        if any(x in p.formatted.split("]")[0] for x in (",Prop", ",Abbrv")):
            continue
        a = _analiz_et(kucuk, p.formatted)
        if a:
            sonuc.append(a)
    return sonuc


def ek_dizisi(kelime: str, tercih: list[str] | None = None) -> EkAnalizi:
    """Kelimenin kökü ve ek dizisi. `tercih` verilirse o kodları taşıyan çözüm seçilir (kitabı: ACC, P3sg değil).

    Zeyrek çözemezse kök kelimenin kendisi, ek listesi boş, `cozuldu=False`.
    """
    if "'" in kelime.replace("’", "'"):  # özel isim: Ayşe'ye -> ayşe + ye (kesmeden sonrası envanterle bölünür)
        kucuk = tr_lower(kelime.strip()).replace("’", "'")
        kok, _, kalan = kucuk.partition("'")
        konum, ekler = len(kok) + 1, []
        for k, s in _kalani_coz(kalan) or []:
            ekler.append(Ek(s, envanter()[k]["morphTags"][0], k, konum, konum + len(s)))
            konum += len(s)
        return EkAnalizi(kucuk, kok, ekler, "Noun", cozuldu=bool(ekler) or not kalan)
    adaylar = cozumler(kelime)
    if not adaylar:
        k = tr_lower(kelime.strip())
        return EkAnalizi(k, k, [], "", cozuldu=False)
    if tercih:
        for a in adaylar:
            if all(t in a.kodlar for t in tercih):
                return a
    return adaylar[0]  # Zeyrek'in sırası: kitabı -> önce Acc


# --- varyant üretici -----------------------------------------------------------------------------

def _son_unlu(s: str) -> str | None:
    return next((c for c in reversed(s) if c in UNLU), None)


def _iki(s: str, ince: str, kalin: str) -> str:
    """İki yönlü uyum: e/a"""
    return kalin if (_son_unlu(s) or "e") in KALIN else ince


def _dort(s: str) -> str:
    """Dört yönlü uyum: ı/i/u/ü"""
    u = _son_unlu(s) or "e"
    if u in KALIN:
        return "u" if u in YUVARLAK else "ı"
    return "ü" if u in YUVARLAK else "i"


def _sert_mi(s: str) -> bool:
    return s[-1] in SERT_UNSUZ


def _unluyle_mi_biter(s: str) -> bool:
    return s[-1] in UNLU


def _tek_hece(s: str) -> bool:
    return sum(c in UNLU for c in s) <= 1


def _govdeler(govde: str, unluyle_baslayan: bool) -> list[str]:
    """Ünlüyle başlayan ek gelirse yumuşamalı ve yumuşamasız gövde adayları (Zeyrek doğrulamasıyla seçilir)."""
    if not unluyle_baslayan or govde[-1] not in YUMUSAMA:
        return [govde]
    yumusak = govde[:-2] + "ng" if govde.endswith("nk") else govde[:-1] + YUMUSAMA[govde[-1]]
    # Çok heceli isimlerde yumuşama yaygın (kitap -> kitabı), tek hecelilerde istisna (ev, top -> topu)
    return [govde, yumusak] if _tek_hece(govde) else [yumusak, govde]


def _ek_bicimleri(govde: str, k: str) -> list[tuple[str, str]]:
    """(gövde, ek) adayları: kural tabanlı, gövde yumuşaması dahil."""
    u = _unluyle_mi_biter(govde)
    if k == "PL":
        return [(govde, "l" + _iki(govde, "er", "ar"))]
    if k in ("DAT",):
        e = _iki(govde, "e", "a")
        return [(govde, "y" + e)] if u else [(g, e) for g in _govdeler(govde, True)]
    if k in ("LOC", "ABL"):
        d = "t" if not u and _sert_mi(govde) else "d"
        ek = d + _iki(govde, "e", "a") + ("n" if k == "ABL" else "")
        return [(govde, ek)]
    if k == "ACC":
        i = _dort(govde)
        return [(govde, "y" + i)] if u else [(g, i) for g in _govdeler(govde, True)]
    if k == "P1SG":
        return [(govde, "m")] if u else [(g, _dort(govde) + "m") for g in _govdeler(govde, True)]
    if k == "PAST":
        d = "t" if not u and _sert_mi(govde) else "d"
        return [(govde, d + _dort(govde))]
    if k == "PROG":
        if govde[-1] in "ea":  # bekle -> bekliyor, anla -> anlıyor
            kisa = govde[:-1]
            return [(kisa, _dort(kisa) + "yor")]
        if u:
            return [(govde, "yor")]
        return [(g, _dort(govde) + "yor") for g in _govdeler(govde, True)]
    if k == "FUT":
        e = _iki(govde, "ecek", "acak")
        return [(govde, "y" + e)] if u else [(g, e) for g in _govdeler(govde, True)]
    if k == "NEG":
        return [(govde, "m" + _iki(govde, "e", "a"))]
    if k == "Q":
        return [("", "m" + _dort(govde))]
    raise ValueError(f"bilinmeyen ek kodu: {k}")


def _dogrula(kelime: str, kok: str, kodlar: list[str]) -> bool:
    """Zeyrek kelimeyi bu kökle ve bu ek kodlarıyla (sırasıyla) çözebiliyor mu?"""
    if kodlar == ["Q"]:
        return any(a.kodlar == ["Q"] for a in cozumler(kelime))
    for a in cozumler(kelime):
        if a.kok != kok:
            continue
        sira = [c for c in a.kodlar if c in kodlar]
        if sira == kodlar:
            return True
    return False


def adaylar(kok: str, kodlar: list[str]) -> list[str]:
    """Kural tabanlı aday biçimler (doğrulanmamış), olası olandan aza doğru."""
    sonuclar = [kok]
    for k in kodlar:
        yeni = []
        for s in sonuclar:
            for govde, ek in _ek_bicimleri(s, k):
                yeni.append(ek if k == "Q" else govde + ek)
        sonuclar = list(dict.fromkeys(yeni))
    return sonuclar


@lru_cache(maxsize=4096)
def _uret(kok: str, kodlar: tuple[str, ...]) -> str | None:
    for aday in adaylar(kok, list(kodlar)):
        if _dogrula(aday, kok, list(kodlar)):
            return aday
    return None


def uret(kok: str, kodlar: list[str] | str) -> str | None:
    """Kök + ek kodları -> Zeyrek'in doğruladığı biçim. Doğrulanmazsa None (doğru cevap olarak kullanılmaz).

    uret("kütüphane", "DAT") -> "kütüphaneye", uret("kitap", ["LOC"]) -> "kitapta",
    uret("git", ["NEG", "PAST"]) -> "gitmedi". Soru eki ayrı kelimedir: uret("geldi", "Q") -> "mi".
    """
    kodlar = [kodlar] if isinstance(kodlar, str) else list(kodlar)
    return _uret(sapkasiz(tr_lower(kok)), tuple(kodlar))


def ek_kismi(kok: str, bicim: str) -> str:
    """Biçimden kökten sonraki kısım: ("kitap", "kitabı") -> "ı"; ("oku", "okuyor") -> "yor"."""
    ortak = 0
    while ortak < min(len(kok), len(bicim)) and kok[ortak] == bicim[ortak]:
        ortak += 1
    if ortak == len(kok) - 1 and kok[-1] in YUMUSAMA:  # kitap -> kitab|ı
        ortak = len(kok)
    if ortak == len(kok) - 1 and kok[-1] in "ea":  # bekle -> bekl|iyor
        ortak = len(kok) - 1
    return bicim[ortak:]


# --- çeldiriciler --------------------------------------------------------------------------------

def _mesafe(a: str, b: str) -> int:
    onceki = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        simdi = [i]
        for j, cb in enumerate(b, 1):
            simdi.append(min(onceki[j] + 1, simdi[j - 1] + 1, onceki[j - 1] + (ca != cb)))
        onceki = simdi
    return onceki[-1]


def _gercek_kelime(s: str) -> bool:
    """Zeyrek özel isim/kısaltma dışında bir çözüm buluyor mu? ("hastane" evet, "hastaa" ve "eva" hayır)"""
    return bool(cozumler(s))


def bicim_celdiricileri(kok: str, k: str, adet: int = 2) -> list[str]:
    """Aynı ekin uyumsuz varyantları: hastaya -> hastaa, hastaye. Gerçek kelime olanlar (hastane) atılır."""
    dogru = uret(kok, k)
    if not dogru or k == "Q":
        return []
    kok = sapkasiz(tr_lower(kok))
    govdeler = list(dict.fromkeys([kok, *(g for g, _ in _ek_bicimleri(kok, k))]))
    adaylar_ = []
    for g in govdeler:
        for a in envanter()[k]["allomorphs"]:
            s = g + a
            if s != dogru and s not in adaylar_ and not _gercek_kelime(s):
                adaylar_.append(s)
    adaylar_.sort(key=lambda s: _mesafe(s, dogru))  # sort kararlı: eşitlikte envanter sırası
    return adaylar_[:adet]


def islev_celdiricileri(kok: str, k: str) -> list[dict]:
    """contrastSet'teki eklerin doğru biçimleri: kütüphaneye -> kütüphanede (LOC), kütüphaneden (ABL)."""
    sonuc = []
    for c in envanter()[k]["contrastSet"]:
        bicim = uret(kok, c)
        if bicim:
            sonuc.append({"surface": bicim, "code": c})
    return sonuc


def celdiriciler(kelime_ya_da_kok: str, k: str) -> dict:
    """{"target", "function": [{surface, code}], "form": [surface]}. Kök ya da hedef kelime verilebilir."""
    a = ek_dizisi(kelime_ya_da_kok)
    kok = a.kok if a.cozuldu and a.ekler else sapkasiz(tr_lower(kelime_ya_da_kok))
    return {"root": kok, "target": uret(kok, k), "function": islev_celdiricileri(kok, k),
            "form": bicim_celdiricileri(kok, k)}


# --- hata sınıflandırıcı -------------------------------------------------------------------------

def _yuvalar(a: EkAnalizi) -> dict[str, tuple[str, str]]:
    """yuva -> (kod, yüzey)"""
    return {YUVA[e.code]: (e.code, e.surface) for e in a.ekler if e.code}


def _kalani_coz(kalan: str) -> list[tuple[str, str]] | None:
    """Zeyrek'in çözemediği kelimenin kök sonrası kısmını envanterdeki varyantlarla böler: "a" -> [("DAT", "a")]."""
    if not kalan:
        return []
    for k, e in envanter().items():
        for a in sorted(e["allomorphs"], key=len, reverse=True):
            if kalan.startswith(a):
                geri = _kalani_coz(kalan[len(a):])
                if geri is not None:
                    return [(k, a), *geri]
    return None


def _verilen_analizi(verilen: str, hedef: EkAnalizi) -> EkAnalizi:
    """Verilen kelime hedefin köküyle çözülebiliyorsa o çözüm. Zeyrek çözemezse (kütüphanea gibi biçim hatası)
    hedefin kök gövdesinden sonrası envanterdeki varyantlarla bölünür."""
    kucuk = tr_lower(verilen.strip())
    for a in cozumler(kucuk):
        if a.kok == hedef.kok:
            return a
    govdeler = [hedef.kok] + ([hedef.kok[:-1] + YUMUSAMA[hedef.kok[-1]]] if hedef.kok[-1:] in YUMUSAMA else [])
    if hedef.ekler:
        govdeler.append(hedef.kelime[:hedef.ekler[0].start])
    for g in sorted(set(govdeler), key=len, reverse=True):
        if kucuk.startswith(g):
            parcalar = _kalani_coz(kucuk[len(g):])
            if parcalar is not None:
                konum, ekler = len(g), []
                for k, s in parcalar:
                    ekler.append(Ek(s, envanter()[k]["morphTags"][0], k, konum, konum + len(s)))
                    konum += len(s)
                return EkAnalizi(kucuk, hedef.kok, ekler, hedef.tur, cozuldu=False)
    return ek_dizisi(kucuk)


def siniflandir(hedef: str, verilen: str, hedef_kodlar: list[str] | None = None) -> dict:
    """Hedef ve verilen kelimeyi yuva bazında karşılaştırır.

    {"root_match": bool, "error": "ROOT_MISMATCH" | None, "slots": [{"slot", "expected", "given",
     "expected_surface", "given_surface", "error"}]}. Yuva: hal (DAT/LOC/ABL/ACC), zaman (PAST/PROG/FUT)...
    """
    h = ek_dizisi(hedef, hedef_kodlar)
    v = _verilen_analizi(verilen, h)
    if v.kok != h.kok:
        return {"root_match": False, "error": ROOT_MISMATCH, "root": h.kok, "given_root": v.kok, "slots": []}
    hy, vy = _yuvalar(h), _yuvalar(v)
    yuvalar = []
    for yuva in [y for y in dict.fromkeys([*hy, *vy])]:
        e, g = hy.get(yuva), vy.get(yuva)
        if e and not g:
            hata = OMISSION
        elif g and not e:
            hata = EXTRA
        elif e[0] != g[0]:
            hata = WRONG_FUNCTION
        elif e[1] != g[1]:
            hata = WRONG_FORM
        else:
            hata = CORRECT
        yuvalar.append({"slot": yuva, "expected": e[0] if e else None, "given": g[0] if g else None,
                        "expected_surface": e[1] if e else None, "given_surface": g[1] if g else None,
                        "error": hata})
    # Ekler aynı ama kelime farklı: gövde uyumu yanlış (kitabı yerine kitapı) -> son ekte biçim hatası
    if yuvalar and all(y["error"] == CORRECT for y in yuvalar) and v.kelime != h.kelime:
        yuvalar[-1]["error"] = WRONG_FORM
        yuvalar[-1]["given_surface"] = v.kelime[len(h.kelime) - len(h.ekler[-1].surface):] if h.ekler else v.kelime
    return {"root_match": True, "error": None, "root": h.kok, "slots": yuvalar}


_KELIME = re.compile(r"[\wçğıöşüÇĞİÖŞÜ']+", re.UNICODE)


def cumle_siniflandir(hedef: str, verilen: str) -> list[dict]:
    """Cümle düzeyinde: hedefteki her kelime verilen cümlede aynı köklü kelimeyle eşleştirilir.

    Eşi olmayan hedef kelime: {"error": "MISSING_WORD"}. Verilen cümlede hedefte olmayan kelimeler atlanır.
    """
    verilenler = _KELIME.findall(verilen)
    kullanilan: set[int] = set()
    sonuc = []
    for hk in _KELIME.findall(hedef):
        h = ek_dizisi(hk)
        es = None
        for i, vk in enumerate(verilenler):
            if i not in kullanilan and _verilen_analizi(vk, h).kok == h.kok:
                es = i
                break
        if es is None:
            sonuc.append({"target": hk, "given": None, "error": "MISSING_WORD", "slots": []})
            continue
        kullanilan.add(es)
        s = siniflandir(hk, verilenler[es])
        sonuc.append({"target": hk, "given": verilenler[es], **s})
    return sonuc
