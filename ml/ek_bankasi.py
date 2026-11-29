"""Ek Köprüsü alıştırma bankası: `python -m ml.ek_bankasi` -> data/seed/suffix_exercises.json

Backend alıştırmaları bu dosyadan üretir; ML servisine ve internete gerek kalmaz (demo güvencesi).
Doğru biçimler varyant üreticiden gelir ve Zeyrek ile doğrulanır (ml/ekler.py). Çeldiriciler de kural
tabanlı katmandan gelir; her seçenek kendi hata türünü taşır:
  doğru biçim -> CORRECT, contrastSet'teki ek -> WRONG_FUNCTION, aynı ekin uyumsuz varyantı -> WRONG_FORM.
Cümleler elle seçildi; doğrulanamayan bir biçim çıkarsa betik hata verir (yanlış cevap bankaya girmez).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from .ekler import ENVANTER, bicim_celdiricileri, ek_kismi, envanter, islev_celdiricileri, uret
from .kok import _picto

DOSYA = ENVANTER.parent / "suffix_exercises.json"

# Anlamını seç: cümlede boşluk, seçenekler hedef ek + contrastSet. (önce, kök, ek, sonra)
ANLAM = [
    ("Ayşe", "hastane", "DAT", "gitti."),
    ("Baba", "ev", "DAT", "geldi."),
    ("Doktor", "hasta", "DAT", "baktı."),
    ("Ali", "okul", "DAT", "gitti."),
    ("Ayşe", "hastane", "LOC", "uyudu."),
    ("Anne", "ev", "LOC", "bekledi."),
    ("Ece", "okul", "LOC", "kitap okudu."),
    ("Ayşe", "hastane", "ABL", "çıktı."),
    ("Ali", "okul", "ABL", "döndü."),
    ("Dün Ayşe ilaç", "iç", "PAST", ""),
    ("Dün doktor hastaya", "bak", "PAST", ""),
    ("Şimdi doktor hastaya", "bak", "PROG", ""),
    ("Şimdi Ayşe", "uyu", "PROG", ""),
    ("Yarın baba eve", "gel", "FUT", ""),
    ("Yarın Ali okula", "git", "FUT", ""),
]

# Uyumla: kök sabit, işlev belli, doğru varyant seçilir
UYUM = [
    ("ev", "DAT"), ("okul", "DAT"), ("hasta", "DAT"), ("hastane", "DAT"), ("kitap", "DAT"),
    ("ev", "LOC"), ("kitap", "LOC"), ("okul", "LOC"),
    ("ev", "ABL"), ("hastane", "ABL"),
    ("git", "PAST"), ("bak", "PAST"), ("gel", "PAST"),
    ("kitap", "PL"), ("doktor", "PL"), ("anne", "PL"),
    ("kitap", "ACC"), ("ilaç", "ACC"),
]

# İşaretten Türkçeye: TİD sırası (AUTSL işaret adlarıyla) ve Türkçe hedef. Her öğe:
# (kök, TİD glossu, AUTSL adı, ek kodu ya da None, ipucu sorusu)
URETIM = [
    {"id": "p1", "tokens": [
        ("dün", "DÜN", "dun", None, None),
        ("doktor", "DOKTOR", "doktor", None, None),
        ("hasta", "HASTA", "hasta", "DAT", "Doktor kime baktı?"),
        ("bak", "BAKMAK", "bakmak", "PAST", "Ne zaman baktı? Cümlenin başına bak."),
    ]},
    {"id": "p2", "tokens": [
        ("dün", "DÜN", "dun", None, None),
        ("anne", "ANNE", "anne", None, None),
        ("hastane", "HASTANE", "hastane", "LOC", "Anne nerede bekledi?"),
        ("bekle", "BEKLEMEK", "beklemek", "PAST", "Ne zaman bekledi? Cümlenin başına bak."),
    ]},
    {"id": "p3", "tokens": [
        ("dün", "DÜN", "dun", None, None),
        ("çocuk", "ÇOCUK ÇOCUK", "cocuk", "PL", "Kaç çocuk vardı? İşaret iki kez yapıldı."),
        ("okul", "OKUL", "okul", "LOC", "Çocuklar nerede çalıştı?"),
        ("çalış", "ÇALIŞMAK", "calismak", "PAST", "Ne zaman çalıştılar? Cümlenin başına bak."),
    ]},
    {"id": "p4", "tokens": [
        ("dün", "DÜN", "dun", None, None),
        ("baba", "BABA", "baba", None, None),
        ("ilaç", "İLAÇ", "ilac", None, None),
        ("getir", "GETİRMEK", "getirmek", "PAST", "Ne zaman getirdi? Cümlenin başına bak."),
    ]},
]
ZAMAN_ISARETLERI = {"dun", "yarin", "simdi"}


def _zorunlu(kok: str, kod: str) -> str:
    bicim = uret(kok, kod)
    if not bicim:
        raise SystemExit(f"Zeyrek doğrulamadı: {kok} + {kod}")
    return bicim


def _secenek(kok: str, bicim: str, kod: str, hata: str) -> dict:
    return {"surface": bicim, "suffix": ek_kismi(kok, bicim), "code": kod, "errorType": hata}


def anlam() -> list[dict]:
    ogeler = []
    for i, (once, kok, kod, sonra) in enumerate(ANLAM, 1):
        dogru = _zorunlu(kok, kod)
        secenekler = [_secenek(kok, dogru, kod, "CORRECT")]
        secenekler += [_secenek(kok, c["surface"], c["code"], "WRONG_FUNCTION") for c in islev_celdiricileri(kok, kod)]
        ogeler.append({"id": f"m{i}", "code": kod, "before": once, "root": kok, "after": sonra,
                       "options": secenekler, "pictogramUrl": _picto(kok)})
    return ogeler


def uyum() -> list[dict]:
    ogeler = []
    for i, (kok, kod) in enumerate(UYUM, 1):
        dogru = _zorunlu(kok, kod)
        secenekler = [_secenek(kok, dogru, kod, "CORRECT")]
        secenekler += [_secenek(kok, b, kod, "WRONG_FORM") for b in bicim_celdiricileri(kok, kod, adet=1)]
        ogeler.append({"id": f"h{i}", "code": kod, "root": kok, "options": secenekler, "pictogramUrl": _picto(kok)})
    return ogeler


def uretim() -> list[dict]:
    ogeler = []
    for c in URETIM:
        tokenlar, palet = [], {}

        def ekle(surface: str, kod: str):
            palet.setdefault((surface, kod), {"id": f"c{len(palet) + 1}", "suffix": surface, "code": kod})

        for kok, gloss, isaret, kod, ipucu in c["tokens"]:
            bicim = _zorunlu(kok, kod) if kod else kok
            beklenen = {"code": kod, "suffix": ek_kismi(kok, bicim)} if kod else None
            tokenlar.append({"root": kok, "gloss": gloss, "sign": isaret, "surface": bicim, "expected": beklenen,
                             "hint": ipucu, "isTime": isaret in ZAMAN_ISARETLERI, "pictogramUrl": _picto(kok)})
            if kod:
                ekle(beklenen["suffix"], kod)
                for f in islev_celdiricileri(kok, kod)[:1]:
                    ekle(ek_kismi(kok, f["surface"]), f["code"])
                for b in bicim_celdiricileri(kok, kod, adet=1):
                    ekle(ek_kismi(kok, b), kod)
        cumle = " ".join(t["surface"] for t in tokenlar)
        cumle = cumle[0].upper() + cumle[1:] + "."
        zaman = next((i for i, t in enumerate(tokenlar) if t["isTime"]), None)
        fiil = len(tokenlar) - 1
        # Palet karışık ama kararlı sırada (doğru ek hep ilk olmasın)
        cipler = sorted(palet.values(), key=lambda x: (x["suffix"][::-1], x["code"]))
        ogeler.append({"id": c["id"], "turkish": cumle, "tidGloss": [t["gloss"] for t in tokenlar],
                       "codes": list(dict.fromkeys(t["expected"]["code"] for t in tokenlar if t["expected"])),
                       "timeIndex": zaman, "verbIndex": fiil, "tokens": tokenlar, "palette": cipler})
    return ogeler


def uret_banka() -> dict:
    return {
        "not": "python -m ml.ek_bankasi ile üretildi. Doğru biçimler Zeyrek ile doğrulandı. Elle düzenleme; "
               "cümleleri ml/ek_bankasi.py içinde değiştirip betiği yeniden çalıştır.",
        "meaning": anlam(),
        "harmony": uyum(),
        "production": uretim(),
    }


def main() -> None:
    banka = uret_banka()
    DOSYA.write_text(json.dumps(banka, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(banka['meaning'])} anlam, {len(banka['harmony'])} uyum, {len(banka['production'])} üretim "
          f"-> {DOSYA}", file=sys.stderr)


if __name__ == "__main__":
    envanter()
    main()
