"""TİD kelime tanıma servisi (görev B1).

`tid/` paketindeki SL-GCN modelini HTTP üzerinden sunar. Tarayıcı videoyu değil,
MediaPipe ile çıkarılmış iskelet noktalarını gönderir (KVKK: görüntü sunucuya gelmez).

Çalıştırma (repo kökünden):
    python -m uvicorn ml.servis:app --port 8000

Sözleşme, backend'deki HttpMlService ile aynıdır (Ml__BaseUrl = http://<host>:8000/ml/):
    GET  /ml/health     servis ve model durumu
    GET  /ml/words      modelin tanıdığı 226 AUTSL kelimesi
    POST /ml/recognize  {"frames": [...], "candidates": [...]}
                        -> {"prediction": "okul", "confidence": 0.97, "scores": {...}}

frames: (kare sayısı, 75, 2). 75 nokta sırası: 33 vücut + 21 sol el + 21 sağ el
(MediaPipe Holistic, normalize x/y). Bulunamayan el için 21 noktanın hepsi [0, 0].
"""

from __future__ import annotations

import logging
import os
import time
from contextlib import asynccontextmanager

import numpy as np
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from tid.core import load_labels, load_model, predict

from . import kok, llm, uyarlama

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
    kok.isin()  # Zeyrek'i yükle (~2 sn), ilk istek beklemesin
    _durum["yukleme_sn"] = round(time.time() - t0, 2)
    yield
    _durum.clear()


app = FastAPI(title="Köprü ML servisi", version="0.2.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("KOPRU_CORS", "*").split(",")],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
router = APIRouter(prefix="/ml")


class RecognizeRequest(BaseModel):
    frames: list[list[list[float]]] = Field(
        ..., description="(kare sayısı, 75, 2): her karede 75 noktanın normalize x, y değeri")
    candidates: list[str] | None = Field(
        None, description="Verilirse sadece bu kelimeler arasından seçilir (ör. 4 şıklı soru)")
    top: int = Field(5, ge=1, le=226, description="Aday verilmezse kaç skor döneceği")


class RecognizeResponse(BaseModel):
    prediction: str
    confidence: float
    scores: dict[str, float]
    # Ek bilgi (backend okumaz): adaylar verildiyse modelin 226 kelime arasındaki ilk tahmini ve
    # seçilen şıkkın bu genel sıralamada ilk GENEL_ILK_K içinde olup olmadığı.
    global_prediction: str | None = None
    in_global_top: bool | None = None


# B3 (açık küme): sadece 4 şık arasından seçtirince model hiçbirine benzemeyen bir işarete bile
# şıklardan birini %100 güvenle verir (ör. 'kitap' işareti -> "aile"). Seçilen şık modelin 226 kelime
# arasındaki ilk K tahmininde değilse güven, o şıkkın genel olasılığına düşürülür; backend %50 altını
# "İşaret tanınamadı" diye reddeder. K=5: model kararsızken (kalem 2. sırada) doğru cevap korunur.
GENEL_ILK_K = 5


_log = logging.getLogger("uvicorn.error")


def _hata(mesaj: str):
    _log.warning("422: %s", mesaj)
    raise HTTPException(status_code=422, detail=mesaj)


def _kareleri_dogrula(frames: list) -> np.ndarray:
    try:
        arr = np.asarray(frames, dtype=np.float32)
    except ValueError:
        _hata(f"Karelerin her biri {N_NOKTA} noktadan, her nokta [x, y] değerinden oluşmalı.")
    if arr.ndim != 3 or arr.shape[1:] != (N_NOKTA, 2):
        _hata(f"frames boyutu (kare, {N_NOKTA}, 2) olmalı, gelen: {tuple(arr.shape)}")
    t = arr.shape[0]
    if not MIN_KARE <= t <= MAX_KARE:
        _hata(f"Kare sayısı {MIN_KARE}–{MAX_KARE} arasında olmalı, gelen: {t}")
    if not np.isfinite(arr).all():
        _hata("frames içinde NaN veya sonsuz değer var.")
    vucut_var = arr[:, :N_VUCUT].any(axis=(1, 2))
    if vucut_var.mean() < MIN_VUCUT_ORANI:
        _hata("Karelerin çoğunda vücut bulunamadı. Kişi kadrajda olmalı.")
    return arr


def _isaret_adi(aday: str) -> str | None:
    """Adayı AUTSL adına çevirir. Fiil kökleri mastar hâliyle eşleşir: bak -> bakmak, gor -> gormek.

    Backend kökleri (öğrencinin öğrendiği kelimeler) gönderebiliyor; AUTSL'de fiiller mastar hâlinde.
    """
    etiketler = _durum["etiket_kumesi"]
    a = kok.ascii_kok(aday.strip()).replace(" ", "_")
    for ad in (a, a + "mek", a + "mak"):
        if ad in etiketler:
            return ad
    return None


def _adaylari_dogrula(candidates: list[str] | None) -> dict[str, str] | None:
    """Gelen ad -> AUTSL adı. AUTSL'de olmayan adaylar (ör. 'git', 'kütüphane') atlanır;
    en az 2 tanınabilir aday kalmazsa 422."""
    if candidates is None:
        return None
    candidates = list(dict.fromkeys(a.strip() for a in candidates))  # tekrarları at, sırayı koru
    eslesen: dict[str, str] = {}
    for a in candidates:
        ad = _isaret_adi(a)
        if ad and ad not in eslesen.values():
            eslesen[a] = ad
    bilinmeyen = [a for a in candidates if a not in eslesen]
    if bilinmeyen:
        _log.info("AUTSL'de olmayan adaylar atlandı: %s", bilinmeyen)
    if len(eslesen) < 2:
        if bilinmeyen:
            _hata(f"AUTSL listesinde olmayan aday(lar): {bilinmeyen}; en az 2 tanınabilir aday gerekli. "
                  "Liste için GET /ml/words")
        _hata("En az 2 farklı aday gerekli (ya da candidates alanını hiç göndermeyin).")
    return eslesen


@router.get("/health")
def health():
    return {
        "status": "ready" if "model" in _durum else "loading",
        "word_count": len(_durum.get("etiketler", [])),
        "model_load_seconds": _durum.get("yukleme_sn"),
    }


@router.get("/words", response_model=list[str])
def words():
    return _durum["etiketler"]


@router.post("/recognize", response_model=RecognizeResponse)
def recognize(req: RecognizeRequest):
    # `def` (async değil): FastAPI bunu thread havuzunda çalıştırır, model çağrısı
    # olay döngüsünü bloklamaz.
    kps = _kareleri_dogrula(req.frames)
    eslesen = _adaylari_dogrula(req.candidates)
    model, etiketler = _durum["model"], _durum["etiketler"]
    if not eslesen:
        sonuc = predict(model, etiketler, kps, None, req.top)
        return RecognizeResponse(prediction=sonuc[0][0], confidence=round(sonuc[0][1], 4),
                                 scores={w: round(p, 4) for w, p in sonuc})

    geri = {ad: gelen for gelen, ad in eslesen.items()}  # cevap, backend'in gönderdiği adla döner
    aday_sonuc = predict(model, etiketler, kps, list(eslesen.values()), len(eslesen))
    genel = predict(model, etiketler, kps, None, len(etiketler))
    genel_sira = [w for w, _ in genel]
    genel_p = dict(genel)
    secilen, guven = aday_sonuc[0]
    ilk_k_icinde = secilen in genel_sira[:GENEL_ILK_K]
    if not ilk_k_icinde:
        _log.info("Açık küme: seçilen '%s' genel ilk %d'de değil (genel ilk: %s %%%.0f), güven %.2f -> %.4f",
                  secilen, GENEL_ILK_K, genel[0][0], genel[0][1] * 100, guven, genel_p[secilen])
        guven = genel_p[secilen]
    return RecognizeResponse(
        prediction=geri[secilen],
        confidence=round(guven, 4),
        scores={geri[w]: round(p, 4) for w, p in aday_sonuc},
        global_prediction=genel[0][0],
        in_global_top=ilk_k_icinde,
    )


# --------------------------------------------------------------------------- #
# B4: kök analizi, B5: metin uyarlama (backend HttpMlService.AdaptAsync)
# --------------------------------------------------------------------------- #
class RootsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    known_roots: list[str] = Field(default_factory=list, description="Öğrencinin öğrendiği kökler")
    known_word_count: int | None = Field(
        None, ge=0, description="Öğrencinin bildiği kelime sayısı (yoksa 150). Temel listenin ilk N'i bilinir sayılır")


class AdaptRequest(RootsRequest):
    new_word_limit: float = Field(0.1, gt=0, le=1, description="Yeni kelime oranı üst sınırı (0.1 = %10)")
    target_words: list[str] = Field(
        default_factory=list, description="Öğretmenin metinde geçmesini istediği kelimeler (zorlanılan kelimeler)")


@router.post("/roots")
def roots(req: RootsRequest):
    """Metindeki her kelimenin kökü, eki, ek anlamı ve öğrenci için yeni olup olmadığı."""
    bilinen = kok.bilinen_kume(req.known_roots, req.known_word_count)
    kelimeler = kok.analiz_et(req.text, bilinen)
    return {"words": [k.sozlesme() for k in kelimeler], "new_word_ratio": round(kok.yeni_oran(kelimeler), 4)}


@router.post("/adapt")
def adapt(req: AdaptRequest):
    """Metni öğrencinin seviyesine uyarlar ve 4 şıklı sorular üretir (şıklar işaretle cevaplanabilir)."""
    try:
        sonuc = uyarlama.uyarla(req.text, req.known_roots, req.new_word_limit, req.known_word_count, req.target_words)
    except llm.LlmHatasi as e:
        _log.warning("Uyarlama başarısız: %s", e)
        raise HTTPException(status_code=503, detail=f"Metin uyarlanamadı: {e}") from e
    return sonuc.sozlesme()


app.include_router(router)
