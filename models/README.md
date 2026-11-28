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

---

## Kullandığımız modelin testi

AUTSL test setinden, eğitimde hiç yer almamış bir kişinin 11 videosuyla denendi (`python -m tid.predict_video`):

| Mod | Sonuç |
|---|---|
| 226 kelime arasından | **10/11 doğru**. Yanlış bilinen tek video "kalem": %61 "onlar", ikinci tahmin %39 "kalem" |
| 4 aday arasından (demo senaryosu) | **3/3 doğru**, "kalem" dahil, hepsi %100 |
| Hız (CPU) | MediaPipe ~2 sn / 2 sn'lik video, model ~0,05 sn |

Ön işleme OpenHands eğitimiyle birebir aynı olmalı:
- 75 nokta (33 vücut + 21 sol el + 21 sağ el), sadece x ve y
- Bunlardan 27'si seçilir (`mediapipe_holistic_minimal_27`)
- Klip, omuzların ortasına göre merkezlenir ve omuz genişliğine bölünür
- Bulunamayan el sıfırla doldurulur

> MediaPipe'ın eski `mp.solutions.holistic` arayüzü güncel sürümlerde (0.10.3x) kaldırıldı. Kodumuz yeni `HolisticLandmarker` (Tasks API) kullanıyor.

---

## Araştırılan TİD modelleri

Hepsi AUTSL'deki 226 kelime üzerinde **kelime düzeyinde** çalışıyor. İşaret dilindeki cümleyi Türkçeye çeviren, kullanıma hazır bir model bulamadık.

### Ağırlıkları yayınlanmış olanlar

| Model | Girdi | Ağırlıklar | Lisans | Not |
|---|---|---|---|---|
| **OpenHands SL-GCN** (kullandığımız) | MediaPipe iskelet | [autsl_slgcn.zip](https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/autsl_slgcn.zip) | Apache-2.0 | En doğru OpenHands modeli. Hafif, CPU'da çalışıyor |
| OpenHands BiLSTM | MediaPipe iskelet | [autsl_lstm.zip](https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/autsl_lstm.zip) | Apache-2.0 | En hafifi, doğruluğu daha düşük |
| OpenHands BERT | MediaPipe iskelet | [autsl_bert.zip](https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/autsl_bert.zip) | Apache-2.0 | |
| OpenHands ST-GCN | MediaPipe iskelet | [autsl_stgcn.zip](https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/autsl_stgcn.zip) | Apache-2.0 | |
| **SAM-SLR** | RGB + derinlik + iskelet | [Google Drive](https://drive.google.com/drive/folders/1VcbTfnRa95XYxRB6JPdTiHvIzipqQeW3?usp=sharing) | CC0 | ChaLearn LAP 2021 (CVPR 2021) yarışmasının iki kategorisinde de birinci. Birden çok modelin birleşimi, GPU istiyor, canlı demo için ağır. [Repo](https://github.com/jackyjsy/CVPR21Chal-SLR) |
| USTC ChaLearn 2021 | RGB + iskelet | [Google Drive](https://drive.google.com/drive/folders/1KL0KQyvanNc_WsFU4D1Eg1zhMSt4aWXT) | Belirtilmemiş | HRNet ile ağır bir ön işleme hattı istiyor. [Repo](https://github.com/ustc-slr/ChaLearn-2021-ISLR-Challenge) |
| VideoMAE-AUTSL | Ham video (16 kare) | [Hugging Face](https://huggingface.co/marcm07/VideoMAE-AUTSL-16frames) | Belirtilmemiş | `transformers` ile kolay yükleniyor ama model kartı boş, doğruluğu bilinmiyor. 30 karelik ve ViViT sürümleri de var |

OpenHands'in dört modeli için sınıf numarası ve kelime eşleşmesi: [autsl_metadata.zip](https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/autsl_metadata.zip). Kelime listesi `tid/data/SignList_ClassId_TR_EN.csv` dosyasına kopyalandı.

### Ağırlıkları yayınlanmamış olanlar

| Model | Durum |
|---|---|
| **TSLFormer** (Eskişehir Teknik Ü., 2025) | MediaPipe iskelet noktalarıyla çalışan hafif bir Transformer. [Repoda](https://github.com/drkcdlc/TSLFormer) sadece eğitim notebook'u ve demo kodu var. [Makale](https://arxiv.org/abs/2505.07890) |
| ai-forever TrainingStrategiesISLR (2025) | AUTSL'de %95,8'e kadar doğruluk bildiriyor (MViTv2). Sadece eğitim ayarları paylaşılmış. [Repo](https://github.com/ai-forever/TrainingStrategiesISLR) |

### Veri setleri

| Veri seti | Açıklama |
|---|---|
| [AUTSL](https://arxiv.org/abs/2008.00932) (Ankara Ü.) | 43 kişi, 226 işaret, ~38 bin video. Resmî indirme kayıt gerektiriyor |
| [aipieces/AUTSL](https://huggingface.co/datasets/aipieces/AUTSL) (Hugging Face) | AUTSL'in herkese açık kopyası. Test videoları 200–500 MB'lık 8 zip parçası hâlinde. Örnek videolarımızı buradan aldık |
| [MediaPipe Marked AUTSL](https://www.kaggle.com/datasets/kutayertrk/mediapipe-marked-autsl) (Kaggle) | AUTSL videolarından MediaPipe ile çıkarılmış hazır iskelet noktaları. Kendi modelimizi eğitmek gerekirse en hızlı başlangıç noktası |

### Neden OpenHands SL-GCN?

1. Ağırlıkları indirilebilir ve lisansı açık.
2. Girdisi MediaPipe iskelet noktaları. Tarayıcıda MediaPipe JS ile nokta çıkarıp sunucuya video yerine sadece koordinat gönderebiliyoruz (KVKK açısından önemli).
3. Hafif: 4,7 milyon parametre, CPU'da 0,05 saniyede tahmin.
4. Doğruluğu yeterli. AUTSL'de sonuçlar 2021'den beri %95 civarında. Biz de 226 değil 4 aday arasından seçtirdiğimiz için daha yeni bir modele ihtiyaç yok.

**Riskler ve yedekler:**
- Model 2021 sürümleriyle (PyTorch Lightning 1.4) eğitildi. Bu yüzden OpenHands kütüphanesini kurmak yerine sadece model kodunu `tid/sl_gcn.py` içine aldık. Güncel PyTorch ile çalışıyor.
- AUTSL'de olmayan kelimeler (ör. "kütüphane") için yedek: DTW ile şablon eşleştirme ya da modelin gömme vektörleriyle en yakın komşu.
- Gerekirse MediaPipe Marked AUTSL verisiyle TSLFormer benzeri bir model GPU'da yaklaşık bir saatte eğitilebilir.
