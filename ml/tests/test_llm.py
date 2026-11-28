"""Gemini istemcisi testleri: önbellek, kota (429) beklemesi, yedek model. Sahte HTTP, internet gerekmez."""

import json

import httpx
import pytest

from ml import llm


def gemini_cevabi(metin: dict) -> dict:
    return {"candidates": [{"content": {"parts": [{"text": json.dumps(metin)}]}}]}


@pytest.fixture
def sahte_gemini(monkeypatch, tmp_path):
    """Model adına göre cevap veren sahte Gemini. cagrilar: istenen modellerin listesi."""
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)
    monkeypatch.setattr(llm, "_bekleme", {})
    monkeypatch.setenv("GEMINI_API_KEY", "test-anahtari")
    monkeypatch.delenv("KOPRU_LLM_SADECE_ONBELLEK", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.setattr(llm.time, "sleep", lambda _: None)
    durum = {"cagrilar": [], "kotasi_dolan": set()}

    def isle(request: httpx.Request) -> httpx.Response:
        model = request.url.path.split("/models/")[1].split(":")[0]
        durum["cagrilar"].append(model)
        assert request.headers["x-goog-api-key"] == "test-anahtari"
        if model in durum["kotasi_dolan"]:
            return httpx.Response(429, json={"error": {"code": 429, "details": [{"retryDelay": "3600s"}]}})
        return httpx.Response(200, json=gemini_cevabi({"model": model}))

    gercek_client = httpx.Client
    monkeypatch.setattr(llm.httpx, "Client", lambda **kw: gercek_client(transport=httpx.MockTransport(isle), **kw))
    return durum


def test_onbellek_ikinci_istekte_aga_cikmaz(sahte_gemini):
    assert llm.json_uret("sistem", "istem") == {"model": llm.VARSAYILAN_MODELLER[0]}
    assert llm.json_uret("sistem", "istem") == {"model": llm.VARSAYILAN_MODELLER[0]}
    assert len(sahte_gemini["cagrilar"]) == 1


def test_kotasi_dolan_model_beklemeye_alinir(sahte_gemini):
    ilk, ikinci = llm.VARSAYILAN_MODELLER[:2]
    sahte_gemini["kotasi_dolan"].add(ilk)
    assert llm.json_uret("s", "istem 1") == {"model": ikinci}
    assert sahte_gemini["cagrilar"] == [ilk, ikinci]          # 429'da aynı model tekrar denenmedi
    llm.json_uret("s", "istem 2")
    assert sahte_gemini["cagrilar"][2:] == [ikinci]           # beklemedeki model hiç denenmedi


def test_tum_modeller_beklemedeyse_anlasilir_hata(sahte_gemini):
    sahte_gemini["kotasi_dolan"].update(llm.VARSAYILAN_MODELLER)
    with pytest.raises(llm.LlmHatasi, match="kota"):
        llm.json_uret("s", "istem")
    with pytest.raises(llm.LlmHatasi, match="beklemede"):
        llm.json_uret("s", "başka istem")
    assert len(sahte_gemini["cagrilar"]) == len(llm.VARSAYILAN_MODELLER)  # ikinci istekte ağa çıkılmadı


def test_cevrimdisi_mod_onbellekte_yoksa_hata(sahte_gemini, monkeypatch):
    llm.json_uret("s", "önbellekte")
    monkeypatch.setenv("KOPRU_LLM_SADECE_ONBELLEK", "1")
    assert llm.json_uret("s", "önbellekte")["model"]
    with pytest.raises(llm.LlmHatasi, match="Çevrimdışı"):
        llm.json_uret("s", "yeni istek")


def test_anahtar_yoksa_hata(sahte_gemini, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY")
    with pytest.raises(llm.LlmHatasi, match="GEMINI_API_KEY"):
        llm.json_uret("s", "istem")
