# Köprü

Köprü, işitme engelli ilkokul ve ortaokul öğrencileri için kişiselleştirilmiş bir okuma platformu (hackathon prototipi).
Öğretmen bir metin yükler. Sistem metni her öğrenci için ayrı uyarlar: metindeki kelimelerin en fazla %10'u öğrenci için yeni olur.
Uyarlanan metin sembol destekli okuma sayfası olarak gösterilir, yeni kelimelerde TİD videosu açılır.
Öğrenci okuduğunu anlama sorularını resimlerle cevaplar, yeni kelimelerin işaretini kameraya yapar (MediaPipe + DTW).
Her etkileşim öğrencinin kelime profilini günceller.

```
backend/Kopru.Api      ASP.NET Core Web API (net7.0, EF Core + SQLite, Swagger)
backend/Kopru.Tests    xUnit (40 test)
morph-service/         FastAPI + zeyrek (Türkçe kök analizi), port 8001
frontend/              React + Vite + TS + Tailwind, MediaPipe Tasks Vision, recharts
data/seed/             words.json (6 bant × 50), stopwords.json, students.json, sample_text.json
data/signs/            manifest.json + {lemma}.mp4 TİD videoları (ekip ekleyecek)
data/pictograms/       ARASAAC PNG önbelleği (otomatik dolar, çevrimdışı demo için)
API_CONTRACT.md        frontend ⇄ backend sözleşmesi
```

## Kurulum

Gerekenler: .NET 7+ SDK, Node 18+, Python 3.11+ (veya Docker).

```powershell
# 1) Morfoloji servisi (Docker ile)
docker compose up -d morph-service
#    ya da yerelde:
cd morph-service; python -m venv .venv; .venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab')"
.venv\Scripts\python -m uvicorn main:app --port 8001

# 2) API anahtarı: kopru/.env dosyasında GEMINI_API_KEY= satırının sonuna yapıştırın
#    (.env yoksa .env.example dosyasını .env olarak kopyalayın). .env git'e yüklenmez.

# 3) Backend  →  http://localhost:5080  (Swagger: /swagger)
cd backend/Kopru.Api; dotnet run

# 4) Frontend  →  http://localhost:5173
cd frontend; npm install; npm run setup:mediapipe; npm run dev
```

`npm run setup:mediapipe`, WASM dosyalarını `node_modules/@mediapipe/tasks-vision/wasm` klasöründen `public/mediapipe/wasm` klasörüne kopyalar ve iki modeli `public/models/` klasörüne indirir:

- https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task

Testler: `cd backend; dotnet test` · Derleme: `dotnet build`, `cd frontend; npm run build`

## Yapılandırma (`backend/Kopru.Api/appsettings.json`)

| Anahtar | Varsayılan | Not |
| --- | --- | --- |
| `Llm:Provider` | `gemini` | `gemini` ya da `anthropic` (.env: `LLM_PROVIDER`) |
| `Gemini:Model` | `gemini-3.8-flash` | Kararlı Flash modeli (.env: `GEMINI_MODEL`); anahtar `GEMINI_API_KEY` |
| `Gemini:ThinkingLevel` | `low` | Hız için; model desteklemezse otomatik kaldırılır |
| `Gemini:MaxOutputTokens` | `8192` | Düşünme tokenları da bu sınıra dahil |
| `Anthropic:*` | `claude-sonnet-5-5` … | Sadece `Llm:Provider=anthropic` iken; anahtar `ANTHROPIC_API_KEY` |
| `Morph:BaseUrl` | `http://localhost:8001` | Erişilemezse LLM yedeği devreye girer |
| `Adaptation:*` | 0.10 / 3 / 5 / 0.7 | MaxNewRatio, MaxRetries (toplam deneme), MaxNewWords, KnownThreshold |
| `Demo:CacheOnly` | `false` | `true` iken ağa hiç çıkılmaz (LLM + ARASAAC) |
| `Signs:*` | 0.35 / 0.9 / 0.1 | DefaultThreshold, ImpostorMargin, MinThreshold |

**`.env`:** backend açılırken `kopru/.env` dosyasını okur. Desteklenen anahtarlar:

- `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`
- `LLM_PROVIDER`, `GEMINI_MODEL`, `DEMO_CACHE_ONLY`
- ASP.NET biçimindeki anahtarlar (ör. `Gemini__ThinkingLevel=medium`)

Gerçek ortam değişkenleri `.env` dosyasından önce gelir. Hangi `.env` dosyasının okunduğu ve hangi sağlayıcının kullanıldığı açılış logunda yazar.

**GitHub'a yüklerken:**
- `.env` dosyası `kopru/.gitignore` ile dışarıda bırakılır, `.env.example` yüklenir.
- Kontrol için: `git check-ignore -v .env` (bir satır çıktı vermeli).
- Bu klasör şu an masaüstü düzeyindeki bir git deposunun içinde. Projeyi ayrı yüklemek için `kopru/` içinde `git init` ile yeni bir depo başlatın.

## Demo akışı

1. **İnternet varken bir kez:** Öğretmen ana sayfası → Demo → "Örnek metni uyarla", ya da `POST /api/demo/warmup`.
   Örnek metin Ali (bant 1), Ece (bant 3) ve Mert (bant 2, futbol) için uyarlanır.
   LLM yanıtları SQLite'a, piktogramlar `data/pictograms/` klasörüne yazılır.
2. **Karşılaştırma sayfası** (`/teacher/texts/:id/compare`): üç sütun yan yana durur, her sütunda ölçülmüş "%x yeni" rozeti ve deneme sayısı görünür.
3. **Öğrenci modu** → Ece → metni oku. Kelimeye dokununca yan panel açılır, `p` düşer. Ardından sorular, sonra kelime kontrolü (kamera ile işaret).
4. **Öğretmen** → öğrenci raporu: anlama grafiği, kelime haritası, zorlanılan kelimeler, BEP önerisi.
5. **Çalışma kâğıdı**: karşılaştırma sütunundaki "Yazdır" butonu A4 çıktı verir.
6. **Sıfırlama:** `POST /api/demo/reset`. Öğrenci verisi seed haline döner. LLM önbelleği, piktogram önbelleği ve işaret şablonları korunur.

**Çevrimdışı demo:** 1. adımdan sonra backend'i `Demo:CacheOnly=true` ile başlatın, morph servisi yerelde çalışmaya devam etsin.
Reset + warmup önbellekten anında gelir. Önbellekte olmayan bir istek anlaşılır bir hata mesajı döndürür (HTTP 503).

**İşaret şablonları:** `/admin/signs` sayfasında her lemma için en az 2 şablon kaydedin (web kamerası ya da TİD sözlük videosu).
Bunlar eşiği otomatik belirler. "Test et" ile doğrulayın, gerekirse eşiği kalibrasyon tablosundan elle ayarlayın.
Kelime kontrolü sadece şablonu olan kelimelerde kamera ister, diğerlerinde piktogram seçimine geçer.

## Doğrulananlar

- 41 xUnit testi: tokenizer, oran hesabı, bilgi modeli, yerleştirme, DTW, `.env` yükleyici, LLM sahte yanıtlarıyla uyarlama ve yeniden yazdırma döngüsü.
- Gerçek morfoloji servisi + backend üzerinde uçtan uca HTTP testleri. Gerçek API yerine yerel bir sahte sunucu kullanıldı: hem Gemini `generateContent` hem Claude `/v1/messages` biçiminde. Kapsam:
  - uyarlama + yeniden yazdırma (Ali 2 denemede ≤%10)
  - piktogramlar, dokunma, cevaplar, kelime kontrolü, rapor/BEP
  - yerleştirme, işaret şablonu/doğrulama/kalibrasyon
  - morfoloji kapalıyken LLM yedeği
  - `CacheOnly` ile internetsiz warmup
- **Gerçek Gemini ya da Claude API ile test edilmedi** (geliştirme ortamında anahtar yoktu). Gerçek yanıtların oranları farklı olacaktır; doğrulama döngüsü bunun için var.
- Gemini istek biçimi ve model adı Kasım 2026 dokümantasyonuna göre yazıldı. Model bulunamazsa (404) hata mesajı `Gemini:Model` ayarını işaret eder.
- Morfoloji servisi yerelde (Python 3.13 venv) çalıştırıldı. Docker imajı derlenmedi (geliştirme makinesinde Docker Desktop kapalıydı).
- Frontend `npm run build` hatasız. Sayfalar, kamera ve yazdırma tarayıcıda elle test edilmedi.

## Varsayımlar

- **Hedef çatı `net7.0`:** makinede sadece .NET 7 SDK kurulu. .NET 8 kuruluysa `TargetFramework` ve EF paketleri 8.x'e yükseltilebilir.
- **Migration yerine `EnsureCreated`:** prototip ve hızlı reset için. Şema değişirse `backend/Kopru.Api/kopru.db` dosyasını silin.
- **Kelime listesi** (`data/seed/words.json`) yaklaşık bir listedir. Araştırmaya dayalı bir sıklık listesiyle değiştirilebilir.
  - Fiiller mastar halinde tutulur (`gitmek`), çünkü zeyrek de bu biçimi döndürür.
  - "hafta sonu" iki token olarak `hafta` + `son` şeklinde işlenir.
  - Sayılar (iki, üç…) durma kelimesi sayılır.
- **Kök seçimi:** seed listesinde olan kelime aynen kalır. Diğer kelimelerde önce listede bulunan aday seçilir, sonra durma kelimesi olan aday, en son ilk aday. Şapkalı harfler normalize edilir (`metîn` → `metin`).
- **Özel isim tespiti:** kesme işaretli kelimeler ve cümle ortasında büyük harfle başlayan kelimeler özel isim sayılır. Bunlara ek olarak, şu koşulların hepsini sağlayan cümle başı kelimeler de özel isim sayılır:
  - kaynak metinde de büyük harfle geçiyor,
  - seed listesinde yok,
  - kök analizinde değişmiyor ("Ayşe kütüphaneye gitti.").
- **Seed öğrenciler**, yerleştirme oyunu oynanmış gibi doldurulur (çıkarım kuralı: geçilen bant ≤ seviye → 0.75, üstü → 0.2). Mert'in futbol kelimeleri `p = 0.9` alır.
- Öğretmenin eklediği öğrencide sadece seviye ≤ bant kelimeleri `p = 0.7` ile oluşturulur. Kaydı olmayan kelimenin `p` değeri 0.2 kabul edilir.
- **Anlama sorusu ve kelime kontrolü:** sadece her sorunun ilk cevabı bilgi modelini ve anlama oranını etkiler. Kelime kontrolündeki piktogram seçimi yedeği, anlama sorusu kuralıyla güncellenir (+0.1 / −0.15).
- **Yerleştirme:** öğrencinin seçtiği başlangıç bandında başarısız olursa "geçilen en yüksek bant" = başlangıç − 1 olur, aşağı inilmez. Sorular somut kelimelerden seçilir. Oturum durumu bellekte tutulur.
- **DTW:** el şekli ve konum öznitelikleri ayrı ayrı nokta başına RMS mesafeye çevrilir, sonra 0.6/0.4 ağırlıkla birleştirilir.
  - Otomatik eşik `max(1.5 × şablonlar arası ortalama, Signs:MinThreshold)` olarak hesaplanır. Arka arkaya kaydedilen neredeyse aynı şablonlar ulaşılamayacak kadar dar eşik üretmesin diye alt sınır eklendi.
  - `leftHand` / `rightHand` işaretçinin kendi elleridir (frontend MediaPipe etiketlerini buna göre çevirir).
- **Piktogramlar:** `https://api.arasaac.org/api/pictograms/{locale}/search/{term}` yolu ilk çalıştırmada doğrulandı (`/v1/` yolu da çalışıyor, yedek olarak deneniyor).
  - PNG'ler backend üzerinden `/pictograms/{id}.png` adresinden servis edilir ve diske yazılır.
  - Ağ hatası önbelleğe yazılmaz, "bulunamadı" sonucu yazılır.
- **BEP:** LLM'e ulaşılamazsa kural tabanlı bir yedek BEP gösterilir ve rapor sayfası `bepError` ile bunu belirtir.
- **Anahtar kelimeler:** LLM'e ulaşılamazsa metindeki en yüksek bantlı içerik kelimeleri anahtar kelime olarak alınır.
- **Ek uç noktalar** (sözleşmede belgeli):
  - `GET /api/texts/{id}`, `GET /api/texts/latest`
  - `GET /api/students/{id}/adapted`
  - `POST /api/adapted/{id}/wordcheck/answer`
  - `GET /api/signs/library`
  - `GET /api/demo/status`
- **LLM sağlayıcısı:** spec Claude istiyordu, ekip Gemini anahtarı kullandığı için varsayılan Gemini yapıldı. İki istemci aynı arayüzü (`ILlmClient`) ve aynı önbelleği kullanır, promptlar değişmedi.
  - Önbellek anahtarı model adını içerir; sağlayıcı değiştirilirse demo önbelleği yeniden ısıtılmalı.
  - JSON bekleyen çağrılarda Gemini'nin `responseMimeType: application/json` modu açılır. Çit temizleme ve tekrar deneme kuralı yine geçerli.
  - API anahtarı URL'de değil `x-goog-api-key` başlığında gönderilir (loglara düşmesin diye).
- `Gemini:BaseUrl` ve `Anthropic:BaseUrl` yapılandırılabilir (test/proxy için).

## Lisans / atıf

Piktogramlar: Sergio Palao. Kaynak: ARASAAC (https://arasaac.org). Lisans: CC BY-NC-SA. Sahibi: Aragon Hükümeti (İspanya).
Atıf metni arayüzün altbilgisinde de yer alır.
