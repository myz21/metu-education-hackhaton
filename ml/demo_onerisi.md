> **Eski.** "Ayşe hastanede" demo metni yerini modelin tanıdığı kelimelerle yazılmış üç metne bıraktı: `ml/demo_metinleri.py` → `data/seed/demo_texts.json` ([ml/README.md](README.md#demo-metinleri-llmsiz-elle-yazılmış-uyarlamalar)). Aşağısı geçmiş kayıt olarak duruyor.

# Demo metni "Ayşe hastanede" ve TİD videoları

Eski demo metni "Ayşe kütüphanede" yeni kelime olarak kütüphane, raf, ödünç ve görevli öğretiyordu. Bakanlığın TİD Sözlüğü'nde bunların hiçbirinin videosu yok. Yeni metinde **öğretilen her yeni kelimenin videosu var**. Soruların cevapları AUTSL'de olduğu için öğrenci işaretle cevap verebiliyor.

> **Uygulandı (B, kullanıcının isteğiyle A'nın dosyalarında).** Değişen dosyalar en altta. A merge ederken bu listeye bakabilir.

## Orijinal metin

> Ayşe bir gece çok hasta oldu. Ateşi yükseldi ve başı ağrıdı. Sabah babasıyla birlikte hastaneye gitti. Önce bir hemşire Ayşe'nin ateşine baktı. Sonra doktor onu dikkatle muayene etti ve ona bir ilaç verdi. Ayşe eve dönünce ilacını içti ve erken uyudu.

- **Yeni kelime oranı:** %22. Sınır %10 olduğu için metnin uyarlanması gerekiyor.
- **Öğretilecek kelimeler:** hemşire, muayene, ateş. Üçü de bütün öğrenciler için yeni.
- **Videosu olan kökler:** hasta, ateş, yüksel, ağrı, baş, gece, sabah, baba, hastane, git, hemşire, bak, doktor, dikkat, muayene, ilaç, ver, ev, dön, erken, uyu.
- **Videosuz kalanlar:** sadece işlev kelimeleri (bir, ve, o, çok...).
- **Canlı deneme** (Ali, %10 sınır, `target_words: ["hemşire"]`): *"Ayşe bir gece hasta oldu. Sabah babasıyla hastaneye gitti. Bir hemşire Ayşe'ye baktı. Doktor muayene etti. Ayşe eve geldi ve iyi uyudu."* Oran %9, 14 kelimenin hepsinde video var.

## Seed uyarlamaları (`AdaptedFor`, `*` = yeni kelime)

| Öğrenci | Metin | Yeni kelime oranı |
|---|---|---|
| Ali | Ayşe bir gece hasta oldu. Sabah babasıyla hastaneye gitti. Bir \*hemşire Ayşe'ye baktı. Doktor onu \*muayene etti ve ona bir ilaç verdi. | %9 |
| Mert | Ayşe bir gece çok hasta oldu. \*Ateşi vardı. Sabah babasıyla hastaneye gitti. Bir \*hemşire Ayşe'ye baktı. Sonra doktor onu \*muayene etti ve ona bir ilaç verdi. Ayşe eve gelip uyudu. | %10 |
| Ece | Ayşe bir gece çok hasta oldu. \*Ateşi yükseldi ve başı ağrıdı. Sabah babasıyla birlikte hastaneye gitti. Önce bir \*hemşire Ayşe'nin ateşine baktı. Sonra doktor onu dikkatle \*muayene etti ve ona bir ilaç verdi. Ayşe eve dönünce ilacını içti. | %11 |

## Sorular

| id | Soru | Cevap (AUTSL) | Şıklar |
|---|---|---|---|
| q1 | Ayşe kiminle hastaneye gitti? | `baba` | baba, anne, arkadaş, öğretmen |
| q2 | Doktor Ayşe'ye ne verdi? | `ilac` (hedef kök: ilaç) | ilaç, kitap, para, hediye |

## Videoların göründüğü yerler

| Ekran | Videonun kaynağı |
|---|---|
| Okuma ekranı, kelime kartı | Canlı uyarlamada ML'den gelen `sign_video_url`. Seed metninde `DemoContent.Video(root)` |
| Öğrencinin **Sözlük** ekranı ("İzle") | `WordMastery.SignVideoUrl`. Metin yayınlanınca ML'den gelen adresle doldurulur; seed'de `Video(root)` |
| **TİD pratik** ekranı | Aynı `WordMastery.SignVideoUrl`. Eskiden burada "Öğretmen videosu henüz eklenmedi" yazıyordu |

Her videonun altında kaynak notu var: *"Kaynak: T.C. Aile ve Sosyal Hizmetler Bakanlığı, Güncel TİD Sözlüğü"*. Bu not `frontend/src/sign/SignVideo.tsx` bileşeninden geliyor ve sözlüğün sitesine bağlantı veriyor.

## Değişen dosyalar

**A'nın dosyaları:**

| Dosya | Değişiklik |
|---|---|
| `backend/src/Kopru.Domain/Students/WordMastery.cs` | `SignVideoUrl` alanı (constructor'da isteğe bağlı) ve `FillMedia()`: eksik pictogramı ya da videoyu tamamlar, var olanı değiştirmez |
| `backend/src/Kopru.Domain/Students/Student.cs` | `WordFor(root, pictogramUrl, signVideoUrl)`. Kelime zaten varsa eksik görselini tamamlar |
| `backend/src/Kopru.Application/EventHandlers/WordMasteryHandlers.cs` | Yayınlanınca yeni kelimeler videosuyla eklenir. Zaten bilinen kelimelerin eksik videosu da tamamlanır |
| `backend/src/Kopru.Application/Contracts/Dtos.cs` | `WordMasteryDto`'ya `SignVideoUrl` eklendi. Frontend tipinde bu alan zaten vardı |
| `backend/src/Kopru.Infrastructure/Demo/DemoContent.cs` | "Ayşe hastanede": metin, sözcük tablosu, sorular, uyarlamalar; `SignVideos` ile `Video(root)`, `ArasaacPictos` ile `Picto(root)` |
| `backend/src/Kopru.Infrastructure/Persistence/DemoSeed.cs` | Öğrenci kelimeleri hastane temasına göre güncellendi, videoları eklendi. Dokunma ve cevap örnekleri hemşire/baba oldu |
| `frontend/src/api/mock.ts` | Mock modu için backend seed'iyle aynı içerik ve videolar |
| `frontend/src/features/reading/WordSheet.tsx` | `<video>` yerine `<SignVideo>` (kaynak notuyla) |
| `frontend/src/features/practice/PracticeWord.tsx` | Kelimenin videosu varsa `<SignVideo>`, yoksa "Bu kelimenin videosu yok" |
| `frontend/src/features/adaptation/UploadText.tsx` | Başlık örneği "Ör. Ayşe hastanede" |
| `frontend/src/design/components/Pictogram.tsx`, `Pictogram.module.css` | Resim yoksa ya da yüklenemezse kırık resim simgesi yerine kelimenin baş harfi |
| `StudentDetail`, `Dictionary`, `PracticeList`, `QuestionScreen`, `Reading`, `ResultScreen`, `StudentHome` | `<Pictogram>`'a `label` (kelime) verildi, baş harf buradan geliyor |

**B'nin dosyaları:** `frontend/src/sign/SignVideo.tsx` (yeni), `ml/arasaac.py` ve `ml/data/arasaac.json` (yeni), `ml/tid_sozluk.py`, `ml/data/tid_sozluk.json`, `ml/kok.py`, `ml/tests/test_tid_sozluk.py`, `ml/tests/test_arasaac.py`.

- `ml/tests/test_tid_sozluk.py`, `DemoContent.cs` ve `mock.ts` içindeki elle yazılmış video adreslerinin `ml/data/tid_sozluk.json` ile aynı olduğunu kontrol eder. Yeni bir seed kelimesinin adresi: `python -c "from ml.tid_sozluk import video_url; print(video_url('anne'))"`.

## Notlar

- **Veritabanı:** Postgres'te veritabanı `EnsureCreated` ile kuruluyor ve sütun ekleyen bir migration yok. `WordMastery.SignVideoUrl` sütununun oluşması için mevcut Postgres veritabanını silip yeniden oluşturmak gerekir: `docker compose down -v`. In-memory modda bir şey yapmaya gerek yok.
- **Pictogram:** canlı uyarlamada (`/ml/adapt`, `/ml/roots`) bütün somut kelimeler ARASAAC görseli alıyor ([ml/README.md](README.md#pictogramlar-arasaac)). Seed (`DemoContent.Picto(root)`) ve mock (`picto(root)`) aynı kuralı kullanıyor: önce `frontend/public/pictograms/` içindeki dosya, yoksa elle yazılmış ARASAAC numarası. `ml/tests/test_arasaac.py` bu numaraların `ml/data/arasaac.json` ile aynı olduğunu kontrol eder. Yeni bir seed kelimesinin görseli: `python -c "from ml.kok import _picto; print(_picto('anne'))"`.
- **Lisans:** sitede bir lisans bilgisi yok. Videolar indirilmiyor, bakanlığın sunucusundan oynatılıyor ve kaynak gösteriliyor.
