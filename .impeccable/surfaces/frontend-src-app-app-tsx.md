---
version: 1
slug: "frontend-src-app-app-tsx"
primary_target: "frontend/src/app/App.tsx"
related_targets: ["frontend/src/features"]
---

# Köprü web app (öğretmen + öğrenci ekranları)

Scope: tüm uygulama kabuğu. Öğrenci tarafı telefon önce (390px), öğretmen tarafı masaüstü (1440px). Visitor mode: operate.

Audience and job: öğrenci (6–14, işitme engelli, TİD'i birinci dil olarak kullanan, yazılı Türkçeyi yeni öğrenen, evde telefonla) ödevini okur, yeni kelimeye dokunur, soruyu işaretle ya da dokunarak cevaplar. Öğretmen metni yükler, öğrencilerin uyarlamalarını yan yana kontrol eder, gönderir, kimin nerede zorlandığını görür.

Surfaces: giriş, öğretmen sınıf paneli, metin yükleme, uyarlama önizleme, öğrenci detayı, öğrenci ana sayfası, okuma, soru, sonuç, Sözlüğüm, TİD Pratik (liste ve kelime). Öğrenci alt menüsü (Okuma, Sözlüğüm, TİD Pratik) okuma, soru, sonuç ve pratik kelime ekranlarında gizli. Erişilebilirlik menüsü (büyük yazı, yüksek kontrast) iki üst çubukta.

Constraints: ses yok. Her işaret cevabının dokunmatik alternatifi var. Seçenekler tek kelime, AUTSL listesinden. Jargon yok (DTW, BEP, Zeyrek, bimodal ekranda yazmaz). Uydurma iddia yok (MEB uyumu, tercüman hattı, sahte yüzde).

## Direction contract

THESIS: Yazılı Türkçe ile TİD arasında sakin, kurumsal ve sıcak bir köprü. Kelime bir yapı taşı gibi kök ve eke bölünür, yeni kelime kehribar renkle öne çıkar. Kategorinin maskotlu, oyuncaklı ve kalabalık rozetli düzenini reddeder.

OWN-WORLD: Kullanıcının Stitch tasarımı "Bimodal Educational Literacy". Zemin kayrak #F8FAFC, beyaz kartlar 1px #CBD5E1 kenarlık ve 16px köşe, gece mürekkebi #0F172A. Kobalt #1E40AF ana eylem ve gezinme, TİD turkuazı #0D9488 sadece işaret dili (video, kamera, işaret butonları), kehribar #F59E0B ve #FEF3C7 kök ve yeni kelime, mercan #F97316 ve #FFEDD5 ek, yeşil #15803D doğrulandı, kırmızı #B91C1C hata. Lexend okuma ve başlık, Inter arayüz. Rozet ve filtreler hap biçiminde. Gölge çok hafif, ayrım kenarlıkla.

STORY: Öğretmen öğrencilerin metinlerini yan yana görür, her sütunda bilinen ve yeni kelime oranını ölçülmüş olarak okur, gönderir. Öğrenci okurken her kelimeyi kök ve ek olarak görür, kehribar yeni kelimeye dokunur, pictogram, kök-ek açıklaması ve TİD video alanı açılır. Soruda turkuaz çerçeveli kameraya işaret yapar ya da resme dokunur. Sonuçta yeni kelimelerin öğrenilmeye başladığını görür.

FIRST VIEWPORT: Öğretmen önizleme (1440): beyaz üst çubuk (logo, gezinme hapları), başlık ve orijinal metin özeti, ekranın çoğu öğrenci başına eşit beyaz kart sütunları. Her kartın başında öğrenci baş harfli renkli daire ve ad, altında "bilinen %92 · yeni %8" hapları ve turkuaz/kehribar ikili çubuk, metinde kehribar kök-ek çipleri. Birincil eylem "Ödev olarak gönder" kobalt, sağ altta sabit. Öğrenci okuma (390): beyaz üst çubuk, ödev başlığı, metin kelime çipleri hâlinde, yeni kelimeler kehribar, en altta kobalt "Sorulara geç".

FORM: seed: none (pinned). Kullanıcının sözleriyle: "stitch design (işaret dilini yeni öğrenen işitme engelliere uygun formata getirilmemli ama tasarım olarka baya iyi) yi kullanmaya karar verdim taasarım olarka, cherry pick yapar gibi biizm tsarımı ona benzet". Referans: _local/stitch/ altındaki ekranlar ve DESIGN.md. İmza: kök-ek kelime çipi. Uyarlama: jargon, hız düğmeleri, sahte iddialar, sahte yüzdeler ve fotoğraflı avatarlar alınmadı. Kullanıcı ara mesajla "stitch'teki bazı özellikleri de ekle, benzer karmaşıklıkta olmalı deme nedenim buydu" dedi: Sözlüğüm, TİD Pratik, alt menü, erişilebilirlik menüsü, Kök·Ek düğmesi ve zorlanılan kelimeler kartı bu yüzden eklendi. Video yokken "İzle" yazılmaz, "Kartı aç" yazılır. Kelime durumu yine şekille de kodlanır (kesik çizgi, yarım dolu, dolu).

FINISH: unreviewed and undocumented is unfinished. This build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

TİD video kaynağı yok, kelime kartında dürüst boş durum. Pictogramlar ARASAAC (CC BY-NC-SA).
