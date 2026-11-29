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
- **TİD videoları (A'nın dosyalarında, kullanıcının isteğiyle):** sözlük ve pratik ekranında video gösterilmesi, backend'de `WordMastery.SignVideoUrl` alanı ve yeni demo metni "Ayşe hastanede". Değişen dosyaların tam listesi: [demo_onerisi.md](demo_onerisi.md#değişen-dosyalar).
- **Pictogramlar (A'nın dosyalarında, kullanıcının isteğiyle):** resmi olmayan kelimede kırık resim simgesi yerine kelimenin baş harfi gösteriliyor. Bunun için `frontend/src/design/components/Pictogram.tsx` ve `Pictogram.module.css` değişti, kullanan ekranlara `label={w.root}` eklendi. Ayrıntı: [Pictogramlar (ARASAAC)](#pictogramlar-arasaac).
- **Ek Köprüsü (A'nın dosyalarında, kullanıcının isteğiyle):** backend veri modeli, alıştırma uç noktaları ve frontend ekranları. Plan, demo akışı ve değişen dosyaların tam listesi: [docs/ek-koprusu-plan.md](../docs/ek-koprusu-plan.md).
- **B2 bağlantısı:** kamera kaydı A'nın `frontend/src/sign/SignRecorder.tsx` bileşeninde. B2 bağlantısı bu dosyada birkaç satır; görünüm A'nın. Ayrıntı: [frontend/src/sign/README.md](../frontend/src/sign/README.md). A'nın ekran dosyalarına (`SignAnswer.tsx`, `PracticeWord.tsx`) dokunulmuyor.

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
| POST | `/ml/adapt` | Metni öğrencinin seviyesine uyarlar + 4 şıklı sorular (B5, B6) |
| POST | `/ml/roots` | Metindeki her kelimenin kökü, eki, ek anlamı, yeni mi (B4) |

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
- **Aday adları esnek:** Türkçe karakterli (`öğretmen`) ya da fiil kökü (`bak` → AUTSL `bakmak`) gelebilir. Cevap backend'in gönderdiği adla döner. AUTSL'de hiç olmayan adaylar (`git`, `kütüphane`) atlanır; en az 2 tanınabilir aday kalmazsa 422 döner.
- **Hatalar `422` ve Türkçe `detail` mesajıyla döner:**
  - kare sayısı 10–300 dışında
  - boyut (kare, 75, 2) değil
  - karelerin yarısından fazlasında vücut yok
  - aday AUTSL listesinde değil

Örnek istek dosyası üretmek için (frontend/backend mock'u için kullanışlı):
```powershell
python -m ml.video_ile_test _local/ornek_videolar/okul__x.mp4 --istek-kaydet ml/ornek_istek.json
```

### `POST /ml/adapt` (B4 + B5 + B6 + B7)

Backend'deki `HttpMlService.AdaptAsync` ile aynı sözleşme:

```jsonc
// istek
{ "text": "Ayşe hafta sonu ... kütüphanesine gitti ...", "known_roots": ["kitap", "ev", "git"],
  "new_word_limit": 0.1, "known_word_count": 150,   // known_word_count isteğe bağlı (yoksa 150)
  "target_words": ["görevli"] }                      // öğretmenin hedefleri: metinde mutlaka geçer
// cevap
{ "words": [{ "surface": "kütüphaneye", "root": "kütüphane", "is_new": true, "suffix": "-ye",
              "suffix_meaning": "bir yere doğru", "pictogram_url": "/pictograms/kutuphane.png", "sign_video_url": null }],   // sözlükte varsa: "https://tidsozluk.aile.gov.tr/vidz_proc/.../..._cr_0.5.mp4"
  "questions": [{ "id": "q1", "text": "Ayşe ne aldı?", "answer": "kitap", "target_root": "kitap",
                  "options": [{ "sign": "kitap", "label": "kitap", "pictogram_url": "..." }] }],
  "new_word_ratio": 0.083, "passed_validation": true, "attempts": 1, "new_roots": ["kütüphane"] }
```

Nasıl çalışır:
1. **Kök analizi (Zeyrek, `ml/kok.py`):** her kelimenin kökü A'nın biçiminde bulunur (gitti → git, görevliden → görevli, Ayşe'nin → özel isim). Bir kelime öğrencinin bilinen kökleri, temel listenin ilk N'i ve durak kelimeler dışındaysa yeni sayılır.
2. **Anahtar kelime:** öğretmenin hedef kelimeleri (`target_words`, çekimli gelse de köke çevrilir) ve orijinal metinde öğrencinin bilmediği, ana olay için gerekli isim(ler) (ör. kütüphane). LLM'e "mutlaka kullan" denir, metinde yoksa deneme geçersiz sayılır. Böylece oranı tutturmak için anlamı değiştirmez (kütüphaneyi okul yapmaz).
3. **Uyarlama döngüsü (`ml/uyarlama.py`):** Gemini metni yazar, oran ölçülür. Sınır aşılırsa ya da anahtar kelime eksikse yeni kelimeler LLM'e söylenip tekrar yazdırılır (en fazla 3 deneme), en iyisi döner.
4. **Soru doğrulama:**
   - şıklar AUTSL işaret listesinde olmalı (öğrenci işaretle cevap verebilsin)
   - cevap metinde geçmeli
   - LLM'in verdiği kanıt cümlesi metinde aynen bulunmalı, cevabı ve sorudaki fiili içermeli
   - geçerli soru yoksa önce ayrı bir soru isteği atılır, o da olmazsa yedek soru ("Metinde hangisi var?") üretilir
5. **Önbellek (B7, `ml/llm.py`):** her Gemini cevabı `ml/.cache/llm/` altına yazılır. Aynı metin ve öğrenci tekrar gelirse internete çıkılmaz. `KOPRU_LLM_SADECE_ONBELLEK=1` ile tamamen çevrimdışı çalışır.

6. **TİD videosu (`ml/tid_sozluk.py`):** her kelimenin `sign_video_url` alanı, T.C. Aile ve Sosyal Hizmetler Bakanlığı'nın [Güncel TİD Sözlüğü](https://tidsozluk.aile.gov.tr)'ndeki videoyla doldurulur. Ayrıntı aşağıda.

Ayarlar (`ml/.env`, repoya girmez):

| Değişken | Açıklama |
|---|---|
| `GEMINI_API_KEY` | Zorunlu. Google AI Studio anahtarı |
| `GEMINI_MODEL` | İsteğe bağlı ana model. Yedekler: `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite` |
| `KOPRU_LLM_SADECE_ONBELLEK` | `1` ise sadece önbellek (demo sırasında internet yoksa) |

> **Ücretsiz katman kotası:** bazı modellerde günde 20 istek. Bir metni 3 öğrenciye uyarlamak 5–15 istek harcıyor. Kotası dolan model (429) Google'ın söylediği süre boyunca atlanır, sıradakine geçilir. Demo öncesi metinleri bir kez uyarlayıp önbelleğe almak ya da faturalandırmayı açmak önerilir.

Varsayımlar:
- Backend `known_roots` olarak sadece "öğrenildi" işaretli birkaç kökü gönderiyor (Ali için 7). Bu yüzden `ml/data/temel_kelimeler.txt` (yaygınlık sırasına göre ~300 kelime) eklendi; öğrencinin bildiği kelime sayısı N ise ilk N kelime bilinir sayılır.
- `HttpMlService` şu an `known_word_count` göndermiyor, varsayılan 150. A gönderirse (`MlAdaptRequest.KnownWordCount` zaten var) seviye öğrenciye göre ayarlanır: cümle uzunluğu, anahtar kelime sayısı, temel liste.
- Demo metinlerinin öğretilecek kelimeleri (kütüphane, raf, görevli, ödünç; hemşire, muayene, ateş) temel listede bilerek yok.

## TİD videoları (Bakanlığın TİD Sözlüğü)

- **Kaynak:** T.C. Aile ve Sosyal Hizmetler Bakanlığı, Güncel Türk İşaret Dili Sözlüğü: ~2.000 kelime, anadili TİD olan kişiler işaretliyor.
- **Liste:** `ml/data/tid_sozluk.json` dosyasında 1.989 kayıt ve 2.377 arama anahtarı var (kök → başlık, İngilizce karşılık, video, sözlük sayfası).
  - Fiiller hem mastarlı hem kök hâliyle aranabilir: `gitmek` / `git`.
  - Fiil kökü sadece İngilizce karşılık "To ..." ise eklenir. Bu yüzden "ekmek" kelimesinden "ek" kökü üretilmez.
- **Kalite:** her kayıt için ilk işaret varyantının 810×540, 25 fps, ~3 sn'lik hâli kullanılır (~100 KB). Sitede daha büyük boyut yok.
- **Videolar indirilmez, repoya girmez.** Bakanlığın sunucusundan oynatılır. Sitede bir lisans bilgisi yok; kaynağın arayüzde gösterilmesi önerilir. Demo sırasında internet gerekir.
- **Doldurma:** `/ml/adapt` ve `/ml/roots` cevaplarında, sözlükte bulunan her kök için `sign_video_url` dolar.
  - Özel isimler ve durak kelimeler (ve, bir, o, on...) boş kalır, çünkü "ona" bazen "on" köküyle çözülüyor ve sözlükte "on" 10 sayısı.
  - Backend bu adresi kelime kartına (`Word`) ve öğrencinin sözlüğüne (`WordMastery`) taşıyor. Video kelime kartında, Sözlük ekranında ve TİD pratik ekranında `frontend/src/sign/SignVideo.tsx` bileşeniyle, kaynak notuyla birlikte oynatılıyor.
- **Sınırlar:**
  - Bazı kelimeler sözlükte yok: kütüphane, raf, ödünç.
  - Birden çok anlamlı kelimelerde en sık kullanılan kayıt seçilir.
- **Yenileme:** `python -m ml.tid_sozluk` (~4 dk). İstekler arasında bekler, sunucu yoğunsa tekrar dener.
- **Demo metni:** eski metnin yeni kelimelerinin videosu olmadığı için, öğrettiği her kelimenin videosu olan "Ayşe hastanede" metnine geçildi: [demo_onerisi.md](demo_onerisi.md).

## Pictogramlar (ARASAAC)

- **Kaynak:** ARASAAC (arasaac.org), CC BY-NC-SA. Görseller indirilmez; `ml/data/arasaac.json` sadece kök → ARASAAC numarası tutuyor (3.967 kelime). Görsel `https://static.arasaac.org/pictograms/<n>/<n>_300.png` adresinden gelir, demo sırasında internet gerekir.
- **Öncelik:** `frontend/public/pictograms/` içinde elle seçilmiş dosya varsa o kullanılır, yoksa ARASAAC eşlemesi (`kok._picto`).
- **Eşleme:** ARASAAC'ın Türkçe çevirisi eksik (gel, çocuk, gece yok). Bu yüzden önce kelimenin TİD Sözlüğü'ndeki İngilizce karşılığı ("Ateş" → "Fever") ARASAAC'ın İngilizce anahtarlarında aranır, bulunamazsa Türkçe anahtarlarda. Böylece resim TİD videosuyla aynı anlamı gösterir.
  - Temel listenin 310 içerik kelimesinden 289'unun resmi var. Bulunamayanlar çoğunlukla soyut kelimeler (erken, bekle, kork...).
  - Yanlış anlama giden kelimeler `ml/arasaac.py` içindeki `ELLE` listesinde düzeltilir: ateş → fever, baş → head, hediye → gift, muayene → medical exam, pazar → market. Yeni bir yanlışlık görürsen buraya ekleyip `python -m ml.arasaac` çalıştır.
  - Durak kelimelere ve özel isimlere resim verilmez.
- **Seed ve mock:** `DemoContent.Picto(root)` ve `mock.ts` içindeki `picto(root)` aynı kuralı elle yazılmış bir tabloyla uyguluyor. Test, tablonun bu eşlemeyle aynı olduğunu kontrol eder.
- **Resim yoksa:** arayüz kelimenin baş harfini yumuşak mavi bir karede gösterir (`Pictogram.tsx`). Görsel yüklenemezse de aynı kare çıkar.
- **Yenileme:** `python -m ml.arasaac` (~1 dk). Önce `ml/data/tid_sozluk.json` güncel olmalı, çünkü İngilizce karşılıklar oradan geliyor.

## Demo metinleri (LLM'siz, elle yazılmış uyarlamalar)

- **Dosya:** `python -m ml.demo_metinleri` → `data/seed/demo_texts.json`. İçerik `ml/demo_metinleri.py` içinde:
  - 3 metin: "Bahçede kaza" (yayınlanmış ödev), "Ormanda piknik", "Bayram ziyareti". Orijinaller 87–120 kelime.
  - Her metnin Ali (150), Mert (250) ve Ece (400) için elle yazılmış uyarlaması.
  - Öğrenci kelime haritaları: Ali 50, Mert 68, Ece 77 kelime.
- **Doğrulama:** betik Zeyrek ile şunları kontrol eder; biri bozulursa hata verir:
  - yeni kelime oranı %10'un altında,
  - öğretilen her yeni kelime tanıma modelinde (AUTSL) var ve TİD videosu var,
  - sorular geçerli,
  - cümleler seviyeye uygun uzunlukta.
- **Uyarlama:** öğretmen bu metinlerden birini yüklerse `/ml/adapt` LLM'e gitmez. Öğrencinin seviyesine en yakın uyarlamayı öğrencinin gerçek bildiği kelimelerle yeniden analiz edip döndürür (cevapta `attempts: 0`).
- **İşaret adı:** her kelimenin cevabında `sign` alanı var: tanıma modelindeki işaret adı ("baktı" → `bakmak`), yoksa null. Durak kelimelerde (var, yok, ben...) null.
  - Backend bunu öğrencinin sözlüğüne taşır.
  - TİD pratik ve Yakala oyunu sadece işaret adı olan kelimeleri gösterir; model diğerlerini tanıyamaz.
- **Temel liste:** ilkokul düzeyinde yaygın birkaç kelime eklendi (yat, hemen, bin, öp, herkes, ekmek...).
  - Liste artık mastar kısaltması yapmıyor: "ekmek" "ek", "yemek" "ye" olmuyor.

## Ek Köprüsü (morfoloji katmanı)

Ekleri kelimeler gibi takip edilen öğrenme birimleri olarak öğretir; her ek TİD'deki karşılık stratejisine bağlanır. Plan: [docs/ek-koprusu-plan.md](../docs/ek-koprusu-plan.md).

- **Ek envanteri:** `data/seed/suffixes.json` (11 ek, backend ile ortak). `morphTags` Zeyrek etiketleri; testler gerçek Zeyrek çıktısıyla karşılaştırır. TİD köprüleri taslak (`verified: false`).
- **`ml/ekler.py`:**
  - `ek_dizisi("kütüphaneye")` → kök ve ek dizisi: yüzey, Zeyrek etiketi, ek kodu (envanterde yoksa null), karakter aralığı.
  - `uret("kitap", "ACC")` → "kitabı". Kural tabanlı (ünlü uyumu, ünsüz benzeşmesi, kaynaştırma, yumuşama); her biçim Zeyrek ile doğrulanır, doğrulanmayan biçim `None`.
  - `celdiriciler("hasta", "DAT")` → işlev: hastada, hastadan (contrastSet); biçim: hastaa, hastaye (gerçek kelime olanlar atılır).
  - `siniflandir(hedef, verilen)` → yuva bazında CORRECT, OMISSION, WRONG_FUNCTION, WRONG_FORM, EXTRA; kök farklıysa ROOT_MISMATCH. `cumle_siniflandir` cümle düzeyinde.
- **Alıştırma bankası:** `python -m ml.ek_bankasi` → `data/seed/suffix_exercises.json` (anlamını seç, uyumla, işaretten Türkçeye). Backend alıştırmaları buradan üretir, ML servisine ihtiyaç duymaz. Cümleleri değiştirince betiği yeniden çalıştır (test bankanın güncel olduğunu kontrol eder).
- **Kelime cevabında `suffixes`:** `/ml/adapt` ve `/ml/roots` her kelimenin ek dizisini döndürür (kelime kartında ekler renkli).
- **Uyarlamada ek farkındalığı:** `/ml/adapt` isteğine `suffix_states` (`mastered`, `practicing`, `locked`) eklenirse çalışılan ilk ek metinde en az 3 kez geçmeli, kilitli eklerden en fazla bir tür kullanılabilir; aşılırsa mevcut tekrar deneme döngüsüyle düzelttirilir. Cevapta `suffix_counts`.
- **İşaret dizisi (`ml/dizi.py`, `POST /ml/recognize_sequence`):** önceden bilinen cümlenin işaretleri tek kayıtta. Ellerin hareket enerjisiyle duraklamalardan bölünür, her parça kendi pozisyonunun adaylarıyla mevcut modelle tanınır. Sürekli işaret dili çevirisi değil.
- **Uç noktalar:** `POST /ml/ekler/analiz`, `/ml/ekler/varyant`, `/ml/ekler/celdirici`, `/ml/ekler/siniflandir`, `/ml/recognize_sequence`.

## Test

```powershell
python -m pytest ml/tests -q                         # 246 test: tanıma, kök analizi, uyarlama, Gemini istemcisi, TİD sözlüğü, ARASAAC, Ek Köprüsü (internetsiz, sahte LLM)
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

## Şıklarda olmayan işaretler (B3, açık küme)

Sadece 4 şık arasından seçtirince model hiçbirine benzemeyen bir işarete bile şıklardan birini %100 güvenle veriyordu (ör. "kitap" işareti, şıkları arkadaş/aile/öğretmen/doktor olan soruda "aile, doğru" sayılıyordu).

Şimdiki davranış:
- `candidates` verildiğinde model ayrıca 226 kelimenin hepsi arasında da tahmin yapar.
- Seçilen şık bu genel sıralamanın ilk 5'inde değilse `confidence`, o şıkkın genel olasılığına düşürülür (genelde ~0). Backend %50 altını "İşaret tanınamadı. Tekrar dene ya da resme dokun." diye reddeder.
- Model kararsızken doğru cevap korunur: "kalem" 226 kelimede 2. sırada ama şıklarda varsa yine kalem seçilir.
- Cevapta ek bilgi olarak `global_prediction` (226 kelimedeki ilk tahmin) ve `in_global_top` döner; backend okumaz.

Hâlâ eksik (B3): hareketin başlangıç/bitiş tespiti. Kayıt sabit 3 saniye.
