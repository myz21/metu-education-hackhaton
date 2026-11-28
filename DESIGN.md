---
name: Köprü
description: İşitme engelli çocuklar için kelime düzeyine göre uyarlanan okuma ödevleri. Elişi kâğıdı kolajı.
colors:
  ground: "#f1f4f7"
  sheet: "#ffffff"
  ink: "#1b2333"
  ink-soft: "#46516a"
  line: "#cbd3de"
  line-strong: "#9aa6b8"
  blue: "#2457e6"
  blue-deep: "#1a3fb0"
  blue-tint: "#e3eafd"
  yellow: "#ffc629"
  yellow-tint: "#fff3cc"
  orange: "#ff7a2f"
  orange-tint: "#ffe6d6"
  green: "#1a8a4c"
  green-tint: "#d7f0e1"
  red: "#d33a2c"
  red-tint: "#fbe1de"
  paper-ali: "#e5566f"
  paper-ece: "#7a4de0"
  paper-mert: "#0a8287"
typography:
  headline:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  reading:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 1.2rem + 1.4vw, 2rem)"
    fontWeight: 400
    lineHeight: 1.3
  body-lg:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
    fontFeature: "tnum"
  caption:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  mark: "2px"
  paper: "4px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
  touch: "48px"
  touch-child: "64px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.sheet}"
    typography: "{typography.body}"
    rounded: "{rounded.paper}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.blue-deep}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.paper}"
    padding: "0 24px"
    height: "48px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.blue-deep}"
    rounded: "{rounded.paper}"
    padding: "0 12px"
    height: "48px"
  button-quiet-hover:
    backgroundColor: "{colors.blue-tint}"
  button-large:
    rounded: "{rounded.paper}"
    padding: "0 32px"
    height: "64px"
  input-field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.paper}"
    padding: "12px"
  teacher-shell-bar:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.sheet}"
    height: "64px"
  paper-strip-new:
    backgroundColor: "{colors.yellow}"
    textColor: "{colors.ink}"
  paper-strip-learning:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.ink}"
  paper-strip-learned:
    backgroundColor: "{colors.green}"
    textColor: "{colors.sheet}"
  answer-option:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "16px 12px"
---

# Design System: Köprü

## Overview

**Creative North Star: "Okul Masasındaki Elişi Kâğıdı"**

Köprü, açık soğuk bir karton zemine yapıştırılmış elişi kâğıtlarından kurulur. Metin beyaz kâğıt yapraklarda durur, yeni kelimeler bu yaprağa makasla kesilip yapıştırılmış sarı şeritlerdir. Çocuk bir şeride dokunduğunda kâğıt hafifçe kalkar, kelime öğrenildikçe şeridin rengi ve şekli değişir ve sonunda yeşil olarak yerine oturur. Bütün görsel dil bu tek fikirden çıkar. Kesik kenarlar, en çok 1.5° eğim, yumuşak kâğıt gölgesi ve elişi paketinin doygun renkleri.

Öğrenci tarafı tek sütunlu, büyük yazılı ve büyük dokunma alanlıdır. Kabuk şeridinin rengi o öğrencinin kendi kâğıdıdır. Öğretmen tarafı daha sıkı bir ızgara disipliniyle çalışır, mavi kabuk şeridi altında sayılar tabular hizalanır ve aynı metnin öğrenci başına uyarlanmış hâlleri yan yana sütunlarda karşılaştırılır. İki taraf aynı malzemeyi paylaşır, yoğunlukları farklıdır.

Dünya, eğitim uygulamalarının beyaz zemin, yuvarlak kart, maskot ve rozet düzenini bilerek reddeder. Ciddiyet ile çocuksuluk arasındaki denge malzemeden gelir. Kâğıt oyunbazdır ama süs değildir, her şerit bir kelimenin durumunu taşır.

**Key Characteristics:**
- Açık soğuk karton zemin üstünde kesik kenarlı beyaz kâğıt yapraklar
- İmza öğe: yeni kelimeye yapıştırılmış, dokununca kalkan sarı kâğıt şerit
- Kelime durumu renkle birlikte şekille kodlanır (kesik çizgi, yarım dolu, tam dolu)
- Tek yazı ailesi, başlıkta kalın ağırlık
- Köşeler en çok 4px, eğim en çok 1.5°
- Tek hareket dili: 0.4s, hafif taşma, reduced-motion'da kapalı
- Her öğrencinin kendi kâğıt rengi var

## Colors

Elişi paketinden alınmış doygun düz renkler, soğuk açık bir karton zemin ve koyu lacivert mürekkep. Renkler yüzey boyamak için değil, kâğıt parçası olmak için vardır.

### Primary
- **Elişi Mavisi** (blue): Öğretmen kabuk şeridi, birincil eylem butonu, odak halkası ve imleç rengi. Üzerine beyaz yazı gelir.
- **Koyu Mavi** (blue-deep): Mavinin üzerine gelme hâli, bağlantı ve sessiz buton yazısı, aktif sekmenin yazısı.
- **Mavi Tül** (blue-tint): Sessiz butonun üzerine gelme zemini.

### Secondary
- **Yeni Kelime Sarısı** (yellow): Sadece yeni kelime şeridi, metin seçimi ve logodaki üst şerit. Mavi kabuk üzerindeki odak halkası da sarıdır.
- **Sarı Tül** (yellow-tint): Öğretmenin özgün metin özetinde eşleşen kelimenin arka planı.

### Tertiary
- **Öğreniliyor Turuncusu** (orange) ve tülü (orange-tint): Öğreniliyor durumu. Şeritte yarım dolu degrade olarak kullanılır.
- **Öğrenildi Yeşili** (green) ve tülü (green-tint): Öğrenildi durumu ve doğru cevap. Değer sözleşmedeki #1F9D57'den koyulaştırıldı, çünkü öğrenilen şeritte üstüne beyaz yazı gelir ve kontrastın geçmesi gerekir.
- **Hata Kırmızısı** (red) ve tülü (red-tint): Yanlış cevap ve hata notu.

### Öğrenci Kâğıtları
- **Mercan** (paper-ali), **Mor** (paper-ece), **Turkuaz** (paper-mert): Her öğrencinin kendi kâğıdı. Öğrenci kabuk şeridinin zemini, öğretmen önizlemesindeki isim şeridi ve öğrenci baş harfinin rengi. Üçü de üzerine kalın büyük beyaz yazı için kontrast geçecek kadar koyulaştırıldı. Bilinmeyen öğrenci kimliği maviye düşer.

### Neutral
- **Soğuk Karton** (ground): Sayfa zemini. Saf beyaz değil, kâğıtların üstünde durduğu masa.
- **Beyaz Kâğıt** (sheet): Yapraklar, girdiler, seçenek kutuları, ikincil buton.
- **Lacivert Mürekkep** (ink): Gövde ve başlık yazısı.
- **Soluk Mürekkep** (ink-soft): Yardımcı metin, sayaç etiketleri, bilinmiyor işaretinin kesik çizgisi.
- **Çizgi** (line) ve **Koyu Çizgi** (line-strong): Girdi kenarı, ayraçlar, ikincil buton kenarı, kaydırma çubuğu.

### Named Rules
**The Şerit Rengi Rule.** Sarı, turuncu ve yeşil kelime durumuna ayrılmıştır. Süs, vurgu ya da kategori rengi olarak kullanılmaz. Sarı bir şey görüldüğünde anlamı "bu kelime yeni" olmalıdır.

**The Öğrenci Kâğıdı Rule.** Öğrenci rengi kimliktir. Bir öğrenciye ait her şerit ve kabuk o öğrencinin kâğıt renginden gelir, başka bir anlam taşımaz.

## Typography

**Display Font:** Atkinson Hyperlegible Next (system-ui, sans-serif yedeğiyle)
**Body Font:** Atkinson Hyperlegible Next

**Character:** Tek aile, değişken ağırlık (200 ile 800 arası, latin ve latin-ext alt kümeleri yerelde barındırılır). Okuma güçlüğü yaşayan çocuklar için ayırt edilebilir harf biçimleri seçildi. Hiyerarşi aile değiştirerek değil, ağırlık ve boyutla kurulur.

### Hierarchy
- **Headline** (800, 2.75rem, 1.15): Sayfa başlıkları. Sıkı harf aralığıyla.
- **Title** (800, 2rem, 1.15): Bölüm başlıkları, öğrenci isim şeritleri, yeni kelime oranı sayısı.
- **Reading** (400, 1.5rem ile 2rem arası akışkan, 1.3): Öğrencinin okuma metni. Telefonda bile 24px altına inmez.
- **Body Large** (400, 1.25rem, 1.6): Öğretmen tarafında özgün metin, 75ch sınırıyla.
- **Body** (400, 1rem, 1.5): Arayüz metni. Buton ve etiketlerde 700.
- **Label** (700 veya 400, 0.875rem): Sayaçlar, ölçü etiketleri, kabuk meta bilgisi. Sayılar tabular.
- **Caption** (400, 0.8125rem): Alt bilgi ve pictogram kaynak notu.

Sonuç ekranındaki tek büyük sayı (5rem, 800) bu ekrana özgüdür, ölçeğe eklenmez.

### Named Rules
**The Tabular Sayı Rule.** Öğretmenin gördüğü her oran, sayaç ve yüzde tabular rakamla yazılır ve Türkçe biçimde gösterilir (%9,5). Sütunlar arasında sayılar hizalı karşılaştırılabilmelidir.

**The Büyük Harf Yok Rule.** Etiketler büyük harfe çevrilmez ve harf aralığı açılmaz. Başlık üstüne küçük üst etiket konmaz.

## Layout

Boşluk 4px tabanlı sekiz adımlı bir ölçekle kurulur (4, 8, 12, 16, 24, 32, 48, 64). Kabuk şeritleri 64px yüksekliğindedir ve yapışkandır.

Öğretmen tarafı 1280px'e kadar ortalanmış bir kolon içinde çalışır, yan dolgu 24px. Ekranlar oranlı ızgaralarla bölünür (7/5, 8/4, eşit üç sütun) ve hizalar tek kolon sisteminden gelir. Uyarlama önizlemesinde öğrenci sayısı kadar eşit sütun vardır ve "Ödev olarak gönder" alt kenarda sabit durur. 1000px altında sütunlar tek kolona iner, 720px altında kabuktaki gezinme yalnızca simgeye düşer.

Öğrenci tarafı 720px'e kadar tek kolondur, yan dolgu 16px. Okuma metni kelime birimlerinden oluşan esnek bir akışla dizilir, pictogram kelimenin üstünde durur. Bir sonraki adım butonu ekranın alt kenarına yapışır ve zemin rengine eriyen bir geçişle metinden ayrılır.

Dokunma alanı öğretmende en az 48px, çocuk eylemlerinde 64px'tir.

## Elevation & Depth

Derinlik kâğıt katmanlarından gelir. Zemin masa, beyaz yapraklar masaya konmuş kâğıt, şeritler ise yaprağa yapıştırılmış parçalardır. Gölgeler yumuşak, kısa ve mürekkep renginden türetilmiştir. Sert, kaydırılmış gölge kullanılmaz.

### Shadow Vocabulary
- **Yapışık** (shadow-flat, `0 1px 1px rgb(27 35 51 / 0.1), 0 2px 6px rgb(27 35 51 / 0.08)`): Masaya yatmış kâğıt. Birincil buton.
- **Kalkmış** (shadow-lift, `0 4px 8px rgb(27 35 51 / 0.12), 0 14px 28px rgb(27 35 51 / 0.14)`): Kalkan ya da öne gelen kırpılmamış kâğıt. Kelime kartı ve seçilmiş kart.
- **Yaprak gölgesi** (`drop-shadow(0 1px 1px rgb(27 35 51 / 0.1)) drop-shadow(0 3px 6px rgb(27 35 51 / 0.07))`): Kesik kenarlı yaprakta filter ile verilir, böylece kırpılan kenar gölgeyi kesmez.
- **Kesik parça kalkışı** (`drop-shadow(0 4px 6px rgb(27 35 51 / 0.14)) drop-shadow(0 12px 18px rgb(27 35 51 / 0.12))`): Kesik kenarlı küçük parça kalktığında (doğru cevap kutusu) kalkmış gölgenin filter karşılığı.

### Named Rules
**The Kâğıt Kalkar Rule.** Gölge durum değişikliğine cevap verir. Bir kâğıt dokunulduğunda, seçildiğinde ya da doğru olduğunda düzleşir (eğim 0°), hafifçe yükselir ve kalkmış gölgeyi alır. Durgun hâlde kâğıtlar yapışıktır.

## Shapes

Köşeler yuvarlak değil, makasla kesilmiştir. Büyük yapraklar dört köşesi birkaç piksel kaydırılmış bir çokgenle kırpılır, şeritler daha belirgin biçimde (yüzde 14'e varan) eğri kesilir. Kırpılmayan öğelerde yarıçap en çok 4px, durum işaretinde 2px'tir.

Seçenek kutusu ve öğrenci karosu gibi kenarlı küçük kesik parçalar öğenin kendisini kırpmaz. Kesim iki katmanlı bir kâğıttır. Alttaki katman kenar rengini (cut-line, varsayılan çizgi rengi) taşır, üstteki katman 3px içeride durur ve dolguyu (cut-fill, varsayılan beyaz kâğıt) taşır. İkisi aynı çokgenle kırpıldığı için kesik kenar her yerde eşit 3px görünür. Öğe kırpılmadığı için odak halkası da kesilmez. Durumlar yalnızca bu iki rengi değiştirir.

Şeritler kelimeye göre sabit bir açıyla yapışır. Açı kelimenin kendisinden türetilir ve -1.5° ile 1.5° arasında 0.75°'lik adımlarla seçilir, böylece aynı kelime her ekranda aynı eğimle görünür.

### Named Rules
**The 4 Piksel Rule.** Hiçbir köşe 4px'ten yuvarlak olamaz. Hap biçimli buton, yuvarlak kart ve daire avatar bu dünyada yoktur. Öğrenci baş harfi bile kesik bir kâğıt karedir.

**The 1.5 Derece Rule.** Eğim en çok 1.5°'dir ve kelimeden türetilir. Rastgele ya da daha büyük eğim kâğıdı dağınık gösterir.

**The Görünür Odak Rule.** Odak halkası hiçbir zaman kırpılmaz. Kesik biçim öğenin kendisine değil, arkasındaki katmanlara uygulanır, böylece 3px odak halkası kesik parçanın çevresinde tam görünür.

**The Şekille Kodlama Rule.** Kelime durumu asla yalnızca renkle anlatılmaz. Bilinmiyor kesik çizgili boş çerçeve, öğreniliyor yarım dolu, öğrenildi tam dolu biçimdir. Durum işareti, şerit ve lejant aynı üç şekli kullanır.

## Components

### Buttons
Dokunsal ve kararlı. Basıldığında kâğıt gibi bir piksel çöker.
- **Shape:** Hafif yuvarlatılmış köşe (4px), 2px kenar, kalın yazı (700).
- **Primary:** Elişi mavisi zemin, beyaz yazı, yapışık gölge. 48px yükseklik, 24px yan dolgu.
- **Hover / Focus:** Üzerine gelince koyu maviye geçer. Odakta 3px mavi halka, 2px açıklık. Mavi kabuk üzerinde halka sarı, öğrenci kabuğunda beyazdır.
- **Active:** 1px aşağı ve 0.99 ölçek, ortak hareket eğrisiyle.
- **Secondary:** Beyaz kâğıt zemin, koyu çizgi kenar, üzerine gelince kenar mürekkebe döner.
- **Quiet:** Saydam zemin, koyu mavi yazı, üzerine gelince mavi tül.
- **Large:** Çocuk eylemleri için 64px yükseklik, 32px dolgu, 1.25rem yazı.
- **Disabled:** Yüzde 55 opaklık.

### Inputs / Fields
- **Style:** Beyaz kâğıt zemin, 2px açık çizgi kenar, 4px köşe, 12px dolgu.
- **Focus:** Kenar elişi mavisine döner. Üzerine gelince kenar koyu çizgiye geçer.
- **Label:** Alanın üstünde kalın (700) etiket.

### Navigation
- **Öğretmen kabuğu:** Yapışkan, 64px, elişi mavisi şerit. Solda logo ve kalın marka adı, ortada simge ile yazıdan oluşan gezinme bağlantıları. Aktif sayfa beyaz bir kâğıt parçası olarak ters çevrilir (beyaz zemin, koyu mavi yazı), üzerine gelme koyu mavi zemindir.
- **Öğrenci kabuğu:** Yapışkan, 64px, öğrencinin kendi kâğıt renginde. Solda 48px'lik ev butonu, sağda öğrencinin adı ve kesik kâğıttan bir baş harf karesi.

### Cards / Containers
- **Corner Style:** Kesik kenar (çokgen kırpma), yuvarlak köşe yok.
- **Background:** Beyaz kâğıt. Kâğıdın rengi değişebilir (yaprak dolgusu değişkeni).
- **Shadow Strategy:** Yaprak gölgesi filter ile. Bkz. Elevation & Depth.
- **Border:** Yok. Kenar kesik formdan okunur.
- **Internal Padding:** Genellikle 24px. Şeritler yaprağın kenarından taşabilir, öğrenci isim şeridi sütunun üst kenarından 14px dışarı çıkar.

### Answer Options
Gölgesiz, iki katmanlı kesik kâğıt kutular. Beyaz dolgu, 3px açık çizgi rengi kesik kenar, büyük ve kalın yazı (1.5rem, 800), pictogram üstte. Üzerine gelince kenar mürekkebe döner. Doğru cevapta kenar yeşil, dolgu yeşil tül olur, kutu 1° eğilir ve kesik parça kalkışı gölgesini alır. Yanlışta kenar kırmızı, dolgu kırmızı tüldür.

### Student Tile
Giriş ekranındaki öğrenci seçimi. Aynı iki katmanlı kesik parça, kenar rengi beyaz kâğıtla aynı olduğu için durgun hâlde kenarsız görünür. Üzerine gelince kenar öğrencinin kâğıt rengine döner ve karo 1° eğilip 2px kalkar. İçinde öğrencinin kâğıt renginde 64px'lik baş harf karesi ve kalın isim (1.25rem, 800) durur.

### Status Mark
14px'lik küçük kare, 2px köşe. Bilinmiyor soluk mürekkep renginde kesik çizgili boş çerçeve, öğreniliyor turuncu çerçeve içinde çapraz yarım dolgu, öğrenildi tam yeşil. Her zaman yanında yazılı etiketle (Bilinmiyor, Öğreniliyor, Öğrenildi) kullanılır.

### Pictogram Tile
Beyaz kâğıt zeminli kare karo, 4px köşe, görsel karonun yüzde 86'sı. Görsel yoksa karo saydam boş yer tutucu olur. Pictogramlar ARASAAC kaynaklıdır (CC BY-NC-SA) ve kaynak notu gösterilir.

### Loading
Üç küçük kesik kâğıt parçası (sarı, turuncu, yeşil) sırayla zıplar. Reduced-motion'da durur.

### Paper Strip (imza öğe)
Metne yapıştırılmış kesik elişi kâğıdı şeridi. Kelimenin arkasında, harflerden biraz geniş, dört kenarı tam dik olmayan bir kâğıt parçasıdır ve kelimeye özgü eğimle durur.
- **Yeni:** Sarı şerit, mürekkep yazı.
- **Öğreniliyor:** Yarısı turuncu, yarısı turuncu tül, mürekkep yazı.
- **Öğrenildi:** Tam yeşil şerit, beyaz yazı.
- **Öğrenci:** Öğrencinin kâğıt rengi, beyaz yazı. Öğretmen önizlemesinde isim şeridi olarak kullanılır.
- **Dokunma:** Dokunulabilir şerit üzerine gelince, odakta ya da açıkken düzleşir (0°), biraz yükselir, yüzde 4 büyür ve gölge alır. Basıldığında 0.98'e çöker ve gölgesi kaybolur. Dokunmak kelime kartını açar (pictogram ve TİD videosu alanı), kart alttan hafif eğimle yükselir.
- **Yerine oturma:** Sonuç ekranında öğrenilen kelimeler yukarıdan, eğik ve büyümüş hâlde gelip yerine yapışır. Bu animasyon 0.9s sürer. Tek hareket dilindeki 0.4s'den uzun tutulması bilinçlidir, çünkü kutlamanın tek anı budur.

### Motion
Tek hareket dili. Süre 0.4s (dur), eğri hafif taşmalı (ease-pop, `cubic-bezier(0.34, 1.25, 0.64, 1)`). Bu taşma bilerek seçildi, kâğıdın yapışırken hafifçe esnemesini taklit eder. Gölge ve filtre geçişleri taşmasız eğriyle (ease-out) yapılır. Reduced-motion'da süre değişkeni sıfıra iner ve sonsuz animasyonlar kapanır.

## Do's and Don'ts

### Do:
- **Do** yeni kelimeyi her zaman sarı kâğıt şeritle işaretle ve dokunulabilir yap.
- **Do** kelime durumunu üç şekille göster: kesik çizgili boş, yarım dolu, tam dolu. Rengi şeklin yanında kullan.
- **Do** öğrenciye ait her şeyi o öğrencinin kâğıt renginden ver (paper-ali, paper-ece, paper-mert).
- **Do** kâğıt kırpılacaksa gölgeyi box-shadow yerine drop-shadow filter ile ver.
- **Do** kenarlı küçük kesik parçada öğeyi kırpma, kenar ve dolguyu cut-line ve cut-fill katmanlarıyla ver ki odak halkası görünür kalsın.
- **Do** eğimi kelimeden türet ve 1.5° ile sınırla.
- **Do** öğretmen ekranındaki her sayıyı tabular ve Türkçe biçimle yaz.
- **Do** öğrencinin okuma metnini 24px altına indirme, çocuk eylemlerinde 64px dokunma alanı kullan.
- **Do** simgeleri Lucide'den tek çizgi kalınlığıyla al.
- **Do** her animasyonu süre değişkenine bağla ki reduced-motion'da kapansın.

### Don't:
- **Don't** saf beyaz sayfa zemini, yuvarlak kart, maskot ya da rozet kullan. Bu dünya kategorinin bu düzenini reddeder.
- **Don't** 4px'ten büyük köşe yarıçapı, hap buton ya da daire avatar kullan.
- **Don't** sarı, turuncu ve yeşili kelime durumu dışında bir anlam için kullan.
- **Don't** kelime durumunu yalnızca renkle anlat.
- **Don't** sert, kaydırılmış gölge kullan. Gölgeler yumuşak ve mürekkep renginden türetilir.
- **Don't** ikinci bir yazı ailesi ekle ya da etiketleri büyük harfe çevir.
- **Don't** başlıkların üstüne küçük üst etiket koy.
- **Don't** 0.4s ve ease-pop dışında yeni bir hareket dili icat et.
