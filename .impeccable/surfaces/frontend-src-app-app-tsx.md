---
version: 1
slug: "frontend-src-app-app-tsx"
primary_target: "frontend/src/app/App.tsx"
related_targets: ["frontend/src/features"]
---

# Köprü web app (öğretmen + öğrenci ekranları)

Scope: tüm uygulama kabuğu. Öğrenci tarafı telefon önce (390px), öğretmen tarafı masaüstü (1440px). Visitor mode: operate.

Audience and job: öğrenci (6–14, işitme engelli, evde, telefon) ödevini okur, yeni kelimeye dokunur, soruyu işaretle ya da dokunarak cevaplar. Öğretmen metni yükler, üç öğrencinin uyarlamasını yan yana kontrol eder, gönderir, kimin nerede zorlandığını görür.

Constraints: ses yok. Her işaret cevabının dokunmatik alternatifi var. Seçenekler tek kelime, AUTSL listesinden. Veri şimdilik mock.

## Direction contract

THESIS: Okul masasındaki elişi kâğıdı. Yeni kelime metne yapıştırılmış kesik bir kâğıt parçasıdır ve öğrenildikçe yerine oturur. Kategorinin beyaz zemin, yuvarlak kart, maskot ve rozet düzenini reddeder.

OWN-WORLD: Açık soğuk karton zemin (#F1F4F7), koyu lacivert mürekkep (#1B2333). Elişi paketi rolleri: mavi (#2457E6) kabuk ve birincil eylem, sarı (#FFC629) yeni kelime şeridi, turuncu (#FF7A2F) öğreniliyor, yeşil (#1F9D57) öğrenildi. Öğrencilere kâğıt rengi: Ali mercan, Ece mor, Mert turkuaz. Kâğıt parçaları köşeli kesim, hafif eğik (en çok 1.5°), yumuşak gölgeli. Köşe yarıçapı en çok 4px. Yazı: Atkinson Hyperlegible Next, tek aile, başlıkta kalın ağırlık. Simgeler Lucide, tek çizgi kalınlığı.

STORY: Öğretmen üç sütunu görür ve aynı metnin üç farklı hâlini, yeni kelime oranını ve hangi kelimelerin yeni olduğunu anlar, sonra gönderir. Öğrenci sarı şeritli kelimeye dokunur, kâğıt kalkar, pictogram ve TİD videosu açılır. Soruda kameraya işaret yapar ya da resme dokunur. Sonuçta öğrenilen kelimeler yerine yapışır.

FIRST VIEWPORT: Öğretmen önizleme (1440): üstte mavi kabuk şeridi, altında orijinal metin tek satır özet. Ekranın %80'i üç eşit sütun, her sütunun başında öğrencinin kâğıt renginde kesik isim şeridi ve "yeni %8" ölçüsü, metinde sarı şeritli yeni kelimeler. Birincil eylem "Ödev olarak gönder" sağ altta sabit. Öğrenci okuma (390): üstte ödev başlığı, metin 24px ve üstü, yeni kelimeler sarı şerit, alt kenarda "Sorulara geç".

FORM: Elişi kâğıdı kolajı, özgün listede 6. sıra, seed:438611cdb939e596. İmza hareket: kâğıt şeridi. Raise (labanotation): kelime durumu renk yanında şekille kodlanır, bilinmiyor kesik çizgili çerçeve, öğreniliyor yarım dolu, öğrenildi tam dolu. Raise (zoo map): tek hareket dili, 0.4s ve hafif taşma, reduced-motion'da kapalı. Raise (exposure record): öğretmen ekranında sayılar tabular. Raise (plate section): öğretmen tarafında ızgara disiplini, hizalar tek kolon sisteminden.

FINISH: unreviewed and undocumented is unfinished. This build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

Pictogram kaynağı ARASAAC (CC BY-NC-SA) ile deneniyor. TİD videosu kaynağı yok, okuma kartında dürüst bir boş durum gösterilir.
