# ML servisi: TİD kelime tanıma (B1)

`tid/` paketindeki SL-GCN modelini HTTP üzerinden sunar. Tarayıcı videoyu değil, MediaPipe ile çıkardığı iskelet noktalarını gönderir; görüntü sunucuya hiç gelmez.

## Kurulum ve çalıştırma

Repo kökünden (Python 3.11):

```powershell
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r ml/requirements.txt
git lfs pull                                   # models/ altındaki ağırlıklar
python -m uvicorn ml.servis:app --port 8000
```

Swagger arayüzü: http://127.0.0.1:8000/docs

> Windows'ta istemcilerde `localhost` yerine `127.0.0.1` kullanın. `localhost` önce IPv6 denediği için her istek ~2 sn gecikiyor.

## Uç noktalar

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/saglik` | `{"durum": "hazir", "kelime_sayisi": 226, ...}` |
| GET | `/kelimeler` | Modelin tanıdığı 226 AUTSL kelimesi (Türkçe karaktersiz: `ogretmen`) |
| POST | `/tani` | İskelet noktalarından kelime tahmini |

### `POST /tani`

İstek:
```jsonc
{
  "kareler": [ [[0.51, 0.32], /* ... toplam 75 nokta */ ], /* ... her kare */ ],
  "adaylar": ["okul", "kitap", "kalem", "ev"],   // isteğe bağlı
  "top": 5                                         // adaylar yoksa kaç skor dönsün
}
```

Cevap:
```json
{ "tahmin": "okul", "guven": 0.9981, "skorlar": { "okul": 0.9981, "kitap": 0.0012, "ev": 0.0005, "kalem": 0.0002 } }
```

- **75 noktanın sırası:** 33 vücut (`poseLandmarks`), 21 sol el (`leftHandLandmarks`), 21 sağ el (`rightHandLandmarks`). MediaPipe Holistic'in normalize `x`, `y` değerleri (0–1); `z` gönderilmez.
- **Bulunamayan el:** 21 noktanın hepsi `[0, 0]`.
- **Görüntü aynalanmamış olmalı.** Ekranda ayna görüntüsü gösterilebilir, ama MediaPipe'a ham kare verilmeli; yoksa sol ve sağ el yer değiştirir.
- **`adaylar` verilirse** olasılıklar sadece bu kelimeler arasında hesaplanır (4 şıklı soru senaryosu) ve toplamları 1 olur.
- **Hatalar `422` ve Türkçe `detail` mesajıyla döner:**
  - kare sayısı 10–300 dışında
  - boyut (kare, 75, 2) değil
  - karelerin yarısından fazlasında vücut yok
  - aday AUTSL listesinde değil

Örnek istek dosyası üretmek için (frontend mock'u için kullanışlı):
```powershell
python -m ml.video_ile_test ornek_videolar/okul__x.mp4 --istek-kaydet ml/ornek_istek.json
```

## Test

```powershell
python -m pytest ml/tests -q                     # birim testleri (videolar varsa uçtan uca test de çalışır)
python -m ml.video_ile_test ornek_videolar       # çalışan servise videoları HTTP ile gönderir
```

`ornek_videolar/` içindeki 11 AUTSL videosuyla HTTP üzerinden sonuçlar:

| Mod | Sonuç |
|---|---|
| 226 kelime arasından | 10/11 doğru. "kalem" yanlış: %68 "onlar", ikinci tahmin %32 "kalem" |
| 4 aday arasından | "kalem" de dahil doğru |
| Hız | İstek başına ~60 ms (model ~50 ms). Bir klip ~100–230 KB JSON |

## Bilinen sınırlama (B3'te ele alınacak)

Güven değeri tek başına güvenilir değil: rastgele noktalarla bile model bazen %99 güvenle bir kelime seçiyor. B3'te el görünürlüğü, hareket başlangıç/bitiş tespiti ve eşik kontrolü eklenecek. O zamana kadar demoda `adaylar` ile 4 şık arasından seçtirmek daha güvenli.
