"""İşaret dizisi bölütleme (Ek Köprüsü, "İşaretten Türkçeye").

Sürekli işaret dili çevirisi DEĞİL: hedef cümle ve işaret sayısı önceden biliniyor. Kayıt, ellerin
durakladığı yerlerden `n` parçaya bölünür; her parça mevcut tek işaret modeliyle, o pozisyonun aday
kümesi içinden tanınır (ml/servis.py, POST /ml/recognize_sequence).

Yöntem: ellerin kareden kareye ortalama yer değiştirmesi (hareket enerjisi), yumuşatılır. Eşiğin
üstündeki kareler "işaret yapılıyor", altı "duraklama". Parça sayısı n'den fazlaysa en kısa aralıklar
birleştirilir, azsa en uzun parça ikiye bölünür. Hiç hareket bulunamazsa kayıt eşit bölünür.
"""

from __future__ import annotations

import numpy as np

N_VUCUT = 33
MIN_PARCA = 10        # tanıma modeli en az 10 kare istiyor (ml/servis.py MIN_KARE)
BOSLUK_BIRLESTIR = 6  # 0,2 sn'den kısa duraklama işaretin parçası sayılır
YUMUSATMA = 5


def hareket_enerjisi(kps: np.ndarray) -> np.ndarray:
    """(T, 75, 2) -> (T,) ellerin kareden kareye ortalama yer değiştirmesi; el yoksa 0."""
    eller = kps[:, N_VUCUT:]
    var = eller.any(axis=2)  # (T, 42) nokta bulundu mu
    enerji = np.zeros(len(kps), dtype=np.float32)
    for t in range(1, len(kps)):
        ortak = var[t] & var[t - 1]
        if ortak.any():
            enerji[t] = np.linalg.norm(eller[t, ortak] - eller[t - 1, ortak], axis=1).mean()
    if len(enerji) >= YUMUSATMA:
        enerji = np.convolve(enerji, np.ones(YUMUSATMA) / YUMUSATMA, mode="same").astype(np.float32)
    return enerji


def _parcalar(aktif: np.ndarray) -> list[list[int]]:
    parcalar, bas = [], None
    for t, a in enumerate(aktif):
        if a and bas is None:
            bas = t
        elif not a and bas is not None:
            parcalar.append([bas, t])
            bas = None
    if bas is not None:
        parcalar.append([bas, len(aktif)])
    return parcalar


def _esit(t: int, n: int) -> list[tuple[int, int]]:
    sinirlar = np.linspace(0, t, n + 1).round().astype(int)
    return [(int(sinirlar[i]), int(sinirlar[i + 1])) for i in range(n)]


def bolutle(kps: np.ndarray, n: int) -> list[tuple[int, int]]:
    """Kaydı n işarete böler: [(başlangıç, bitiş), ...] (bitiş hariç). Her parça en az MIN_PARCA kare."""
    t = len(kps)
    if n <= 0:
        return []
    enerji = hareket_enerjisi(kps)
    tepe = float(np.percentile(enerji, 90)) if t else 0.0
    if tepe <= 1e-6:
        parcalar = []
    else:
        parcalar = _parcalar(enerji > 0.25 * tepe)
        birlesik: list[list[int]] = []
        for p in parcalar:  # kısa duraklamaları birleştir
            if birlesik and p[0] - birlesik[-1][1] < BOSLUK_BIRLESTIR:
                birlesik[-1][1] = p[1]
            else:
                birlesik.append(p)
        parcalar = [p for p in birlesik if p[1] - p[0] >= 3]
    if not parcalar:
        return [_genislet(a, b, t) for a, b in _esit(t, n)]
    while len(parcalar) > n:  # en kısa aralığı kapat
        i = min(range(len(parcalar) - 1), key=lambda k: parcalar[k + 1][0] - parcalar[k][1])
        parcalar[i:i + 2] = [[parcalar[i][0], parcalar[i + 1][1]]]
    while len(parcalar) < n:  # en uzun parçayı ikiye böl
        i = max(range(len(parcalar)), key=lambda k: parcalar[k][1] - parcalar[k][0])
        a, b = parcalar[i]
        if b - a < 2:
            return [_genislet(x, y, t) for x, y in _esit(t, n)]
        orta = (a + b) // 2
        parcalar[i:i + 1] = [[a, orta], [orta, b]]
    return [_genislet(a, b, t) for a, b in parcalar]


def _genislet(a: int, b: int, t: int) -> tuple[int, int]:
    """Parçayı ortasından en az MIN_PARCA kareye genişletir (kayıt sınırları içinde)."""
    if b - a >= MIN_PARCA or t <= MIN_PARCA:
        return (max(0, a), min(t, b)) if b - a >= MIN_PARCA else (0, t)
    eksik = MIN_PARCA - (b - a)
    a = max(0, a - eksik // 2 - eksik % 2)
    b = min(t, a + MIN_PARCA)
    a = max(0, b - MIN_PARCA)
    return a, b
