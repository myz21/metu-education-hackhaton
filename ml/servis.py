"""TİD kelime tanıma servisi (görev B1).

`tid/` paketindeki SL-GCN modelini HTTP üzerinden sunar. Tarayıcı videoyu değil,
MediaPipe ile çıkarılmış iskelet noktalarını gönderir (KVKK: görüntü sunucuya gelmez).

Çalıştırma (repo kökünden):
    uvicorn ml.servis:app --port 8000

Uç noktalar:
    GET  /saglik     servis ve model durumu
    GET  /kelimeler  modelin tanıdığı 226 AUTSL kelimesi
    POST /tani       iskelet noktalarından kelime tahmini

İstek formatı (contracts/ taslağı):
    {"kareler": [[[x, y], ... 75 nokta], ... kareler], "adaylar": ["okul", "kitap"]}
    75 nokta sırası: 33 vücut + 21 sol el + 21 sağ el (MediaPipe Holistic, normalize x/y).
    Bulunamayan el için 21 noktanın hepsi [0, 0] gönderilir.
"""

from __future__ import annotations

import os
import time
from contextlib import asynccontextmanager

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from tid.core import load_labels, load_model, predict

N_NOKTA = 75
N_VUCUT = 33
MIN_KARE = 10      # ~0,3 sn (30 fps). Daha kısası işaret değil, tahmin rastgele olur.
MAX_KARE = 300     # ~10 sn. AUTSL klipleri 1–3 sn.
MIN_VUCUT_ORANI = 0.5  # karelerin en az yarısında vücut görünmeli

_durum: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    t0 = time.time()
    _durum["model"] = load_model()
    _durum["etiketler"] = load_labels()
    _durum["etiket_kumesi"] = set(_durum["etiketler"])
    _durum["yukleme_sn"] = round(time.time() - t0, 2)
    yield
    _durum.clear()


app = FastAPI(title="Köprü TİD tanıma servisi", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("KOPRU_CORS", "*").split(",")],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class TaniIstek(BaseModel):
    kareler: list[list[list[float]]] = Field(
        ..., description="(kare sayısı, 75, 2): her karede 75 noktanın normalize x, y değeri")
    adaylar: list[str] | None = Field(
        None, description="Verilirse sadece bu kelimeler arasından seçilir (ör. 4 şıklı soru)")
    top: int = Field(5, ge=1, le=226, description="Aday verilmezse kaç skor döneceği")


class TaniCevap(BaseModel):
    tahmin: str
    guven: float
    skorlar: dict[str, float]


def _hata(mesaj: str):
    raise HTTPException(status_code=422, detail=mesaj)


def _kareleri_dogrula(kareler: list) -> np.ndarray:
    try:
        arr = np.asarray(kareler, dtype=np.float32)
    except ValueError:
        _hata(f"Karelerin her biri {N_NOKTA} noktadan, her nokta [x, y] değerinden oluşmalı.")
    if arr.ndim != 3 or arr.shape[1:] != (N_NOKTA, 2):
        _hata(f"kareler boyutu (kare, {N_NOKTA}, 2) olmalı, gelen: {tuple(arr.shape)}")
    t = arr.shape[0]
    if not MIN_KARE <= t <= MAX_KARE:
        _hata(f"Kare sayısı {MIN_KARE}–{MAX_KARE} arasında olmalı, gelen: {t}")
    if not np.isfinite(arr).all():
        _hata("kareler içinde NaN veya sonsuz değer var.")
    vucut_var = arr[:, :N_VUCUT].any(axis=(1, 2))
    if vucut_var.mean() < MIN_VUCUT_ORANI:
        _hata("Karelerin çoğunda vücut bulunamadı. Kişi kadrajda olmalı.")
    return arr


def _adaylari_dogrula(adaylar: list[str] | None) -> list[str] | None:
    if adaylar is None:
        return None
    adaylar = list(dict.fromkeys(a.strip() for a in adaylar))  # tekrarları at, sırayı koru
    if len(adaylar) < 2:
        _hata("En az 2 farklı aday gerekli (ya da adaylar alanını hiç göndermeyin).")
    bilinmeyen = [a for a in adaylar if a not in _durum["etiket_kumesi"]]
    if bilinmeyen:
        _hata(f"AUTSL listesinde olmayan aday(lar): {bilinmeyen}. Liste için GET /kelimeler")
    return adaylar


@app.get("/saglik")
def saglik():
    return {
        "durum": "hazir" if "model" in _durum else "yukleniyor",
        "kelime_sayisi": len(_durum.get("etiketler", [])),
        "model_yukleme_sn": _durum.get("yukleme_sn"),
    }


@app.get("/kelimeler", response_model=list[str])
def kelimeler():
    return _durum["etiketler"]


@app.post("/tani", response_model=TaniCevap)
def tani(istek: TaniIstek):
    # `def` (async değil): FastAPI bunu thread havuzunda çalıştırır, model çağrısı
    # olay döngüsünü bloklamaz.
    kps = _kareleri_dogrula(istek.kareler)
    adaylar = _adaylari_dogrula(istek.adaylar)
    top_k = len(adaylar) if adaylar else istek.top
    sonuc = predict(_durum["model"], _durum["etiketler"], kps, adaylar, top_k)
    return TaniCevap(
        tahmin=sonuc[0][0],
        guven=round(sonuc[0][1], 4),
        skorlar={w: round(p, 4) for w, p in sonuc},
    )
