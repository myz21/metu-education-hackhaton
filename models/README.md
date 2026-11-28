# Model dosyaları

Bu klasördeki dosyalar Git LFS ile tutulur. Klonladıktan sonra:

```bash
git lfs install
git lfs pull
```

| Dosya | Ne işe yarar | Kaynak | Lisans |
|---|---|---|---|
| `autsl_slgcn.ckpt` | TİD kelime tanıma modeli (SL-GCN, 226 AUTSL kelimesi, MediaPipe iskelet noktalarıyla çalışır) | [AI4Bharat/OpenHands](https://github.com/AI4Bharat/OpenHands) release `checkpoints_v1/autsl_slgcn.zip` | Kod Apache-2.0. Model, [AUTSL](https://cvml.ankara.edu.tr/datasets/) veri setiyle eğitilmiş (akademik ve ticari olmayan kullanım) |
| `holistic_landmarker.task` | MediaPipe Holistic: vücut ve el noktalarını çıkarır | [Google MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/holistic_landmarker) | Apache-2.0 |

Kullanım için: `tid/core.py`
