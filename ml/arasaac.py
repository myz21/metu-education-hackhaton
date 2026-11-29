"""ARASAAC pictogramları (arasaac.org, CC BY-NC-SA): kök -> pictogram adresi.

Görseller indirilmez: sadece ARASAAC'taki pictogram numarası tutulur, kart görseli ARASAAC'ın
sunucusundan gelir. Eşleme `ml/data/arasaac.json` dosyasında; yenilemek için (internet gerekir, ~1 dk):

    python -m ml.arasaac

Nasıl eşlenir:
1. Kelimenin TİD Sözlüğü'nde İngilizce karşılığı varsa ("Ateş" -> "Fever") ARASAAC'ın İngilizce
   anahtar kelimelerinde aranır. Böylece resim TİD videosuyla aynı anlamı gösterir (alev değil, hastalık).
   ARASAAC'ın Türkçe çevirisi eksik (gel, çocuk, gece yok), İngilizcesi neredeyse tam.
2. Yoksa ARASAAC'ın Türkçe anahtar kelimelerinde aranır ("gitmek" -> "git" kökü de eklenir).
Birden fazla pictogram uyuyorsa kelimenin ilk anahtar olduğu pictogram, sonra TİD karşılığında önce gelen
anlam, sonra en eski (küçük numaralı) seçilir. Yanlış anlama gidenler `ELLE` listesinde düzeltilir.
Bulunamayan kelimenin (çoğu soyut) resmi olmaz; arayüz onun yerine kelimenin baş harfini gösterir.
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

from .kok import ascii_kok, durak_kelimeler, normalize_kok, sapkasiz, temel_kelimeler, tr_lower

API = "https://api.arasaac.org/api/pictograms/all/{dil}"
DOSYA = Path(__file__).resolve().parent / "data" / "arasaac.json"
KAYNAK = "ARASAAC (arasaac.org), Aragon Hükümeti, yazar Sergio Palao, CC BY-NC-SA 4.0"


def adres(pid: int) -> str:
    return f"https://static.arasaac.org/pictograms/{pid}/{pid}_300.png"


def _anahtar(s: str) -> str:
    return " ".join(sapkasiz(tr_lower(s)).split())


# --- servis tarafı -------------------------------------------------------------------------------

@lru_cache(maxsize=1)
def _eslesme() -> tuple[dict[str, int], dict[str, int]]:
    """(kök -> numara, ascii kök -> numara). İkincisi AUTSL adları için: "ilac" -> ilaç."""
    if not DOSYA.exists():
        return {}, {}
    kelimeler = json.loads(DOSYA.read_text(encoding="utf-8"))["kelimeler"]
    ascii_ = {}
    for k, v in kelimeler.items():
        ascii_.setdefault(ascii_kok(k), v)
    return kelimeler, ascii_


def picto_url(kok: str) -> str | None:
    """Kökün ARASAAC pictogramı; durak kelimelerde ve bulunamayanlarda None."""
    a = _anahtar(kok)
    if not a or a in durak_kelimeler():
        return None
    tam, ascii_ = _eslesme()
    pid = tam.get(a) or ascii_.get(ascii_kok(a))
    return adres(pid) if pid else None


# --- eşleme üretimi ------------------------------------------------------------------------------

def _dizin(pictolar: list[dict], fiil_koku: bool) -> dict[str, list[tuple[int, int]]]:
    """anahtar kelime -> [(kelimenin pictogramdaki sırası, numara)]"""
    dizin: dict[str, list[tuple[int, int]]] = defaultdict(list)
    for p in pictolar:
        if p.get("sex") or p.get("violence"):
            continue
        for sira, k in enumerate(p.get("keywords", [])):
            a = _anahtar(k.get("keyword", ""))
            if not a:
                continue
            dizin[a].append((sira, p["_id"]))
            if fiil_koku and " " not in a and a.endswith(("mek", "mak")):
                dizin.setdefault("@" + normalize_kok(a), []).append((sira + 1, p["_id"]))
    return dizin


def _ingilizce_adaylar(ingilizce: str) -> list[str]:
    """ "To talk, To speak" -> ["talk", "speak"]; "Hundred (number)" -> ["hundred"]"""
    adaylar = []
    for parca in ingilizce.split(","):
        p = re.sub(r"\(.*?\)", "", parca).strip().lower()
        p = re.sub(r"^to\s+", "", p)
        if p:
            adaylar.append(" ".join(p.split()))
    return adaylar


# TİD'in İngilizce karşılığındaki ilk anlam yanlış resme götürüyorsa doğru anlamın İngilizce anahtarı
ELLE = {
    "ateş": "fever",     # "Heat, High temperature, Fever, Fire": hava sıcaklığı değil
    "baş": "head",       # "Top, Leader, Head": tepe değil
    "hediye": "gift",    # "Present, Gift": şimdiki zaman değil
    "muayene": "medical exam",  # "Examination, ...": okul sınavı değil
    "pazar": "market",   # "Sunday, Market": demo metinlerinde pazar yeri
}


def eslestir(tr: list[dict], en: list[dict], tid: dict[str, dict], temel: list[str]) -> dict[str, int]:
    tr_dizin, en_dizin = _dizin(tr, fiil_koku=True), _dizin(en, fiil_koku=False)

    def bul(kelime: str) -> int | None:
        """Sıralama: kelime pictogramın ilk anahtarı mı, TİD karşılığındaki anlam sırası (Türkçe en sonda),
        anahtarın pictogramdaki sırası, numara."""
        if kelime in ELLE:
            ingilizce = [ELLE[kelime]]
        else:
            ingilizce = _ingilizce_adaylar(tid.get(kelime, {}).get("ingilizce", ""))
        adaylar = [(sira > 0, i, sira, pid) for i, a in enumerate(ingilizce) for sira, pid in en_dizin.get(a, [])]
        adaylar += [(sira > 0, len(ingilizce), sira, pid)
                    for sira, pid in tr_dizin.get(kelime, []) + tr_dizin.get("@" + kelime, [])]
        return min(adaylar)[3] if adaylar else None

    durak = durak_kelimeler()
    kelimeler = {a for a in tr_dizin if not a.startswith("@")}
    kelimeler |= {a[1:] for a in tr_dizin if a.startswith("@")}
    kelimeler |= set(tid) | {_anahtar(t) for t in temel}
    sonuc = {}
    for kelime in sorted(kelimeler):
        if kelime and kelime not in durak and (pid := bul(kelime)):
            sonuc[kelime] = pid
    return sonuc


def main() -> None:
    import httpx

    from .tid_sozluk import _sozluk

    def getir(c: httpx.Client, dil: str) -> list[dict]:
        r = c.get(API.format(dil=dil))
        r.raise_for_status()
        return r.json()

    with httpx.Client(timeout=300, headers={"User-Agent": "Mozilla/5.0 (Kopru egitim projesi)"}) as c:
        tr, en = getir(c, "tr"), getir(c, "en")
    kelimeler = eslestir(tr, en, _sozluk(), list(temel_kelimeler()))
    DOSYA.write_text(json.dumps({
        "kaynak": KAYNAK,
        "not": "Görseller indirilmez: https://static.arasaac.org/pictograms/<n>/<n>_300.png. "
               "Yenilemek için: python -m ml.arasaac",
        "kelimeler": kelimeler,
    }, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(f"{len(kelimeler)} kelime -> {DOSYA}", file=sys.stderr)


if __name__ == "__main__":
    main()
