---
name: Köprü
description: İşitme engelli çocuklar için kelime düzeyine göre uyarlanan okuma ödevleri. Yazılı Türkçe ile TİD arasında sakin bir köprü.
colors:
  ground: "#f8fafc"
  sheet: "#ffffff"
  tray: "#f1f5f9"
  ink: "#0f172a"
  ink-soft: "#475569"
  line: "#cbd5e1"
  line-soft: "#e2e8f0"
  line-strong: "#94a3b8"
  blue: "#1e40af"
  blue-deep: "#1e3a8a"
  blue-hover: "#2563eb"
  blue-tint: "#dbeafe"
  blue-wash: "#eef2ff"
  teal: "#0d9488"
  teal-bright: "#14b8a6"
  teal-ink: "#115e59"
  teal-tint: "#ccfbf1"
  yellow: "#f59e0b"
  yellow-ink: "#78350f"
  yellow-tint: "#fef3c7"
  orange: "#f97316"
  orange-ink: "#9a3412"
  orange-tint: "#ffedd5"
  green: "#15803d"
  green-tint: "#dcfce7"
  red: "#b91c1c"
  red-tint: "#fee2e2"
  paper-ali: "#db2777"
  paper-ece: "#7c3aed"
  paper-mert: "#0e7490"
typography:
  display:
    fontFamily: "Lexend, Inter, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Lexend, Inter, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Lexend, Inter, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  reading:
    fontFamily: "Lexend, Inter, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 1.15rem + 1vw, 1.75rem)"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "\"cv11\", \"ss01\""
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.06em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.blue-hover}"
  button-tid:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "48px"
  button-tid-hover:
    backgroundColor: "{colors.teal-ink}"
  button-secondary:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.blue-tint}"
  button-quiet:
    textColor: "{colors.blue}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "48px"
  button-large:
    padding: "0 32px"
    height: "56px"
  word-chip-new:
    backgroundColor: "{colors.yellow-tint}"
    textColor: "{colors.yellow-ink}"
    typography: "{typography.reading}"
    rounded: "{rounded.sm}"
  word-chip-learning:
    backgroundColor: "{colors.orange-tint}"
    textColor: "{colors.orange-ink}"
    typography: "{typography.reading}"
    rounded: "{rounded.sm}"
  word-chip-learned:
    backgroundColor: "{colors.green-tint}"
    textColor: "{colors.green}"
    typography: "{typography.reading}"
    rounded: "{rounded.sm}"
  word-chip-plain:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.blue-deep}"
    typography: "{typography.reading}"
    rounded: "{rounded.sm}"
  pill-blue:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  pill-teal:
    backgroundColor: "{colors.teal-tint}"
    textColor: "{colors.teal-ink}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  pill-amber:
    backgroundColor: "{colors.yellow-tint}"
    textColor: "{colors.yellow-ink}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  pill-coral:
    backgroundColor: "{colors.orange-tint}"
    textColor: "{colors.orange-ink}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  pill-green:
    backgroundColor: "{colors.green-tint}"
    textColor: "{colors.green}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  pill-neutral:
    backgroundColor: "{colors.tray}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.full}"
    padding: "2px 12px"
  card:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.lg}"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  nav-link-active:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "40px"
  filter-pill:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "40px"
  filter-pill-active:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.sheet}"
  tab-active:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.blue}"
    rounded: "{rounded.md}"
    height: "56px"
  tab-tid-active:
    backgroundColor: "{colors.teal-tint}"
    textColor: "{colors.teal-ink}"
    rounded: "{rounded.md}"
    height: "56px"
  a11y-trigger:
    backgroundColor: "{colors.blue-wash}"
    textColor: "{colors.blue}"
    rounded: "{rounded.md}"
    size: "48px"
  avatar:
    textColor: "{colors.sheet}"
    rounded: "{rounded.full}"
    size: "40px"
---

# Design System: Köprü

## Overview

**Creative North Star: "Kök ve Ek Köprüsü"**

Köprü, yazılı Türkçeyi yeni öğrenen ve TİD'i birinci dil olarak kullanan çocuklar ile onların öğretmenleri için sakin, kurumsal ve sıcak bir çalışma yüzeyidir. Zemin parlamayan açık kayrak, içerik beyaz kartlarda durur ve ayrım gölgeyle değil ince kenarlıkla kurulur. Ekranda en çok konuşan şey kelimenin kendisidir. Her kelime kökü kalın, eki ayrı bir parça olarak gösterilen bir çiptir ve yeni kelime kehribar renkle öne çıkar.

Renkler süs değil, görevdir. Kobalt eylemi ve gezinmeyi, turkuaz işaret dilini, kehribar kökü ve yeni kelimeyi, mercan eki ve öğrenilmekte olanı, yeşil öğrenileni taşır. Bir rengi gördüğünde çocuk ve öğretmen ne olduğunu bilir. Bu yüzden roller karışmaz ve hiçbir renk yalnız başına anlam taşımaz: kelime durumu şekille de kodlanır.

Dünya, kullanıcının Stitch tasarımından ("Bimodal Educational Literacy") seçilerek alındı ve çocuklara göre sadeleştirildi. Ekranda teknik terim, hız düğmesi, uydurma iddia ve fotoğraflı avatar yoktur. Kategorinin maskotlu, oyuncaklı ve kalabalık rozetli düzeni reddedilir.

**Key Characteristics:**
- Kayrak zemin, beyaz kart, 1px kenarlık, 16px köşe.
- Kök-ek kelime çipi imza öğedir.
- Renk rolleri katıdır, her renk tek bir anlam taşır.
- Kelime durumu renkle birlikte şekille kodlanır (kesik çizgi, yarım dolu, dolu).
- Lexend okuma ve başlık, Inter arayüz.
- Rozet, filtre ve gezinme hap biçiminde.
- Ses yok. Her işaret eyleminin dokunmatik karşılığı var.
- Her iki üst çubukta erişilebilirlik menüsü: büyük yazı ve yüksek kontrast.
- Ekran yalnız doğru olanı söyler. Çocuğa güven yüzdesi gösterilmez, video yokken "İzle" yazılmaz.

## Colors

Sakin kayrak nötrler üzerinde, her biri tek bir göreve bağlı beş doygun vurgu.

### Primary
- **Kobalt** (`blue`): Ana eylem ve gezinme. Birincil buton, etkin gezinme hapı (`blue-tint` zemin, `blue-deep` yazı), bağlantılar, marka adı ve logo karesi. Üzerine gelindiğinde `blue-hover`, odak halkası da `blue-hover`. İkincil buton `blue-wash` zemin ile kobaltın sessiz hâlidir.

### Secondary
- **TİD Turkuazı** (`teal`): İşaret diline ait her şey. TİD butonu ("Pratik" dahil), kamera kaydedicinin çerçevesi ve canlı göstergesi (`teal-bright`), kameranın gördüğü işaret kartı, kelime kartındaki TİD video alanı, "TİD ile cevap" hapı, TİD Pratik sekmesi ve pratik kelime kutusunun hover hâli. Tek istisnası "bilinen kelime" payıdır: kehribar "yeni" ile çift olarak durduğunda (hap ve ikili oran çubuğu).

### Tertiary
- **Kök Kehribarı** (`yellow`, `yellow-tint`, `yellow-ink`): Kelimenin kökü ve yeni kelime. Yeni kelime çipi, metinde eşleşen kelimenin alt çizgisi, seçili çipin 3px halkası, metin seçimi (`::selection`).
- **Ek Mercanı** (`orange`, `orange-tint`, `orange-ink`): Ek ve öğreniliyor durumu. Yeni çipin içindeki ek parçası, öğreniliyor çipi, "Soru 2/4" gibi devam eden etkinlik hapı.

### Geri Bildirim
- **Doğrulama Yeşili** (`green`, `green-tint`): Öğrenildi ve doğru. Öğrenilmiş çip, "Bitirdi" hapı, haftalık kazanım.
- **Hata Kırmızısı** (`red`, `red-tint`): Yalnız hata durumu ve yanlış cevap.

### Öğrenci Renkleri
- **Ali** (`paper-ali`), **Ece** (`paper-ece`), **Mert** (`paper-mert`): Sadece öğrencinin baş harf dairesinde ve ad hapında. Bilinmeyen öğrenci kobalta düşer. Bu renkler hiçbir anlam rolüyle çakışmayacak şekilde seçildi.

### Yüksek Kontrast
Erişilebilirlik menüsünden açılan yüksek kontrast modu yeni renk eklemez, nötrleri sertleştirir: zemin beyaza, `ink-soft` #1e293b'ye, `line` #475569'a, `line-soft` #94a3b8'e, `tray` #e2e8f0'a, `blue-wash` #dbeafe'ye döner. Vurgu renkleri ve rolleri aynı kalır.

### Neutral
- **Kayrak Zemin** (`ground`): Sayfa zemini, parlamaz.
- **Kart Beyazı** (`sheet`): Kart, sayfa, üst çubuk.
- **Gömme Alan** (`tray`): Kart içindeki ikincil alan, nötr hap, gezinme hover.
- **Gece Mürekkebi** (`ink`): Ana metin. **Yumuşak Mürekkep** (`ink-soft`): ikincil metin, etiket, yardımcı not.
- **Kenarlıklar** (`line`, `line-soft`, `line-strong`): Kart kenarı `line`, pictogram kutusu `line-soft`, girdi hover ve kaydırma çubuğu `line-strong`.

### Named Rules
**The Tek Anlam Rule.** Her vurgu rengi tek bir şey söyler. Kobalt eylem, turkuaz işaret dili, kehribar kök ve yeni, mercan ek ve öğreniliyor, yeşil öğrenildi, kırmızı hata. Bir rengi başka bir amaç için ödünç almak yasaktır.

**The Turkuaz Kapı Rule.** Turkuaz bir işaret dili kapısıdır. Bir eleman kamerayı, videoyu ya da işaret etmeyi göstermiyorsa turkuaz olamaz. Tek istisna kehribar "yeni" ile çift duran "bilinen" payıdır (hap ve oran çubuğu). İlerleme, istatistik, bilgi notu ve yükleniyor göstergesi turkuaz değildir.

**The Renk Yetmez Rule.** Kelime durumu asla yalnız renkle anlatılmaz. Bilinmiyor kesik çizgili, öğreniliyor yarım dolu, öğrenildi tam dolu işaretle gösterilir.

## Typography

**Display Font:** Lexend (Inter ve system-ui yedekli)
**Body Font:** Inter (system-ui yedekli)

**Character:** Lexend geniş harf aralığıyla okumayı öğrenen çocuğa nefes aldırır ve başlıklarda sıcak bir ses verir. Inter arayüzde nötr ve sıkı kalır. İkisi de değişken ağırlıklı woff2 olarak projede barındırılır (`frontend/src/design/fonts`). Inter kullanıcının sabitlediği seçimdir.

### Hierarchy
- **Display** (Lexend 700, 2.5rem, 1.25): Yalnız giriş ekranındaki marka başlığı.
- **Headline** (Lexend 700, 1.75rem, 1.25): Sayfa başlığı, ödev başlığı, büyük istatistik rakamı.
- **Title** (Lexend 600, 1.25rem, 1.25): Kart ve panel başlığı, marka adı.
- **Reading** (Lexend 600 kök ve 400 ek, 1.375rem ile 1.75rem arası akışkan, 1.35): Öğrencinin okuduğu metin. Kelimeler çip olarak sarılır, satır arası çip aralığıyla (12px) açılır.
- **Body** (Inter 400, 1rem, 1.6): Arayüz metni, açıklama. Uzun metin 60 ile 75ch arasında tutulur.
- **Büyük yazı modu:** Erişilebilirlik menüsü kök yazı boyutunu %118,75'e çıkarır. Tüm ölçek rem tabanlı olduğu için hiyerarşi oranı korunur.
- **Label** (Inter 700, 0.75rem, 0.06em, büyük harf, `ink-soft`): Kart içindeki veri etiketi. "Kök" ve "Ek" parça adları, "Resim" ve "TİD video" alan adları, tablo başlıkları, istatistik altyazıları.

### Named Rules
**The Kök Kalın Rule.** Okuma metninde kök 600, ek 400 ağırlık ve hafif solgunluktadır ve arada yarım opaklıkta bir orta nokta (·) durur. Ağırlık farkı rengi görmeyen göz için de kökü işaretler.

**The Etiket Veriye Aittir Rule.** Küçük büyük harf etiket bir veriyi ya da alanı adlandırır, kart içinde durur. Sayfa başlığının üstüne süs başlık olarak konmaz.

## Layout

Öğrenci tarafı telefon önce tasarlanır: tek sütun, en fazla 720px, yan boşluk 16px, sabit beyaz üst çubuk (64px). Öğretmen tarafı masaüstü önce: içerik en fazla 1280px, üst çubuk 68px, kenar boşluğu 24px. 720px altında öğretmen çubuğu yalnız ikonlara iner.

Boşluk 4px tabanlı bir merdivendir (4, 8, 12, 16, 24, 32, 48, 64). Kart içi dolgu çoğunlukla 16px dikey 24px yataydır. Öğretmen uyarlama önizlemesinde her öğrenci eşit genişlikte bir sütundur ve 1000px altında alt alta iner. Liste ızgaraları `minmax(320px, 1fr)` ile kendini doldurur. Detay ekranları 8 ile 4 oranlı iki sütundur.

Öğrenci ana sayfası, Sözlüğüm ve TİD Pratik ekranlarında altta sabit bir sekme çubuğu durur, ana alan altta 96px artı güvenli alan kadar boşluk bırakır. Odaklı görev ekranlarında (okuma ve sorular, `/student/:id/:görev/:id`) sekme çubuğu gizlenir, çocuğun dikkati tek işte kalır.

Dokunma hedefi en az 48px, çocuk ekranındaki büyük butonlar 56px'tir.

### Named Rules
**The Tek İş Rule.** Okuma ve soru ekranları odaklı görevdir. Alt sekme çubuğu orada görünmez.

**The Eşit Sütun Rule.** Öğrenci karşılaştırması her zaman eşit genişlikte sütunlardır. Hiçbir öğrenci görsel olarak öne çıkarılmaz.

## Elevation & Depth

Sistem düzdür. Ayrım kenarlıkla yapılır, gölge yalnız varlığı fısıldar. Kartlar `line` kenarlıkla ve neredeyse görünmeyen düz gölgeyle durur. Gerçek kalkış yalnız üstte açılan katmanlara verilir: kelime kartı, erişilebilirlik menüsü ve sabit eylem çubuğu. Alttaki sekme çubuğu yukarı doğru hafif bir gölgeyle içeriğin üstünde durur. Üst çubuk yarı saydam beyaz ve 8px bulanıklıkla içeriğin üstünde kalır.

### Shadow Vocabulary
- **Düz** (`box-shadow: 0 1px 3px rgb(15 23 42 / 0.05)`): Kart dinlenme hâli.
- **Kalkış** (`box-shadow: 0 10px 25px -5px rgb(15 23 42 / 0.12)`): Kelime kartı (alt sayfa), erişilebilirlik menüsü, sabit gönder çubuğu.
- **Alt Çubuk** (`box-shadow: 0 -4px 16px rgb(15 23 42 / 0.06)`): Öğrenci sekme çubuğu.
- **Halka** (`box-shadow: 0 0 0 3px`): Gölge değil durum. Seçili çipte kehribar, odaktaki girdide `blue-tint`.

### Named Rules
**The Kenarlık Önce Rule.** Bir yüzeyi ayırmak için önce 1px kenarlık kullan. Gölge yalnız yüzeyin gerçekten diğerlerinin üstünde açıldığı yerde artar.

## Shapes

Yumuşak, sakin köşeler ve dört kademeli bir köşe merdiveni. Kelime çipi 8px, buton, girdi ve pictogram kutusu 12px, kart ve kelime kartı 16px, hap, avatar ve ilerleme çubuğu tam yuvarlaktır. Kelime kartı telefonda yalnız üst köşeleri yuvarlak bir alt sayfadır, 600px üstünde ortada tam yuvarlak bir kart olur. Kenarlık kalınlığı 1px (kart) ve 1.5px (seçilebilir kutu, girdi, çip, buton) olarak iki değerlidir. Durum işaretleri 14px, 4px köşeli küçük karelerdir.

## Components

### Buttons
Güvenli ve net. Düz renk, gölgesiz, basınca hafifçe çöker.
- **Shape:** Yumuşak köşe (12px), en az 48px yükseklik, 24px yatay dolgu, Inter 600.
- **Primary:** Kobalt zemin, beyaz yazı. Hover `blue-hover`.
- **TİD:** Turkuaz zemin, beyaz yazı, hover `teal-ink`. Yalnız işaret dili eylemleri için (kamerayı aç, işaretle cevapla).
- **Secondary:** `blue-wash` zemin, `blue-deep` yazı, hover `blue-tint`.
- **Quiet:** Saydam, kobalt yazı, 12px dolgu, hover `blue-wash`.
- **Large:** 56px yükseklik, 32px dolgu, 1.125rem yazı. Çocuk ekranının ana eylemi.
- **Hover / Focus / Active:** Renk geçişi 0.15s, basınca `scale(0.98)`, odakta 3px `blue-hover` dış çizgi 2px aralıkla. Devre dışı yarı opak.

### Kök-Ek Kelime Çipi (imza öğe)
Okuma metninin yapı taşı. `splitWord` yüzey biçimini kök, ek ve noktalama olarak böler ve çip her parçayı ayrı gösterir.
- **Shape:** 8px köşe, Lexend, 1.5px kenarlık, satır içi akış.
- **New:** `yellow-tint` zemin, `yellow-ink` yazı, alt kenarda 2px kehribar çizgi, ek parçası `orange-ink`.
- **Learning:** Soldan yarısı `orange-tint`, sağ yarısı beyaz dolgu, mercan kenarlık. Yarım dolu şekil durumu söyler.
- **Learned:** `green-tint` zemin, yeşil yazı, tam dolu.
- **Plain:** Bilinen kelime, `blue-wash` zeminli sakin bir kutucuk. Kök `blue-deep` ve 500 ağırlık, ek `ink-soft`. Yeni kelimeden daha sessizdir ama metin yine çiplerden kurulur.
- **Interactive:** Dokunulabilen çip bir butondur. Hover ve seçili hâlde 3px kehribar halka, basınca `scale(0.97)`.
- **Custom:** Öğrenci adı gibi renkli hap, beyaz yazı, tam yuvarlak.

### Chips (Pill)
- **Style:** Tam yuvarlak hap, `2px 12px` dolgu, 0.875rem Inter 600, sayılar tablo hizalı. Her ton kendi `-tint` zemini ve koyu yazısıyla.
- **Tonlar:** `blue` gezinme ve süreç (Okuyor, Soru 1/4), `teal` TİD ve bilinen pay, `amber` yeni kelime sayısı, `coral` devam eden soru, `green` bitti ve kazanım, `red` hata, `neutral` sayım. İkon gerekiyorsa 14px Lucide ikonu yazının solunda.

### Filtre Hapları
- **Style:** 40px yüksek, tam yuvarlak, beyaz zemin, 1.5px `line` kenarlık, `ink-soft` yazı. Sayı içteki küçük `tray` hapta, tablo hizalı.
- **State:** Seçili filtre (`aria-pressed`) kobalt dolgu ve beyaz yazı, iç sayı hapı yüzde 20 beyaz. Dar ekranda yatay kayar.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** `sheet`, iç alanlar `tray`.
- **Shadow Strategy:** Düz gölge (Elevation & Depth).
- **Border:** 1px `line`.
- **Internal Padding:** 16px ile 24px.
- **Seçilebilir kutu:** Aynı kart, 1.5px kenarlıkla. Kenarlık ve zemin 0.15s'de değişir.

### Inputs / Fields
- **Style:** Beyaz zemin, 1.5px `line` kenarlık, 12px köşe, `12px 16px` dolgu. Etiket üstte, Inter 600, 0.875rem.
- **Focus:** Kenarlık kobalta döner, dışında 3px `blue-tint` halka.
- **Hover:** Kenarlık `line-strong`.
- **Placeholder:** `ink-soft`.
- **Arama alanı:** 52px yükseklik, 16px köşe, solda 48px içeride arama ikonu, 1.125rem yazı.

### Navigation
- **Üst çubuk:** Sabit, yüzde 92 opak beyaz, 8px bulanıklık, alt kenarda 1px `line`. Solda logo ve "Köprü" (Lexend 700, kobalt).
- **Öğretmen gezinmesi:** 40px yüksek haplar, `ink-soft` yazı. Hover `tray`, etkin sayfa `blue-tint` zemin ve `blue-deep` yazı. Dar ekranda yalnız ikon.
- **Öğrenci çubuğu:** Logo, sağda erişilebilirlik düğmesi, öğrencinin baş harf dairesi ve adı.
- **Öğrenci sekme çubuğu:** Altta sabit, en fazla 720px, üst köşeleri 16px yuvarlak beyaz şerit, üstte 1px `line`. Üç eşit sekme (Okuma, Sözlüğüm, TİD Pratik), her biri 56px yüksek, 24px ikon üstte ve 0.875rem Inter 600 ad altta. Etkin sekme `blue-wash` zemin ve kobalt yazı, etkin TİD Pratik `teal-tint` zemin ve `teal-ink` yazı. Odaklı görev ekranlarında gizlidir.

### Erişilebilirlik Menüsü
Her iki üst çubukta 48px kare, 12px köşeli, `blue-wash` zeminli kobalt bir düğme. Açılınca `blue-tint` olur ve altında 240px genişlikte, 16px köşeli, 1.5px kenarlıklı ve kalkış gölgeli bir menü açar. İki seçenek var: Büyük yazı ve Yüksek kontrast. Her satır 48px yüksek, sağda 20px kobalt onay kutusu. Dışarı tıklama ve Escape menüyü kapatır. Tercih tarayıcıda saklanır ve `<html>` üzerine yazılır.

### Logo
Kobalt kare (boyutun yüzde 28'i köşe) içinde beyaz Lucide el ikonu. Markanın tek görsel işareti.

### Avatar
Öğrencinin baş harfi, kendi öğrenci renginde tam daire, beyaz Lexend 700. Fotoğraf kullanılmaz.

### Durum İşareti
14px kare, 4px köşe. Bilinmiyor: 2px kesik `ink-soft` çerçeve. Öğreniliyor: mercan çerçeve, yarısı dolu. Öğrenildi: tam yeşil. Durum adının yanında durur, onun yerine geçmez.

### Pictogram
Kare kutu, beyaz zemin, 1px `line-soft` kenarlık, 12px köşe, resim kutunun yüzde 82'si. ARASAAC pictogramları. Resim yoksa boş yuva gösterilir: `tray` dolgu, 1.5px kesik `line` kenarlık ve ortada `line-strong` renkte soluk bir "resim yok" ikonu (kutunun yüzde 40'ı).

### İşaret Kaydedici
Cevap ve pratik ekranlarının ortak turkuaz kamerası. 4:3 oranlı, gece mürekkebi zeminli, 2px `teal-bright` çerçeveli ve 16px köşeli bir pencere, görüntü aynalanır ve üstünde ince turkuaz bir el yerleşim kılavuzu durur. Sol üstte "Kamera açık" hapı (`teal-tint`, nabız gibi atan `teal-bright` nokta), kayıtta kırmızıya döner. Geri sayım 6rem Lexend 700 rakamla ortada belirir. Kayıt sırasında altta yüzde 85 mürekkep şerit "İşaretini yap" der ve turkuaz ilerleme çubuğu dolar. Kamera hatası `red-tint` bir not olarak gelir. Azaltılmış harekette nabız, geri sayım ve dönen ikon durur.

### Sözlük Kelime Kartı
Beyaz kart, solda 72px pictogram, sağda Lexend 1.25rem kelime ve durum hapı (öğrenildi yeşil, öğreniliyor mercan, bilinmiyor nötr, içinde durum işareti). Altta eşit iki buton: ikincil "Kartı aç", kelimenin gerçek bir işaret videosu varsa "İzle", ve öğrenilmemiş kelimeler için turkuaz "Pratik". Tek buton kaldığında tam genişliğe yayılır.

### Pratik
- **Seçim ızgarası:** İki sütunlu seçilebilir kutular, ortada 80px pictogram ve altında Lexend 1.25rem 600 kelime. Hover'da kenarlık turkuaz ve zemin `teal-tint`.
- **Hedef kart:** 96px pictogram, Lexend başlık ve kısa yönerge. Altında gece mürekkebi zeminli bir not dürüstçe "Öğretmen videosu henüz eklenmedi" der, ikonu `teal-bright`.
- **Geri bildirim kartı:** Doğruysa yeşil kenarlık ve `green-tint` zemin, değilse mercan kenarlık ve `orange-tint` zemin ile "tekrar dene". Kırmızı kullanılmaz, deneme hata değildir. Altta eşit iki büyük buton: tekrar ve başka kelime.

### Kelime Kartı (alt sayfa)
Bir kelimeye dokununca açılan `dialog`. Telefonda alttan 24px yükselip belirir (`--dur` 0.25s, `ease-out`), arka plan yüzde 45 gece mürekkebi. Kök ve ek parçaları etiketli kutularda, altında resim ve TİD video alanı. Video yoksa dürüst bir boş durum gösterilir.

### Yükleniyor ve Boş Durum
Ortalanmış not. Yükleniyor üç 12px nokta sırayla zıplar. Hata notu kırmızı. Azaltılmış hareket tercihinde tüm animasyonlar durur ve `--dur` sıfırlanır.

### Named Rules
**The Doğruyu Söyle Rule.** Ekran yalnız gerçek olanı gösterir. Çocuğa güven yüzdesi gösterilmez, gerçek video yokken "İzle" yazılmaz, eksik içerik boş durum olarak açıkça söylenir.

## Do's and Don'ts

### Do:
- **Do** okuma metnindeki her kelimeyi kök-ek çipi olarak göster, kökü 600 ve eki 400 ağırlıkla.
- **Do** yeni kelimeyi kehribar (`yellow-tint` zemin ve 2px `yellow` alt çizgi) ile işaretle.
- **Do** kelime durumunu renkle birlikte şekille kodla: kesik çizgi, yarım dolu, dolu.
- **Do** her işaret dili eylemini turkuaz yap ve yanına dokunmatik bir alternatif koy.
- **Do** yüzeyleri 1px `line` kenarlık ve 16px köşeli beyaz kartla ayır.
- **Do** rozet, filtre ve gezinmeyi hap biçiminde kur.
- **Do** dokunma hedeflerini en az 48px, çocuğun ana eylemini 56px yap.
- **Do** öğrenciyi baş harf dairesiyle göster.
- **Do** pictogram ya da video yoksa dürüst bir boş durum göster (kesik çizgili yuva, "henüz eklenmedi" notu).
- **Do** pratikte yanlış denemeyi mercanla "tekrar dene" olarak göster.
- **Do** her ölçüyü rem ile kur ki büyük yazı modu tüm ekranı orantılı büyütsün.

### Don't:
- **Don't** turkuazı işaret dili dışında bir şey için kullan. Tek istisna kehribar "yeni" ile çift duran "bilinen" payıdır.
- **Don't** çocuğa güven yüzdesi ya da tanıma skoru göster. Kamera yalnız gördüğü işareti söyler.
- **Don't** gerçek bir video yokken "İzle" düğmesi koy.
- **Don't** okuma ve soru ekranında alt sekme çubuğunu göster.
- **Don't** kehribarı uyarı ya da genel vurgu rengi yap. O kök ve yeni kelimenin rengidir.
- **Don't** kelime durumunu yalnız renkle anlat.
- **Don't** ekranda teknik terim (DTW, BEP, Zeyrek, bimodal), hız düğmesi ya da doğrulanmamış iddia (müfredat uyumu, sahte yüzde) göster.
- **Don't** fotoğraflı avatar, maskot ya da kalabalık rozet duvarı ekle.
- **Don't** sayfa başlığının üstüne küçük büyük harf süs başlık koy. Büyük harf etiket yalnız kart içindeki veriyi adlandırır.
- **Don't** kartlara ağır gölge ver. Kalkış gölgesi yalnız açılan katmanlara aittir.
- **Don't** ses ya da sese dayalı geri bildirim kullan.
