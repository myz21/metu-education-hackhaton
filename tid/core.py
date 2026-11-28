"""TİD (Türk İşaret Dili) kelime tanıma çekirdeği.

OpenHands'in AUTSL üzerinde eğitilmiş SL-GCN ağırlıklarını güncel PyTorch ve
MediaPipe Tasks (HolisticLandmarker) ile çalıştırır.

Boru hattı (OpenHands eğitimindekiyle birebir aynı):
  1. MediaPipe Holistic -> 33 vücut + 21 sol el + 21 sağ el = 75 nokta (x, y)
  2. Bu 75 noktadan 27'si seçilir (mediapipe_holistic_minimal_27)
  3. Tüm klip, iki omzun ortasına göre merkezlenir ve omuz genişliğine bölünür
  4. SL-GCN -> 226 AUTSL kelimesi için skor
"""

from __future__ import annotations

import csv
import pickle
import types
import urllib.request
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

from .sl_gcn import DecoupledGCN

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CKPT = ROOT / "models" / "autsl_slgcn.ckpt"
HOLISTIC_TASK = ROOT / "models" / "holistic_landmarker.task"
HOLISTIC_URL = (
    "https://storage.googleapis.com/mediapipe-models/holistic_landmarker/"
    "holistic_landmarker/float16/latest/holistic_landmarker.task"
)
LABELS_CSV = Path(__file__).resolve().parent / "data" / "SignList_ClassId_TR_EN.csv"

# OpenHands: PoseSelect(preset="mediapipe_holistic_minimal_27")
MINIMAL_27 = [0, 2, 5, 11, 12, 13, 14, 33, 37, 38, 41, 42, 45, 46, 49, 50,
              53, 54, 58, 59, 62, 63, 66, 67, 70, 71, 74]
SHOULDERS = (3, 4)  # 27 noktalı dizideki sol/sağ omuz indeksleri

# OpenHands autsl/sl_gcn/config.yaml
INWARD_EDGES = [[2, 0], [1, 0], [0, 3], [0, 4], [3, 5], [4, 6], [5, 7], [6, 17],
                [7, 8], [7, 9], [9, 10], [7, 11], [11, 12], [7, 13], [13, 14],
                [7, 15], [15, 16], [17, 18], [17, 19], [19, 20], [17, 21],
                [21, 22], [17, 23], [23, 24], [17, 25], [25, 26]]


# --------------------------------------------------------------------------- #
# Model
# --------------------------------------------------------------------------- #
class FC(nn.Module):
    def __init__(self, n_features: int, num_class: int):
        super().__init__()
        self.dropout = nn.Dropout(0.2)
        self.classifier = nn.Linear(n_features, num_class)

    def forward(self, x):
        return self.classifier(self.dropout(x))


class SLGCNClassifier(nn.Module):
    def __init__(self, num_class: int = 226):
        super().__init__()
        self.encoder = DecoupledGCN(
            in_channels=2,
            graph_args={"num_nodes": 27, "inward_edges": INWARD_EDGES},
        )
        self.decoder = FC(self.encoder.n_out_features, num_class)

    def forward(self, x):
        return self.decoder(self.encoder(x))


def _safe_load_lightning_ckpt(path: Path) -> dict:
    """Lightning checkpoint'ini kod çalıştırmadan yükler.

    Dosya pickle formatında. Sadece tensör yapı taşlarına izin veriliyor.
    Lightning callback nesneleri boş bir sınıfa eşleniyor, gerisi reddediliyor.
    """
    allowed = {
        ("collections", "OrderedDict"),
        ("torch._utils", "_rebuild_tensor_v2"),
        ("torch", "FloatStorage"),
        ("torch", "LongStorage"),
    }

    class _Stub:
        def __init__(self, *a, **k):
            pass

        def __setstate__(self, state):
            self.state = state

    class _Unpickler(pickle.Unpickler):
        def find_class(self, module, name):
            if (module, name) in allowed:
                return super().find_class(module, name)
            if module.startswith("pytorch_lightning.callbacks"):
                return _Stub
            raise pickle.UnpicklingError(f"izin verilmeyen nesne: {module}.{name}")

    pm = types.ModuleType("restricted_pickle")
    pm.Unpickler = _Unpickler
    pm.load = pickle.load
    return torch.load(path, map_location="cpu", weights_only=False, pickle_module=pm)


def load_model(ckpt_path: Path | str = DEFAULT_CKPT) -> SLGCNClassifier:
    ckpt = _safe_load_lightning_ckpt(Path(ckpt_path))
    state = {k.removeprefix("model."): v for k, v in ckpt["state_dict"].items()}
    model = SLGCNClassifier(num_class=state["decoder.classifier.weight"].shape[0])
    model.load_state_dict(state, strict=True)
    model.eval()
    return model


def load_labels() -> list[str]:
    with open(LABELS_CSV, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    return [r["TR"] for r in sorted(rows, key=lambda r: int(r["ClassId"]))]


# --------------------------------------------------------------------------- #
# MediaPipe
# --------------------------------------------------------------------------- #
def ensure_holistic_task() -> Path:
    if not HOLISTIC_TASK.exists():
        HOLISTIC_TASK.parent.mkdir(parents=True, exist_ok=True)
        print(f"MediaPipe modeli indiriliyor: {HOLISTIC_URL}")
        urllib.request.urlretrieve(HOLISTIC_URL, HOLISTIC_TASK)
    return HOLISTIC_TASK


def create_holistic():
    """VIDEO modunda HolisticLandmarker (kareler zaman damgasıyla verilir)."""
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision

    opts = vision.HolisticLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(ensure_holistic_task())),
        running_mode=vision.RunningMode.VIDEO,
    )
    return vision.HolisticLandmarker.create_from_options(opts)


def _xy(landmarks, n: int) -> np.ndarray:
    if not landmarks:
        return np.zeros((n, 2), dtype=np.float32)
    return np.array([[p.x, p.y] for p in landmarks], dtype=np.float32)


def frame_keypoints(result) -> np.ndarray:
    """HolisticLandmarkerResult -> (75, 2): 33 vücut + 21 sol el + 21 sağ el.

    Eğitimdeki gibi, bulunamayan bileşen sıfırla doldurulur.
    """
    return np.concatenate([
        _xy(result.pose_landmarks, 33),
        _xy(result.left_hand_landmarks, 21),
        _xy(result.right_hand_landmarks, 21),
    ])


def video_keypoints(video_path: Path | str, holistic=None) -> np.ndarray:
    """Video dosyası -> (T, 75, 2)."""
    import cv2
    import mediapipe as mp

    own = holistic is None
    holistic = holistic or create_holistic()
    cap = cv2.VideoCapture(str(video_path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frames, i = [], 0
    # VIDEO modu, aynı landmarker için artan zaman damgası ister.
    # Birden çok video işlenirken kaldığı yerden devam ediyoruz.
    t0 = getattr(holistic, "_tid_last_ts", -1) + 1
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            ts = t0 + int(i * 1000 / fps)
            res = holistic.detect_for_video(img, ts)
            holistic._tid_last_ts = ts
            frames.append(frame_keypoints(res))
            i += 1
    finally:
        cap.release()
        if own:
            holistic.close()
    if not frames:
        raise ValueError(f"Videodan kare okunamadı: {video_path}")
    return np.stack(frames)


# --------------------------------------------------------------------------- #
# Ön işleme + tahmin
# --------------------------------------------------------------------------- #
def preprocess(kps75: np.ndarray) -> torch.Tensor:
    """(T, 75, 2) -> model girdisi (1, 2, T, 27)."""
    x = torch.from_numpy(np.asarray(kps75, dtype=np.float32)[:, MINIMAL_27])  # T,V,C
    # CenterAndScaleNormalize (klip düzeyinde, OpenHands ile aynı)
    p1, p2 = x[:, SHOULDERS[0]], x[:, SHOULDERS[1]]
    center = ((p1 + p2) / 2).mean(0)
    dist = torch.sqrt(((p1 - p2) ** 2).sum(-1)).mean()
    scale = 1.0 / dist
    if torch.isfinite(scale):
        x = (x - center) * scale
    return x.permute(2, 0, 1).unsqueeze(0)  # 1,C,T,V


@torch.no_grad()
def predict(model, labels, kps75, candidates: list[str] | None = None, top_k=5):
    """Skorları döndürür: [(kelime, olasılık), ...].

    `candidates` verilirse olasılıklar sadece bu kelimeler arasında hesaplanır
    (demodaki "4 seçenekten hangisi?" senaryosu).
    """
    logits = model(preprocess(kps75))[0]
    if candidates:
        unknown = [c for c in candidates if c not in labels]
        if unknown:
            raise ValueError(f"AUTSL listesinde olmayan kelime(ler): {unknown}")
        idx = [labels.index(c) for c in candidates]
        probs = torch.softmax(logits[idx], 0)
        pairs = [(candidates[i], float(p)) for i, p in enumerate(probs)]
    else:
        probs = torch.softmax(logits, 0)
        pairs = [(labels[i], float(probs[i])) for i in range(len(labels))]
    return sorted(pairs, key=lambda t: -t[1])[:top_k]
