"""Köprü morphology service: Turkish lemmatization with zeyrek."""
from functools import lru_cache
from typing import List

import logging

from fastapi import FastAPI
from pydantic import BaseModel

logging.getLogger("zeyrek").setLevel(logging.ERROR)

app = FastAPI(title="Köprü Morph Service")

_analyzer = None


def get_analyzer():
    global _analyzer
    if _analyzer is None:
        import zeyrek  # imported lazily so /health answers fast

        _analyzer = zeyrek.MorphAnalyzer()
    return _analyzer


def tr_lower(s: str) -> str:
    return s.replace("I", "ı").replace("İ", "i").lower()


class LemmatizeRequest(BaseModel):
    words: List[str]


class LemmaResult(BaseModel):
    word: str
    lemma: str
    candidates: List[str]


class LemmatizeResponse(BaseModel):
    results: List[LemmaResult]


@lru_cache(maxsize=20000)
def lemmatize_one(word: str) -> tuple:
    low = tr_lower(word)
    candidates: List[str] = []
    try:
        res = get_analyzer().lemmatize(low)
        # zeyrek returns [(word, [lemma1, lemma2, ...]), ...]
        for _w, lemmas in res:
            for l in lemmas:
                l2 = tr_lower(l)
                if l2 not in candidates:
                    candidates.append(l2)
    except Exception:
        candidates = []
    # Prefer shortest-unambiguous ordering as zeyrek gives; drop "unk"
    candidates = [c for c in candidates if c and c != "unk"]
    lemma = candidates[0] if candidates else low
    return lemma, tuple(candidates)


@app.on_event("startup")
def warm_up():
    # Loading zeyrek's lexicon takes several seconds; do it before accepting requests so the
    # first /lemmatize call doesn't time out in the backend (which would trigger the LLM fallback).
    lemmatize_one("kitaplar")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/lemmatize", response_model=LemmatizeResponse)
def lemmatize(req: LemmatizeRequest):
    out = []
    for w in req.words:
        lemma, cands = lemmatize_one(w)
        out.append(LemmaResult(word=w, lemma=lemma, candidates=list(cands)))
    return LemmatizeResponse(results=out)
