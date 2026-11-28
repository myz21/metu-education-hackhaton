# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Öğrenci tarafı telefon ve tablette (mobil web), öğretmen tarafı masaüstü tarayıcıda kullanılır. Native uygulama yok.

## Users

**Öğrenci (birincil kullanıcı).** 6–14 yaş arası, ilkokul ve ortaokuldaki işitme engelli çocuklar. Birinci dilleri Türk İşaret Dili (TİD), Türkçe okuma seviyeleri yaşıtlarının gerisinde. Köprü'yü **evde, kendi telefonu veya tabletiyle** kullanır. Öğretmen yanında değildir, bazen bir veli yardım eder. Yaptığı iş: öğretmenin verdiği okuma ödevini kendi seviyesinde okumak, bilmediği kelimeleri öğrenmek ve soruları işaret diliyle ya da dokunarak cevaplamak.

Yaş aralığı geniş. Arayüz 6 yaşındaki bir çocuğun tek başına kullanabileceği kadar sade, 14 yaşındaki birinin "bebek işi" bulmayacağı kadar ciddi olmalı.

**Öğretmen.** İşitme engelliler okulunda ya da kaynaştırma sınıfında çalışan öğretmen. Masaüstünde çalışır. Yaptığı iş: ders metnini yüklemek, her öğrenciye uyarlanan hâlini kontrol edip ödev olarak göndermek, kimin hangi kelimede zorlandığını takip etmek.

**Veli (ikincil).** Evde çocuğa yardım eder, ilerleme özetini görür.

## Product Purpose

Öğretmenin yüklediği tek bir metni, her öğrencinin bildiği kelimelere göre ayrı ayrı uyarlar. Metinde yeni kelime oranı sınırlı tutulur (yaklaşık %10), yeni kelimeler işaretlenir, dokununca pictogram ve TİD videosu açılır. Öğrenci anlama sorularını kameraya işaret yaparak cevaplar. Sistem hangi kelimenin öğrenildiğini takip eder ve sonraki metni buna göre ayarlar.

Başarı: Öğrenci metni yardım almadan okuyup anlar, öğretmen her öğrenci için ayrı metin hazırlamak zorunda kalmaz ve hangi kelimenin öğrenildiğini veriyle görür.

## Positioning

Türkiye'deki benzer projeler Türkçe ile TİD arasında çeviri yapıyor. Köprü kapalı bir döngü kuruyor: öğrencinin kelime dağarcığına göre metin uyarlama, işaret diliyle cevap alma ve kelime bazında öğrenme takibi. Uyarlama sadece bir dil modeline bırakılmıyor. Yeni kelime oranı kök analiziyle ölçülüp doğrulanıyor ve öğretmen bu ölçümü görüyor.

Köprü bir LMS değil, mevcut LMS'lerin (EBA, Google Classroom) yanına eklenen bir okuma asistanı.

## Operating Context

- **Ana döngü:** Öğretmen metin yükler → sistem her öğrenciye ayrı metin üretir → öğrenci okur, bilmediği kelimeye dokunur → soruları işaretle cevaplar → sistem kelime durumlarını günceller → öğretmen panelinde görür.
- **Öğretmen ekranları:** panel (öğrenci kartları), metin yükleme (yapıştırma ya da fotoğraf + OCR), uyarlama önizleme (öğrencilerin metinleri yan yana, yeni kelime oranlarıyla), öğrenci detayı (kelime haritası).
- **Öğrenci ekranları:** ana sayfa (bekleyen ödevler), okuma, soru (4 resimli seçenek + kamera), sonuç.
- **Kelime durumları:** bilinmiyor → öğreniliyor → öğrenildi.
- **Bağlam:** Proje ODTÜ eğitim hackathonu için geliştiriliyor. İlk değerlendirme canlı demo ile jüri önünde yapılacak. Demo senaryosu Ali (150 kelime), Ece (400) ve Mert (250) adlı üç öğrenci üzerinden ilerliyor.
- Ayrıntılı akış ve ekran taslakları: `docs/proje-akisi.md`

## Capabilities and Constraints

- **İşaret tanıma:** Kelime düzeyinde, AUTSL veri setindeki 226 TİD kelimesiyle sınırlı. Cümle tanımıyor. Sorular bu yüzden tek kelimelik cevaplarla kurulur. Her soruda 4 seçenek olur ve seçeneklerin hepsi AUTSL listesindeki kelimelerdir. Uzun cümleli seçenekler işaretle cevaplanamaz.
- **Kamera:** MediaPipe tarayıcıda çalışır, sunucuya video değil sadece iskelet koordinatları gider (KVKK). Kamera izni verilmezse ya da tanıma emin değilse öğrenci dokunarak cevaplar. Her işlemin dokunmatik bir alternatifi var.
- **Ses yok:** Kullanıcılar işitme engelli. Hiçbir bilgi ya da geri bildirim sese bağlı olamaz.
- **Dil:** Arayüz metinleri Türkçe. Koddaki isimler İngilizce.
- **Teknoloji:** React + Vite + TypeScript (`frontend/`), ASP.NET Core 8 (`backend/`), Python FastAPI yapay zekâ servisi (`ml/`).
- **Açık kararlar:** Pictogram kaynağı (ARASAAC planlanıyor, kesinleşmedi). Gösterilecek TİD videolarının kaynağı kesinleşmedi. AUTSL videoları sadece akademik kullanım lisanslı.

## Brand Commitments

- Ürün adı: **Köprü**. Arayüzde sadece bu ad görünür. Takım adı (Sirius) ürün arayüzünde yer almaz.
- Henüz logo, renk ya da yazı tipi kararı yok.

## Evidence on Hand

- İşaret tanıma modeli AUTSL test videolarıyla denendi: 226 kelime arasından 11 videonun 10'u doğru, demo senaryosundaki 4 aday modunda 3/3 doğru. Ayrıntı: `models/README.md`
- Demo metni ve üç öğrencinin uyarlanmış hâlleri: `frontend/src/api/mock.ts`
- **Olmayanlar:** Gerçek öğrenci ya da öğretmenle yapılmış bir test yok. Kullanıcı yorumu, okul iş birliği ya da etki ölçümü yok. Bunlar uydurulmamalı.

## Product Principles

1. **Önce görsel, sonra metin.** Öğrenci Türkçeyi okumakta zorlanıyor. Her yönlendirme, buton ve geri bildirim resimle ya da şekille anlaşılabilmeli. Metin destekleyicidir.
2. **Yalnız kullanılabilir.** Öğrenci evde, öğretmensiz. Hiçbir ekran açıklama gerektirmemeli ve hiçbir hata öğrenciyi çıkmaza sokmamalı.
3. **Ölçülen uyarlama.** Uyarlamanın sonucu, yeni kelime oranı ve hangi kelimelerin yeni olduğu her zaman görünür. Öğretmen sisteme körü körüne güvenmek zorunda kalmamalı.
4. **TİD birinci dil.** İşaret dili bir "erişilebilirlik eklentisi" olarak değil, öğrencinin asıl dili olarak ele alınır.
5. **Yaşa saygı.** 6 yaşındaki bir çocuk kullanabilmeli, 14 yaşındaki biri utanmamalı.

## Accessibility & Inclusion

- Kullanıcılar işitme engelli: ses, sesli uyarı ya da sadece sese dayalı video yok. Videolar işaret dili videosudur.
- Okuma seviyesi düşük: kısa cümleler, somut kelimeler, simge ve resim desteği.
- Telefon ekranında bile büyük dokunma alanları, ince motor becerisi gelişmemiş küçük çocuklar için.
- Kamerayla cevaplama sırasında eller ve üst beden kadrajda olmalı. Arayüz bunu metin okumadan anlaşılacak şekilde göstermeli.
- Hedef: WCAG 2.2 AA kontrast ve dokunma alanı gereksinimleri.
