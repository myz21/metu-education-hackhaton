# Köprü: Proje Akışı

İşitme engelli öğrenciler için, öğrencinin bildiği kelimelere göre kişiselleştirilmiş, resim ve TİD destekli okuma platformu.

**Tek cümle:** Öğretmen bir metin yükler, sistem her öğrenci için o öğrencinin seviyesinde ayrı bir okuma sayfası üretir. Öğrenci soruları işaret diliyle cevaplar ve sistem neyi bilmediğini öğrenip sonraki metni buna göre hazırlar.

---

## 1. Ana döngü

Ürünün kalbi bu döngü. Her tur, öğrencinin kelime haritasını günceller.

```mermaid
flowchart LR
    A["Öğretmen metin yükler"] --> B["Sistem her öğrenciye<br/>ayrı metin üretir"]
    B --> C["Öğrenci okur<br/>bilmediği kelimeye dokunur"]
    C --> D["Öğrenci soruları<br/>işaretle cevaplar"]
    D --> E["Sistem ölçer<br/>hangi kelime öğrenildi"]
    E --> F[("Öğrencinin<br/>kelime haritası")]
    F --> B
    E --> G["Öğretmen paneli<br/>ve veli raporu"]
```

### 1.1 Metin okunurken

```mermaid
flowchart LR
    A["Ece 'kütüphaneye'<br/>kelimesine dokunur"] --> B["Kök analizi:<br/>kütüphane + -ye"]
    B --> C["Kart açılır:<br/>pictogram + TİD videosu<br/>+ ek açıklaması"]
    B --> D["Kayıt: 'kütüphane'<br/>bilinmiyor sinyali"]
    D --> E["Öğretmen paneli:<br/>Ece 'kütüphane'de zorlandı"]
    D --> F["Sonraki metinlerde<br/>'kütüphane' tekrar çıkar"]
    D --> G["Bu kelimeyle ilgili<br/>soru öncelik kazanır"]

```
---

## 2. Sistem mimarisi

Modüler monolit (.NET) ve tek bir ML servisi (Python). ML ayrı bir dilde ve ayrı kaynaklarla çalıştığı için ayrıldı. Geri kalan her şey tek uygulamada.

```mermaid
flowchart TB
    subgraph Tarayici["Tarayıcı"]
        UI["React + Vite + TypeScript"]
        MP["MediaPipe JS<br/>kamera → iskelet noktaları"]
        UI --- MP
    end

    subgraph Backend["ASP.NET Core 8 API"]
        API["Controller'lar"]
        APP["Application katmanı<br/>use case'ler + domain olayları"]
        INF["Infrastructure<br/>EF Core, e-posta, ML istemcisi"]
        HUB["SignalR hub<br/>canlı öğretmen paneli"]
        API --> APP --> INF
        APP --> HUB
    end

    subgraph ML["Python ML servisi (FastAPI)"]
        SIGN["İşaret tanıma<br/>SL-GCN, yedek: DTW"]
        MORPH["Kök analizi<br/>Zeyrek"]
        ADAPT["Metin uyarlama<br/>LLM + oran doğrulama"]
        OCR["Fotoğraftan metin<br/>görsel destekli LLM"]
    end

    DB[("PostgreSQL")]
    GOOGLE["Google OAuth"]
    SMTP["SMTP"]
    ARASAAC["ARASAAC<br/>pictogramlar"]
    LLM["LLM API"]

    UI -- "REST + JWT" --> API
    MP -- "sadece noktalar<br/>video gönderilmez" --> API
    HUB -. "WebSocket" .-> UI
    INF --> DB
    INF -- "HTTP" --> ML
    INF --> SMTP
    API --> GOOGLE
    ADAPT --> LLM
    OCR --> LLM
    INF --> ARASAAC
```

> **KVKK notu:** Kamera görüntüsü tarayıcıdan hiç çıkmaz. Sunucuya yalnızca 27 iskelet noktasının koordinatları gider.

---

## 3. Akış: Öğretmen metin yükler

```mermaid
sequenceDiagram
    actor O as Öğretmen
    participant FE as React
    participant API as .NET API
    participant ML as ML servisi
    participant LLM as LLM API
    participant DB as PostgreSQL

    O->>FE: Kitap sayfasının fotoğrafını yükler
    FE->>API: POST /metinler (fotoğraf)
    API->>ML: /ocr
    ML->>LLM: Fotoğraftaki metni çıkar
    LLM-->>ML: Ham metin
    ML-->>API: Metin
    API-->>FE: Metni göster, öğretmen düzeltebilir
    O->>FE: Onayla, öğrencileri seç

    loop Seçilen her öğrenci için
        API->>DB: Öğrencinin bilinen kelimeleri ve ilgi alanı
        API->>ML: /uyarla (metin, bilinen kelimeler)
        loop Oran doğrulama döngüsü (en fazla 3 kez)
            ML->>LLM: Metni bu kelimelerle sadeleştir
            LLM-->>ML: Uyarlanmış metin (JSON)
            ML->>ML: Kök analizi ile yeni kelime oranını hesapla
            Note over ML: Oran %10'dan büyükse<br/>LLM'den tekrar düzenleme iste
        end
        ML-->>API: Metin, yeni kelimeler, sorular
        API->>API: Yeni kelimelere pictogram ve TİD videosu bağla
        API->>DB: Öğrenciye özel metni kaydet
    end

    API-->>FE: Yan yana önizleme
    O->>FE: Ödev olarak gönder ya da PDF indir
```

---

## 4. Akış: Öğrenci okur ve işaretle cevaplar

```mermaid
sequenceDiagram
    actor S as Öğrenci
    participant FE as React
    participant MP as MediaPipe JS
    participant API as .NET API
    participant ML as ML servisi
    participant EV as Domain olayları

    S->>FE: Ödevi açar
    FE->>API: GET /odevler/{id}
    API-->>FE: Öğrenciye özel metin, pictogramlar, sorular
    S->>FE: Bilmediği kelimeye dokunur
    FE->>FE: TİD videosunu oynat
    FE->>API: POST /etkilesim (kelimeye dokunuldu)

    S->>FE: Soru ekranına geçer
    FE-->>S: Soru + 4 resimli seçenek
    S->>MP: Kameraya işaret yapar
    MP-->>FE: Kare başına 75 nokta
    FE->>FE: Hareket başlangıç ve bitişini bul
    FE->>API: POST /cevap (noktalar, 4 aday)
    API->>ML: /tani (noktalar, adaylar)
    ML-->>API: Tahmin + güven skoru

    alt Güven yüksek
        API-->>FE: Seçilen cevap
        FE-->>S: Seçenek yeşil ya da kırmızı yanar
    else Güven düşük
        API-->>FE: Emin değilim
        FE-->>S: Tekrar dene ya da dokunarak cevapla
    end

    API->>EV: SoruCevaplandi olayı
    par Olayı dinleyenler (Observer)
        EV->>EV: Kelime ustalığını güncelle
    and
        EV->>FE: SignalR ile öğretmen paneline canlı bildirim
    and
        EV->>EV: Veli haftalık raporuna ekle
    end
```

---

## 5. Kelime ustalığı durumları

Her öğrenci için her kelimenin bir durumu var. Metin uyarlama bu durumlara bakar.

```mermaid
stateDiagram-v2
    [*] --> Bilinmiyor
    Bilinmiyor --> Ogreniliyor: Metinde yeni kelime olarak gösterildi
    Ogreniliyor --> Ogrenildi: 2 soruda doğru cevap
    Ogreniliyor --> Bilinmiyor: Yanlış cevap ya da dokunuldu
    Ogrenildi --> Ogreniliyor: Sonradan yanlış cevap
    Ogrenildi --> [*]
```

---

## 6. Veri modeli

```mermaid
erDiagram
    KULLANICI ||--o| OGRETMEN : "rolü"
    KULLANICI ||--o| VELI : "rolü"
    OGRETMEN ||--o{ SINIF : "yönetir"
    SINIF ||--o{ OGRENCI : "içerir"
    VELI ||--o{ OGRENCI : "takip eder"
    OGRENCI ||--o{ KELIME_DURUMU : "sahip"
    KELIME ||--o{ KELIME_DURUMU : "izlenir"
    KELIME {
        string kok
        string pictogram_url
        string tid_video_url
        bool autsl_modelinde_var
    }
    KELIME_DURUMU {
        string durum
        int dogru_sayisi
        int dokunma_sayisi
    }
    OGRETMEN ||--o{ METIN : "yükler"
    METIN ||--o{ UYARLANMIS_METIN : "üretilir"
    OGRENCI ||--o{ UYARLANMIS_METIN : "okur"
    UYARLANMIS_METIN ||--o{ SORU : "içerir"
    SORU ||--o{ CEVAP : "alır"
    OGRENCI ||--o{ CEVAP : "verir"
    CEVAP {
        string yontem "isaret ya da dokunma"
        float guven
        bool dogru
    }
```

---

## 7. Frontend ekranları

### Ekran akışı

```mermaid
flowchart TB
    GIRIS["Giriş<br/>Google ile giriş / sınıf kodu"]

    GIRIS -->|Öğretmen| OP["Öğretmen paneli"]
    OP --> MY["Metin yükle"]
    MY --> ON["Uyarlama önizleme"]
    ON -->|Gönder| OP
    ON -->|PDF indir| PDF["Basılabilir çalışma kâğıtları"]
    OP --> OD["Öğrenci detayı"]

    GIRIS -->|Öğrenci| ILK{"İlk giriş mi?"}
    ILK -->|Evet| YT["Yerleştirme testi"]
    ILK -->|Hayır| OA["Öğrenci ana sayfası"]
    YT --> OA
    OA --> OK["Okuma ekranı"]
    OK --> SE["Soru ekranı"]
    SE --> SN["Sonuç ekranı"]
    SN --> OA

    GIRIS -->|Veli| VP["Veli özeti"]
```

### Öğretmen ekranları

**1. Giriş**
- Öğretmen ve veli için "Google ile giriş" butonu.
- Öğrenci için büyük, resimli "sınıf kodu" girişi. Çocuklar e-posta ile giriş yapmaz.

**2. Öğretmen paneli**
- Sınıf seçimi ve öğrenci kartları. Her kartta tek satırlık bir özet olur: *"Ece: son metni %75 anladı. Zorlandığı kelime: ödünç."*
- Canlı akış (SignalR): *"Ali şu an 2. soruda."*
- Büyük **"Yeni metin yükle"** butonu.

**3. Metin yükle**
- Fotoğraf sürükle-bırak ya da metni yapıştır.
- OCR sonucu düzenlenebilir bir kutuda görünür, öğretmen hataları düzeltir.
- Hangi öğrencilere gönderileceği seçilir.

**4. Uyarlama önizleme (demonun ana anı)**

```
┌──────────────────┬──────────────────┬──────────────────┐
│ Ali (150 kelime) │ Ece (400 kelime) │ Mert (250 kelime)│
├──────────────────┼──────────────────┼──────────────────┤
│ 🖼  🖼   🖼        │ 🖼   🖼   🖼   🖼    │ 🖼   🖼   🖼        │
│ Ayşe [kütüphane] │ Ayşe ailesiyle   │ Ayşe [kütüphane] │
│ gitti.           │ [kütüphane] ...  │ ...              │
│                  │ [raf] [ödünç]    │ [görevli]        │
├──────────────────┼──────────────────┼──────────────────┤
│ Yeni: 1 kelime   │ Yeni: 3 kelime   │ Yeni: 2 kelime   │
│ Bilinen: %95     │ Bilinen: %91     │ Bilinen: %92     │
└──────────────────┴──────────────────┴──────────────────┘
      [ Ödev olarak gönder ]   [ 3 çalışma kâğıdını PDF indir ]
```
- Her sütunun altında oran doğrulamasının sonucu görünür. Jüri, "bu sadece ChatGPT değil, ölçülüyor" mesajını burada görür.
- Bir kelimeye tıklanınca orijinal metindeki karşılığı vurgulanır.

**5. Öğrenci detayı**
- **Kelime haritası:** kelimeler "bilinmiyor / öğreniliyor / öğrenildi" renklerinde bulut ya da ızgara olarak görünür.
- Metin bazında anlama oranı grafiği.
- Bu hafta için önerilen hedef kelimeler (BEP desteği).

### Öğrenci ekranları

Tasarım ilkesi: büyük punto, az yazı, çok görsel. Her işlemin dokunarak yapılan bir alternatifi var.

**6. Yerleştirme testi (ilk giriş)**
- Ekranda tek tek resimli kelime kartları çıkar. Öğrenci "biliyorum" ya da "bilmiyorum" der ya da işaretini yapar.
- 2 dakika sürer ve başlangıç kelime haritasını oluşturur.

**7. Öğrenci ana sayfası**
- Avatar, bekleyen ödevler, *"Bu hafta 6 yeni kelime öğrendin"* gibi bir ilerleme rozeti.

**8. Okuma ekranı**

```
┌──────────────────────────────────────────────────┐
│   🖼      🖼             🖼         🖼               │
│  Ayşe  ailesiyle  ┌──────────┐  gitti.            │
│                   │kütüphane │ ← yeni kelime      │
│                   └──────────┘                    │
│  ...                                ┌──────────┐ │
│                                     │ TİD video│ │
│                                     │  ▶︎       │ │
│                                     └──────────┘ │
│                          [ Sorulara geç → ]       │
└──────────────────────────────────────────────────┘
```
- Her kelimenin üstünde pictogram var. Yeni kelimeler renkli çerçeveyle işaretli.
- Kelimeye dokununca yanda TİD videosu oynar ve bu dokunma "bilinmiyor" sinyali olarak kaydedilir.

**9. Soru ekranı**

```
┌──────────────────────────────────────────────────┐
│          Ayşe nereye gitti?                       │
│  ┌───────┐ ┌───────┐ ┌──────────┐ ┌───────┐      │
│  │ okul  │ │ park  │ │kütüphane │ │ market│      │
│  └───────┘ └───────┘ └──────────┘ └───────┘      │
│  ┌──────────────────────┐                        │
│  │ kamera + iskelet     │   Durum: işaret bekleniyor │
│  └──────────────────────┘                        │
│        [ İşaretle cevapla ]   [ Dokunarak cevapla ]│
└──────────────────────────────────────────────────┘
```
- Kamera görüntüsünün üstüne el iskeleti çizilir.
- Tanınan seçenek yeşil (doğru) ya da kırmızı (yanlış) yanar.
- Güven düşükse: *"Tekrar dener misin?"* ya da dokunarak cevaplama seçeneği.

**10. Sonuç ekranı**
- *"4 sorudan 3'ü doğru."* Öğrenilen kelimeler rozet olarak gösterilir.
- Zorlanılan kelime, TİD videosuyla birlikte bir kez daha gösterilir.

### Veli ekranı

**11. Veli özeti** (ayrıca haftalık e-posta olarak gönderilir)
- Bu hafta öğrenilen kelimeler ve her birinin TİD videosu. Böylece aile de evde aynı işaretleri öğrenir.

---

## 8. Demo senaryosu (yaklaşık 4 dakika)

```mermaid
flowchart LR
    D1["1. Öğretmen 4. sınıf<br/>kitabından fotoğraf yükler"] --> D2["2. 15 saniyede<br/>3 farklı metin<br/>yan yana"]
    D2 --> D3["3. Ece'nin okuma ekranı<br/>'ödünç' kelimesine dokunur<br/>TİD videosu açılır"]
    D3 --> D4["4. Jüri üyesi soruyu<br/>kameraya işaretle<br/>cevaplar"]
    D4 --> D5["5. Öğretmen panelinde<br/>Ece'nin kelime haritası<br/>canlı güncellenir"]
    D5 --> D6["6. Jüriye 3 basılı<br/>çalışma kâğıdı verilir"]
```

**Yedek plan:** Kamera tanıması başarısız olursa dokunarak cevaplama her zaman açık. LLM cevapları önbelleğe alınır, internet kesilse bile demo devam eder.
