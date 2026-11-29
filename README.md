# Köprü

İşitme engelli çocuklar için Türk İşaret Dili (TİD) ile yazılı Türkçe arasında bir okuma köprüsü.

Öğretmen tek bir metin yükler. Köprü bu metni her öğrencinin bildiği kelimelere göre ayrı ayrı uyarlar, yeni kelime oranını yaklaşık %10'da tutar. Öğrenci metni evde telefonundan okur, bilmediği kelimeye dokununca resmini, kökünü, ekini ve TİD karşılığını görür. Soruları kameraya işaret yaparak ya da dokunarak cevaplar. Sistem hangi kelimenin öğrenildiğini takip eder, öğretmen bunu panelinde görür.

**Canlı demo:** https://myz21.github.io/metu-education-hackhaton/

Demo, sahte (mock) API ile tarayıcıda çalışır, sunucu gerekmez. Giriş ekranındaki demo hesaplarından birine dokunmak yeterli:

| Hesap | Kullanıcı adı / şifre |
|---|---|
| Öğretmen | `ogretmen` / `kopru123` |
| Ali (150 kelime biliyor) | `ali` / `ali123` |
| Ece (400 kelime) | `ece` / `ece123` |
| Mert (250 kelime) | `mert` / `mert123` |

> Canlı demoda işaret tanıma kapalıdır, çünkü ML servisi yereldedir. Bütün işlemlerin dokunarak yapılan bir karşılığı var.

ODTÜ eğitim hackathonu için geliştirildi.

## Nasıl çalışır

```mermaid
flowchart LR
    T1["Öğretmen<br/>metni yükler"] --> A["Uyarlama<br/>LLM + kök analizi"]
    A -->|"yeni kelime oranı ölçülür<br/>%10'u aşarsa tekrar yazılır"| P["Öğretmen önizler<br/>ve ödev gönderir"]
    P --> R["Öğrenci okur<br/>bilmediği kelimeye dokunur"]
    R --> Q["Soruları cevaplar<br/>işaretle ya da dokunarak"]
    Q --> M["Kelime durumu güncellenir<br/>bilinmiyor → öğreniliyor → öğrenildi"]
    M --> D["Öğretmen paneli<br/>kim nerede zorlanıyor"]
    M -.->|"sonraki metin buna göre"| A
    D -.-> T1
```

Uyarlamayı sadece dil modeline bırakmıyoruz. Model metni yazar, ardından Zeyrek ile her kelimenin kökü çıkarılır ve öğrencinin bilmediği kök oranı ölçülür. Oran hedefi aşarsa model geri bildirimle tekrar dener (en fazla 3 kez). Öğretmen ölçülen oranı ve yeni kelimeleri önizleme ekranında görür.

### İşaretle cevap verme

```mermaid
sequenceDiagram
    participant S as Öğrenci (tarayıcı)
    participant B as Backend (.NET)
    participant M as ML servisi (FastAPI)
    S->>S: Kamera + MediaPipe<br/>3 sn kayıt, 75 iskelet noktası
    S->>B: Noktalar (video değil)
    B->>M: POST /ml/recognize<br/>4 seçenek aday olarak
    M->>M: SL-GCN modeli (AUTSL, 226 kelime)
    M-->>B: Tahmin + güven
    B-->>S: Doğru / yanlış
    B->>B: WordMastery güncellenir
```

Görüntü sunucuya hiç gitmez, sadece iskelet koordinatları gider (KVKK). Tanıma emin değilse ya da kamera izni yoksa öğrenci resme dokunarak cevaplar.

## Ekranlar

### Öğretmen (masaüstü)

| Sınıf paneli | Yeni metin |
|---|---|
| ![Sınıf paneli](docs/screenshots/teacher-dashboard.png) | ![Yeni metin](docs/screenshots/teacher-upload.png) |
| **Uyarlama önizleme:** üç öğrencinin metni yan yana, yeni kelime oranlarıyla | **Öğrenci detayı:** kelime haritası, hedef kelimeler, okuma geçmişi |
| ![Uyarlama önizleme](docs/screenshots/teacher-preview.png) | ![Öğrenci detayı](docs/screenshots/teacher-student.png) |

### Öğrenci (telefon)

| Ana sayfa | Okuma | Kelime kartı | Soru |
|---|---|---|---|
| ![Ana sayfa](docs/screenshots/student-home.png) | ![Okuma](docs/screenshots/student-reading.png) | ![Kelime kartı](docs/screenshots/student-wordcard.png) | ![Soru](docs/screenshots/student-question.png) |

| Sözlüğüm | TİD pratik | Eklerim | Yakala oyunu |
|---|---|---|---|
| ![Sözlüğüm](docs/screenshots/student-words.png) | ![TİD pratik](docs/screenshots/student-practice.png) | ![Eklerim](docs/screenshots/student-suffixes.png) | ![Yakala](docs/screenshots/student-game.png) |

- **Kelime kartı:** kelimeyi kök ve eke ayırır, ekin anlamını yazar, pictogramı ve TİD videosunu gösterir.
- **Eklerim (Ek Köprüsü):** Türkçe ekleri kelimeler gibi takip edilen öğrenme birimleri olarak öğretir ve her eki TİD'deki karşılığına bağlar. Ayrıntı: [docs/ek-koprusu-plan.md](docs/ek-koprusu-plan.md)
- **TİD pratik ve Yakala:** öğrenci kelimenin işaretini kameraya yapar, model tanır.

## Mimari

```mermaid
flowchart TB
    subgraph Tarayıcı
        FE["frontend/<br/>React + Vite + TypeScript"]
        MP["MediaPipe<br/>iskelet çıkarımı"]
        FE --- MP
    end
    subgraph Sunucu
        API["backend/<br/>ASP.NET Core 8<br/>Minimal API + SignalR"]
        DB[("PostgreSQL<br/>ya da bellek içi")]
        ML["ml/<br/>FastAPI"]
        API --- DB
        API -->|HTTP| ML
    end
    FE -->|"/api"| API
    API -.->|"SignalR: öğrenci etkinliği"| FE
    ML --> TID["tid/ + models/<br/>SL-GCN işaret tanıma"]
    ML --> ZY["Zeyrek<br/>kök ve ek analizi"]
    ML --> LLM["Gemini<br/>metin uyarlama"]
    ML --> AR["ARASAAC<br/>pictogramlar"]
```

| Klasör | İçerik |
|---|---|
| [`frontend/`](frontend/) | Öğrenci ve öğretmen arayüzü. `VITE_MOCK=true` ile backend olmadan çalışır |
| [`backend/`](backend/README.md) | ASP.NET Core 8, Clean Architecture. Kelime durum makinesi, ödevler, öğretmen paneli |
| [`ml/`](ml/README.md) | Metin uyarlama, kök analizi, işaret tanıma uç noktaları |
| [`tid/`](tid/), [`models/`](models/README.md) | SL-GCN modeli ve ağırlıkları (Git LFS) |
| [`docs/`](docs/) | Proje akışı, Ek Köprüsü planı, görev dağılımı |
| [`PRODUCT.md`](PRODUCT.md), [`DESIGN.md`](DESIGN.md) | Ürün ve tasarım kararları |

## Yerelde çalıştırma

Sadece arayüz (sahte API, en hızlısı):

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Backend ile birlikte (`frontend/.env.development` içinde `VITE_MOCK=false` yapın):

```bash
cd backend
dotnet run --project src/Kopru.Api      # http://localhost:5000, Swagger: /swagger
```

ML servisi (Python 3.11):

```bash
python -m venv ml/.venv && source ml/.venv/bin/activate
pip install -r ml/requirements.txt
git lfs pull
python -m uvicorn ml.servis:app --port 8000   # Swagger: http://127.0.0.1:8000/docs
```

Backend'i gerçek ML servisine bağlamak için `Ml__UseMock=false`. Ayarların tamamı [backend/README.md](backend/README.md) ve [ml/README.md](ml/README.md) içinde.

## Yayına alma

`main`'e her push'ta [.github/workflows/pages.yml](.github/workflows/pages.yml) arayüzü sahte API ile derleyip GitHub Pages'e yükler.

## Sınırlar

- İşaret tanıma kelime düzeyinde ve AUTSL veri setindeki 226 kelimeyle sınırlı, cümle tanımıyor. Bu yüzden sorular tek kelimelik, 4 seçenekli kuruluyor.
- Model AUTSL test videolarıyla denendi (226 kelime arasından 11 videonun 10'u doğru). Ayrıntı: [models/README.md](models/README.md)
- Gerçek öğrenci ya da öğretmenle yapılmış bir kullanıcı testi henüz yok.
- AUTSL videoları sadece akademik kullanım lisanslı.

## Lisanslar ve kaynaklar

- Pictogramlar: Sergio Palao, [ARASAAC](https://arasaac.org) (Aragon Hükümeti), CC BY-NC-SA ve Google Noto Emoji (Apache 2.0)
- İşaret verisi: [AUTSL](https://cvml.ankara.edu.tr/datasets/) (akademik kullanım)
- Kök analizi: [Zeyrek](https://github.com/obulat/zeyrek)
