"""Güncel Türk İşaret Dili Sözlüğü (T.C. Aile ve Sosyal Hizmetler Bakanlığı) video adresleri.

Videolar indirilmez, repoya girmez: sadece bakanlığın sunucusundaki adresler tutulur ve kelime kartında
oradan oynatılır. Liste `ml/data/tid_sozluk.json` dosyasında; yenilemek için (internet gerekir, ~2 dk):

    python -m ml.tid_sozluk

Sözlükteki her kayıt için ilk işaret varyantının (degiske/...-01) 810x540 hâli (`_cr_0.5.mp4`) seçilir.
Sitede bundan büyük boyut yok; `_cr_0.2` 324x216, `_cr_0.1` 162x108.
"""

from __future__ import annotations

import html
import json
import math
import re
import sys
import time
import urllib.parse
from functools import lru_cache
from pathlib import Path

from .kok import normalize_kok, sapkasiz, tr_lower

SITE = "https://tidsozluk.aile.gov.tr"
DOSYA = Path(__file__).resolve().parent / "data" / "tid_sozluk.json"
KAYNAK = "T.C. Aile ve Sosyal Hizmetler Bakanlığı, Güncel Türk İşaret Dili Sözlüğü (tidsozluk.aile.gov.tr)"
HARFLER = list("ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVWYZ")
BEKLEME = 0.6  # istekler arası (sn): bakanlığın sunucusunu yormamak için

_KAYIT = re.compile(
    r'<div class="rezult_item row".*?</a>\s*</div>', re.S)
_VIDEO = re.compile(r'/vidz_proc/(\d+)/degiske/([\w.-]+?)_cr_0\.1\.mp4')
_LINK = re.compile(r'<a href="(/tr/[^"]+\?d=(\d+))"')
_BASLIK = re.compile(r"<h3[^>]*>(.*?)</h3>", re.S)
_INGILIZCE = re.compile(r'<span class="rezult_item_en_span">(.*?)</span>', re.S)
_TOPLAM = re.compile(r'data-total="(\d+)"')


# --- servis tarafı -------------------------------------------------------------------------------

@lru_cache(maxsize=1)
def _sozluk() -> dict[str, dict]:
    if not DOSYA.exists():
        return {}
    return json.loads(DOSYA.read_text(encoding="utf-8"))["kelimeler"]


def kayit(kok: str) -> dict | None:
    """Kökün sözlük kaydı: {"baslik", "video", "sayfa", ...} ya da None."""
    return _sozluk().get(sapkasiz(tr_lower(kok)))


def video_url(kok: str) -> str | None:
    k = kayit(kok)
    return k["video"] if k else None


# --- tarama --------------------------------------------------------------------------------------

def _anahtarlar(baslik: str, ingilizce: str) -> tuple[list[str], list[str]]:
    """Başlıktan arama anahtarları: (tam hâller, fiil kökleri).

    "Ceza kesmek, ceza vermek" -> iki ayrı kelime; "Gitmek" -> "gitmek" ve fiil kökü "git".
    Fiil kökü sadece İngilizce karşılık "To ..." ile başlıyorsa eklenir; "Ekmek" (Bread) "ek" olmaz.
    """
    tam, fiil = [], []
    fiil_mi = ingilizce.strip().startswith("To ")
    for parca in baslik.split(","):
        p = sapkasiz(tr_lower(re.sub(r"\(.*?\)", "", parca))).strip()
        p = " ".join(p.split())
        if not p:
            continue
        tam.append(p)
        if fiil_mi and (p.endswith("mek") or p.endswith("mak")):
            fiil.append(normalize_kok(p))
    return tam, fiil


def _sayfa_kayitlari(metin: str) -> list[dict]:
    kayitlar = []
    for blok in _KAYIT.findall(metin):
        v, l, b = _VIDEO.search(blok), _LINK.search(blok), _BASLIK.search(blok)
        if not (v and l and b):
            continue
        en = _INGILIZCE.search(blok)
        kayitlar.append({
            "id": l.group(2),
            "baslik": html.unescape(b.group(1)).strip(),
            "ingilizce": html.unescape(en.group(1)).strip() if en else "",
            "video": f"{SITE}/vidz_proc/{v.group(1)}/degiske/{v.group(2)}_cr_0.5.mp4",
            "sayfa": SITE + l.group(1),
        })
    return kayitlar


def tara() -> dict:
    import httpx

    kayitlar: list[dict] = []
    with httpx.Client(headers={"User-Agent": "Mozilla/5.0 (Kopru egitim projesi)"}, timeout=30,
                      follow_redirects=True) as c:
        def getir(url: str) -> str:
            # Sunucu yoğunken hata yerine sonuçsuz sayfa dönebiliyor: sonuç bloğu yoksa bekleyip tekrar dene.
            for deneme in range(5):
                try:
                    r = c.get(url)
                    r.raise_for_status()
                    time.sleep(BEKLEME)
                    if _TOPLAM.search(r.text):
                        return r.text
                except httpx.HTTPError:
                    pass
                print(f"  tekrar deneniyor ({deneme + 1}): {url}", file=sys.stderr)
                time.sleep(5 * 2 ** deneme)
            raise RuntimeError(f"alınamadı: {url}")

        for harf in HARFLER:
            taban = f"{SITE}/tr/Alfabetik/Arama/{urllib.parse.quote(harf)}"
            ilk = getir(taban)
            toplam = int(m.group(1)) if (m := _TOPLAM.search(ilk)) else 0
            sayfalar = [ilk] + [getir(f"{taban}?p={p}") for p in range(2, math.ceil(toplam / 10) + 1)]
            harf_kayitlari = [k for s in sayfalar for k in _sayfa_kayitlari(s)]
            print(f"{harf}: {len(harf_kayitlari)}/{toplam}", file=sys.stderr)
            kayitlar += harf_kayitlari

    # Liste her harfte kullanım sıklığına göre sıralı; aynı anahtar iki kayıtta varsa sık olan kalır.
    # Önce tam hâller, sonra fiil kökleri: "yemek" (Food) tam hâliyle, "ye" ise yemek (To eat) fiilinden.
    kelimeler: dict[str, dict] = {}
    for fiil_turu in (False, True):
        for k in kayitlar:
            tam, fiil = _anahtarlar(k["baslik"], k["ingilizce"])
            for a in (fiil if fiil_turu else tam):
                kelimeler.setdefault(a, {"baslik": k["baslik"], "ingilizce": k["ingilizce"],
                                         "video": k["video"], "sayfa": k["sayfa"]})
    return {
        "kaynak": KAYNAK,
        "not": "Videolar indirilmez, bakanlığın sunucusundan oynatılır. Yenilemek için: python -m ml.tid_sozluk",
        "kayit_sayisi": len({k["id"] for k in kayitlar}),
        "kelimeler": dict(sorted(kelimeler.items())),
    }


def main() -> None:
    sonuc = tara()
    DOSYA.write_text(json.dumps(sonuc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{sonuc['kayit_sayisi']} kayıt, {len(sonuc['kelimeler'])} anahtar -> {DOSYA}", file=sys.stderr)


if __name__ == "__main__":
    main()
