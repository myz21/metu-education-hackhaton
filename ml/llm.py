"""Gemini istemcisi + disk önbelleği (görev B5 ve B7).

- Anahtar: GEMINI_API_KEY (ortam değişkeni ya da ml/.env). Koda ve repoya asla yazılmaz.
- Önbellek: aynı istek (model + istem) tekrar gelirse Gemini'ye gidilmez, ml/.cache/llm/ altından
  okunur. İnternet kesilse de daha önce üretilen uyarlamalar çalışır (demo güvencesi).
- KOPRU_LLM_SADECE_ONBELLEK=1 iken hiç ağa çıkılmaz; önbellekte yoksa hata verir.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import time
from pathlib import Path

import httpx

ML_DIR = Path(__file__).resolve().parent
CACHE_DIR = ML_DIR / ".cache" / "llm"
BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
VARSAYILAN_MODELLER = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]
GECICI_HATALAR = {408, 500, 502, 503, 504}  # 429 (kota) ayrıca ele alınıyor: model beklemeye alınır

_log = logging.getLogger("uvicorn.error")


class LlmHatasi(Exception):
    pass


def _env_yukle() -> None:
    """ml/.env dosyasını okur (python-dotenv bağımlılığı olmadan). Gerçek ortam değişkenleri önceliklidir."""
    yol = ML_DIR / ".env"
    if not yol.exists():
        return
    for satir in yol.read_text(encoding="utf-8-sig").splitlines():
        satir = satir.strip()
        if not satir or satir.startswith("#") or "=" not in satir:
            continue
        ad, deger = satir.removeprefix("export ").split("=", 1)
        ad, deger = ad.strip(), deger.strip().strip('"').strip("'")
        if ad and deger and ad not in os.environ:
            os.environ[ad] = deger


_env_yukle()


def _modeller() -> list[str]:
    ana = os.getenv("GEMINI_MODEL")
    return ([ana] if ana else []) + [m for m in VARSAYILAN_MODELLER if m != ana]


# Kotası dolan (429) modeller bu zamana kadar hiç denenmez: model -> time.monotonic() bitişi.
# Ücretsiz katmanda bazı modellerin günlük kotası 20 istek; dolunca her istekte boşuna beklemeyelim.
_bekleme: dict[str, float] = {}


def _bekleme_suresi(cevap: httpx.Response) -> float:
    """429 cevabındaki retryDelay ("49686s"), yoksa 60 sn."""
    try:
        for d in cevap.json().get("error", {}).get("details", []):
            if "retryDelay" in d:
                return float(str(d["retryDelay"]).rstrip("s"))
    except (ValueError, AttributeError):
        pass
    return 60.0


def _onbellek_yolu(model_grubu: str, sistem: str, istem: str) -> Path:
    h = hashlib.sha256(f"{model_grubu}\n{sistem}\n{istem}".encode()).hexdigest()
    return CACHE_DIR / f"{h}.json"


def json_uret(sistem: str, istem: str, *, sicaklik: float = 0.4, zaman_asimi: float = 60) -> dict:
    """Gemini'den JSON cevap alır. Önce önbelleğe bakar; geçici hatalarda yeniden dener ve yedek modele geçer."""
    yol = _onbellek_yolu("gemini", sistem, istem)
    if yol.exists():
        return json.loads(yol.read_text(encoding="utf-8"))
    if os.getenv("KOPRU_LLM_SADECE_ONBELLEK") == "1":
        raise LlmHatasi("Çevrimdışı mod: bu istek önbellekte yok.")

    anahtar = os.getenv("GEMINI_API_KEY")
    if not anahtar:
        raise LlmHatasi("GEMINI_API_KEY tanımlı değil (ml/.env dosyasına yazın).")

    govde = {
        "systemInstruction": {"parts": [{"text": sistem}]},
        "contents": [{"role": "user", "parts": [{"text": istem}]}],
        "generationConfig": {
            "temperature": sicaklik,
            "responseMimeType": "application/json",
            # Düşük düşünme: uyarlama için yeterli, cevap süresini ciddi kısaltıyor
            "thinkingConfig": {"thinkingLevel": os.getenv("GEMINI_THINKING_LEVEL", "low")},
        },
    }
    son_hata = "bilinmeyen hata"
    simdi = time.monotonic()
    modeller = [m for m in _modeller() if _bekleme.get(m, 0) <= simdi]
    if not modeller:
        en_yakin = min(_bekleme.values()) - simdi
        raise LlmHatasi(f"Gemini kotası doldu, tüm modeller beklemede (~{en_yakin / 3600:.1f} saat). "
                        "Önbellekteki metinler çalışmaya devam eder.")
    with httpx.Client(timeout=zaman_asimi) as http:
        for model in modeller:
            for deneme in range(3):
                try:
                    r = http.post(f"{BASE_URL}/models/{model}:generateContent",
                                  headers={"x-goog-api-key": anahtar}, json=govde)
                except httpx.TimeoutException:
                    son_hata = f"{model}: zaman aşımı"
                    continue
                except httpx.HTTPError as e:
                    son_hata = f"{model}: bağlantı hatası ({type(e).__name__})"
                    break
                if r.status_code == 200:
                    sonuc = _json_cikar(r.json())
                    CACHE_DIR.mkdir(parents=True, exist_ok=True)
                    yol.write_text(json.dumps(sonuc, ensure_ascii=False, indent=2), encoding="utf-8")
                    return sonuc
                son_hata = f"{model}: HTTP {r.status_code} {r.text[:200]}"
                if r.status_code == 400 and "thinking" in r.text.lower() and "thinkingConfig" in govde["generationConfig"]:
                    govde["generationConfig"].pop("thinkingConfig")  # model düşünme ayarını desteklemiyor
                    continue
                if r.status_code == 404:
                    break  # model yok, sıradakine geç
                if r.status_code == 429:
                    sure = _bekleme_suresi(r)
                    _bekleme[model] = time.monotonic() + sure
                    son_hata = f"{model}: kota doldu ({sure / 60:.0f} dk beklemede)"
                    break  # aynı modeli tekrar denemek boşuna, sıradakine geç
                if r.status_code not in GECICI_HATALAR:
                    raise LlmHatasi(son_hata)  # 400/401/403: tekrar denemek işe yaramaz
                time.sleep(2 ** deneme)
            _log.warning("LLM modeli başarısız, sıradakine geçiliyor: %s", son_hata)
    raise LlmHatasi(f"Gemini'ye ulaşılamadı: {son_hata}")


def _json_cikar(cevap: dict) -> dict:
    try:
        aday = cevap["candidates"][0]
        parcalar = [p["text"] for p in aday["content"]["parts"] if "text" in p and not p.get("thought")]
    except (KeyError, IndexError) as e:
        sebep = cevap.get("promptFeedback", {}).get("blockReason", "boş cevap")
        raise LlmHatasi(f"Gemini cevap vermedi: {sebep}") from e
    metin = "".join(parcalar).strip()
    metin = re.sub(r"^```(?:json)?\s*|\s*```$", "", metin)  # olası kod bloğu işaretleri
    try:
        return json.loads(metin)
    except json.JSONDecodeError as e:
        raise LlmHatasi(f"Gemini geçerli JSON döndürmedi: {metin[:200]}") from e
