# ML servisi (B: yapay zekâ)

`tid/` paketindeki SL-GCN modelini HTTP üzerinden sunar. Tarayıcı videoyu değil, MediaPipe ile çıkardığı iskelet noktalarını gönderir; görüntü sunucuya hiç gelmez.

## Dosya sahipliği (merge çakışması olmasın diye)

| Sahibi | Klasörler |
|---|---|
| **B (yapay zekâ)** | `ml/`, `tid/`, `models/`, `frontend/src/sign/` |
| **A (ürün)** | geri kalan her şey: `backend/`, `frontend/` (sign hariç), kök dosyalar (`.gitignore`, `README.md`, `docker-compose.yml`, `DESIGN.md`...) |

- B kök dosyalara dokunmaz. B'nin ignore kuralları `ml/.gitignore` içinde.
- B'nin yerel dosyaları: `ml/.venv`, `ml/.env`, `ml/sonuclar/` ve `_local/ornek_videolar/`. `_local/` kök `.gitignore`'da zaten var.
- Kök dosyada bir değişiklik gerekirse (ör. `docker-compose.yml`'a `ml` servisi eklemek) A'ya söylenir, A ekler.
- **Tek istisna:** B2'nin soru ekranına bağlanması için A'nın `frontend/src/features/questions/SignAnswer.tsx` dosyasına birkaç satır eklendi. A'ya haber verilerek, A'nın onayıyla yapıldı. Hangi satırların değiştiği ve sonrası için kural: [frontend/src/sign/README.md](../frontend/src/sign/README.md).

## Kurulum ve çalıştırma

Repo kökünden (Python 3.11):

```powershell
py -3.11 -m venv ml\.venv
ml\.venv\Scripts\Activate.ps1
pip install -r ml/requirements.txt
git lfs pull                                   # models/ altındaki ağırlıklar
python -m uvicorn ml.servis:app --port 8000
```

Swagger arayüzü: http://127.0.0.1:8000/docs

> Windows'ta istemcilerde `localhost` yerine `127.0.0.1` kullanın. `localhost` önce IPv6 denediği için her istek ~2 sn gecikiyor.

### Backend ile bağlama

Backend'deki `HttpMlService` bu servisle aynı sözleşmeyi kullanır. Mock yerine gerçek servise geçmek için backend'de:

```
Ml__UseMock=false
Ml__BaseUrl=http://127.0.0.1:8000/ml/        # docker-compose içinde: http://ml:8000/ml/
```

## Uç noktalar

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/ml/health` | `{"status": "ready", "word_count": 226, ...}` |
| GET | `/ml/words` | Modelin tanıdığı 226 AUTSL kelimesi (Türkçe karaktersiz: `ogretmen`) |
| POST | `/ml/recognize` | İskelet noktalarından kelime tahmini |
| POST | `/ml/adapt` | *(B5, henüz yok)* Metin uyarlama |

### `POST /ml/recognize`

İstek:
```jsonc
{
  "frames": [ [[0.51, 0.32], /* ... toplam 75 nokta */ ], /* ... her kare */ ],
  "candidates": ["okul", "kitap", "kalem", "ev"],   // isteğe bağlı
  "top": 5                                           // candidates yoksa kaç skor dönsün
}
```

Cevap:
```json
{ "prediction": "okul", "confidence": 0.9981, "scores": { "okul": 0.9981, "kitap": 0.0012, "ev": 0.0005, "kalem": 0.0002 } }
```

- **75 noktanın sırası:** 33 vücut (`poseLandmarks`), 21 sol el (`leftHandLandmarks`), 21 sağ el (`rightHandLandmarks`). MediaPipe Holistic'in normalize `x`, `y` değerleri (0–1); `z` gönderilmez. Tarayıcı tarafındaki tip: `frontend/src/sign/types.ts`.
- **Bulunamayan el:** 21 noktanın hepsi `[0, 0]`.
- **Görüntü aynalanmamış olmalı.** Ekranda ayna görüntüsü gösterilebilir, ama MediaPipe'a ham kare verilmeli; yoksa sol ve sağ el yer değiştirir.
- **`candidates` verilirse** olasılıklar sadece bu kelimeler arasında hesaplanır (4 şıklı soru senaryosu) ve toplamları 1 olur.
- **Hatalar `422` ve Türkçe `detail` mesajıyla döner:**
  - kare sayısı 10–300 dışında
  - boyut (kare, 75, 2) değil
  - karelerin yarısından fazlasında vücut yok
  - aday AUTSL listesinde değil

Örnek istek dosyası üretmek için (frontend/backend mock'u için kullanışlı):
```powershell
python -m ml.video_ile_test _local/ornek_videolar/okul__x.mp4 --istek-kaydet ml/ornek_istek.json
```

## Test

```powershell
python -m pytest ml/tests -q                         # birim testleri (videolar varsa uçtan uca test de çalışır)
python -m ml.video_ile_test _local/ornek_videolar    # çalışan servise videoları HTTP ile gönderir
python -m tid.predict_video _local/ornek_videolar --json ml/sonuclar/sonuc.json   # servissiz, doğrudan model
python -m ml.backend_ile_test                        # A'nın backend'i üzerinden uçtan uca (ön koşullar dosyanın başında)
```

`_local/ornek_videolar/` içindeki 11 AUTSL videosuyla HTTP üzerinden sonuçlar:

| Mod | Sonuç |
|---|---|
| 226 kelime arasından | 10/11 doğru. "kalem" yanlış: %68 "onlar", ikinci tahmin %32 "kalem" |
| 4 aday arasından | "kalem" de dahil doğru |
| Hız | İstek başına ~60 ms (model ~50 ms). Bir klip ~100–230 KB JSON |

## Bilinen sınırlama (B3'te ele alınacak)

Güven değeri tek başına güvenilir değil: rastgele noktalarla bile model bazen %99 güvenle bir kelime seçiyor. B3'te el görünürlüğü, hareket başlangıç/bitiş tespiti ve eşik kontrolü eklenecek. O zamana kadar demoda `candidates` ile 4 şık arasından seçtirmek daha güvenli.
