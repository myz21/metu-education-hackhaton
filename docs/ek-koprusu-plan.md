# Ek Köprüsü: entegrasyon planı

Ek Köprüsü, Türkçe ekleri kelimeler gibi takip edilen öğrenme birimleri olarak öğretir. Her ek, öğrencinin ana dili TİD'deki karşılık stratejisine bağlanır. Bu dosya, özelliğin mevcut koda nasıl oturduğunu anlatır.

## 1. Mevcut yapı (inceleme sonucu)

| Konu | Nerede | Not |
|---|---|---|
| Kelime bilgi modeli | `backend/src/Kopru.Domain/Students/WordMastery.cs`, `Student.cs` | Durum: `Unknown → Learning → Learned`. Olasılık yok; `CorrectStreak` ve `TapCount` var. Geçişler `RecordAnswer` ve `RecordTap` içinde. |
| Olaylar | `Kopru.Domain/Common/AggregateRoot.cs`, `Kopru.Application/EventHandlers/WordMasteryHandlers.cs` | Observer: `TextPublished`, `AnswerSubmitted`, `WordTapped`. `AppDbContext.SaveChangesAsync` kaydettikten sonra dağıtıyor. |
| Kalıcılık | `Kopru.Infrastructure/Persistence/AppDbContext.cs` | Listeler ve kayıtlar tek JSON sütununda (`AsJson`). In-memory ya da Postgres (`EnsureCreated`, migration yok). |
| Uyarlama döngüsü | `ml/uyarlama.py` (`uyarla`), istem `ml/prompts/uyarlama_sistem.txt`, LLM `ml/llm.py` (disk önbelleği) | LLM yazar → Zeyrek ile kök analizi → oran ve anahtar kelime kontrolü → en fazla 3 deneme, geri bildirimle. Backend'den `TextService.AdaptAsync` → `HttpMlService.AdaptAsync`. |
| Kök analizi | `ml/kok.py` (`analiz_et`, `_coz`) | Zeyrek çıktısı: `[kütüphane:Noun] kütüphane:Noun+A3sg+ye:Dat`. Her morfemin yüzeyi ve etiketi okunabiliyor. |
| Okuma ekranı / kelime kartı | `frontend/src/features/reading/Reading.tsx`, `WordSheet.tsx`, `design/morph.ts` | Kart şu an tek bir `suffix` dizgesi gösteriyor. |
| Soru ekranı | `frontend/src/features/questions/QuestionScreen.tsx`, `SignAnswer.tsx` | |
| İşaret yakalama ve tanıma | `frontend/src/sign/SignRecorder.tsx`, `useSignRecorder.ts` → backend `PracticeService` / `AssignmentService` → `POST /ml/recognize` | 3 sn kayıt, tek işaret, aday listesiyle. |
| Öğretmen paneli | `features/dashboard/TeacherDashboard.tsx`, `StudentDetail.tsx` | Kelime haritası ve "Hedef kelimeler" (BEP önerisi) `StudentDetail`'de. |

**Zeyrek'in gerçek etiketleri** (kontrol edildi):

| Ek | Örnek | Zeyrek etiketi |
|---|---|---|
| PL | kitap+lar | `A3pl` |
| DAT | kütüphane+ye | `Dat` |
| LOC | okul+da, kitap+ta | `Loc` |
| ABL | ev+den | `Abl` |
| ACC | kitab+ı | `Acc` (aynı yüzey `P3sg` de olabilir) |
| PAST | git+ti | `Past` |
| PROG | ok+uyor | `Prog1` |
| FUT | gid+ecek | `Fut` |
| NEG | git+me+di, gel+m+iyor | `Neg` |
| P1SG | kitab+ım | `P1sg` |
| Q | mi | ayrı kelime, `Ques` |

**AUTSL kısıtı:** tanıma modeli 226 işaret biliyor. Talimattaki DÜN – AYŞE – KÜTÜPHANE – GİTMEK cümlesinde KÜTÜPHANE ve GİTMEK yok. Demo cümlesi bu yüzden **DÜN – DOKTOR – HASTA – BAKMAK → "Dün doktor hastaya baktı."** oldu (dördü de AUTSL'de, hastane metniyle uyumlu). Bilerek yapılacak hata: "hastada" (WRONG_FUNCTION).

## 2. Mimari kararlar

1. **Ek envanteri tek dosyada:** `data/seed/suffixes.json`. Backend derlemeye kopyalar, ML doğrudan okur. TİD açıklamaları kodda değil bu dosyada. Öğretmenin düzenlemeleri veritabanında tutulur (`Suffix` varlığı seed'den yüklenir).
2. **Alıştırma bankası ML tarafından üretilir, backend ML'e bağımlı olmadan çalışır:** `python -m ml.ek_bankasi` cümle listesinden `data/seed/suffix_exercises.json` üretir. Her doğru biçim varyant üreticiden gelir ve Zeyrek ile doğrulanır. Çeldiriciler de kural tabanlı katmandan gelir. Her seçenek kendi hata türünü taşır (işlev çeldiricisi = WRONG_FUNCTION, biçim çeldiricisi = WRONG_FORM). Böylece seçmeli ve sürüklemeli alıştırmalarda sınıflandırma kesin olur, internet ve ML servisi gerekmez (demo güvencesi). Serbest yazıda `POST /ml/ekler/siniflandir` kullanılır.
3. **Mevcut kalıplar yeniden kullanılır:** `StudentSuffixState`, `WordMastery` gibi `Student` kümesinin parçası. Ek denemeleri `Student.History` gibi JSON listesinde (`SuffixAttempts`). Durum geçişleri varlığın içinde.
4. **"Açılmış ama tanışılmamış" ek:** durum `Locked` kalır, `UnlockedAt` dolar. Öğrenci köprü kartını görünce `Introduced` olur. Durum kümesi talimattaki dört değerle sınırlı kalır.
5. **İşaret dizisi:** tek kayıt (işaret başına ~1,6 sn), ML'de hareket enerjisiyle bölütleme, her parça kendi pozisyonunun adaylarıyla mevcut modelle tanınır. Tanıma sadece kartları getirir; ek ölçümüne karışmaz. Kamera yoksa kartlar dokunarak açılır.

## 3. İşlerin dağılımı

| İş | Taraf | Dosyalar |
|---|---|---|
| Ek envanteri | ortak veri | `data/seed/suffixes.json` |
| Ek analizi, varyant üretici, çeldirici, hata sınıflandırıcı | **B (ml/)** | `ml/ekler.py`, `ml/tests/test_ekler.py` |
| Alıştırma bankası üretimi | **B (ml/)** | `ml/ek_bankasi.py` → `data/seed/suffix_exercises.json` |
| ML uç noktaları `/ml/ekler/*`, kelime cevabında `suffixes` | **B (ml/)** | `ml/servis.py`, `ml/kok.py` |
| Uyarlamada ek farkındalığı | **B (ml/)** | `ml/uyarlama.py`, `ml/prompts/uyarlama_sistem.txt` |
| İşaret dizisi bölütleme ve tanıma | **B (ml/)** | `ml/dizi.py`, `POST /ml/recognize_sequence` |
| Kayıt süresi ayarlanabilir kayıt bileşeni | **B (frontend/src/sign/)** | `SignRecorder.tsx` (`recordMs`) |
| Veri modeli, güncelleme kuralları, durum geçişleri | A (backend) | `Kopru.Domain/Suffixes/*`, `Student.cs` |
| Alıştırma ve rapor servisleri, uç noktalar | A (backend) | `Kopru.Application/Suffixes/*`, `Kopru.Api/Endpoints/SuffixEndpoints.cs` |
| Kelime kartında kök/ek ayrımı, köprü kartı | A (frontend) | `features/suffixes/*`, `WordSheet.tsx` |
| Anlamını seç, Uyumla, İşaretten Türkçeye, Eklerim | A (frontend) | `features/suffixes/*` |
| Öğretmen ek haritası, sınıf görünümü | A (frontend) | `StudentDetail.tsx`, `TeacherDashboard.tsx` |

A'nın tarafındaki işler kullanıcının isteğiyle bu dalda yapıldı; A merge ederken bu tabloya bakabilir.

## 4. Veri akışı

```
data/seed/suffixes.json ──► Backend Suffix tablosu (seed) ──► GET /api/suffixes
                        └─► ML ekler.py (morphTags, varyantlar)

ml.ek_bankasi ──► data/seed/suffix_exercises.json ──► Backend alıştırma üretimi
                     (Zeyrek doğrulamalı biçimler + çeldiriciler, her seçenekte hata türü)

Öğrenci cevabı ──► SuffixExerciseService ──► Student.RecordSuffixAttempt ──► StudentSuffixState
                                                (pFunction/pForm, durum, hata sayaçları)

İşaret kaydı ──► POST /api/suffix-exercises/{id}/signs ──► POST /ml/recognize_sequence ──► kartlar
```

## 5. Kapsam ve öncelik

- ⭐ Demo yolu: kelime kartında kök/ek ve köprü kartı, Anlamını seç, İşaretten Türkçeye (dokunarak + işaret dizisi), öğretmen ek haritası.
- Sonra: uyarlamada ek farkındalığı, Uyumla, Eklerim ekranı.
- Zaman kalırsa: Ek avı, Yaz, yerleştirme testi.
- Kapsam dışı: sürekli işaret dili çevirisi, envanterdeki 11 ek dışındaki ekler.

## 6. Plandan sapmalar ve eksikler

- **Demo cümlesi:** talimattaki DÜN – AYŞE – KÜTÜPHANE – GİTMEK yerine DÜN – DOKTOR – HASTA – BAKMAK (bkz. bölüm 1, AUTSL kısıtı). Ece'nin okuma ekranındaki örnek kelime de "kütüphaneye" yerine demo metnindeki "hastaneye".
- **Ek uç nokta:** `POST /api/students/{id}/suffixes/{code}/introduce`. Köprü kartı görülünce ek Introduced olur; talimattaki API tablosunda yoktu.
- **Alıştırma içeriği LLM'den değil bankadan:** yeni LLM çağrısı eklenmedi. Banka ML'in morfoloji katmanıyla üretilip Zeyrek ile doğrulandı. Alıştırmalar internetsiz ve ML servisi kapalıyken de çalışıyor.
- **Docker:** `docker-compose.yml`'deki api derleme bağlamı repo köküne alındı (`backend/Dockerfile` hem `backend/` hem `data/` klasörünü kopyalıyor). Kökte büyük klasörleri dışarıda bırakan bir `.dockerignore` var. Docker derlemesi bu makinede denenmedi.
- **Sahte veri modu (`VITE_MOCK=true`):** Ek Köprüsü ekranları backend istiyor; sahte veride ek envanteri boş.
- **Yapılmadı (zaman kalırsa listesinden):** Ek avı, Yaz (serbest üretim), yerleştirme testi. Üretim alıştırmasında kart sırasını öğretmenin düzenlemesi de yok; sıra bankadaki Türkçe sözdizimiyle geliyor. Köprü kartlarında video yok (`videoRef: null`), gloss kartları gösteriliyor.
- **Sınıflandırıcı ve serbest yazı:** `POST /ml/ekler/siniflandir` kelime ve cümle düzeyinde hazır ve test edildi; backend'de şu an onu kullanan bir alıştırma (Yaz) yok.

## 7. Demo akışı

1. Ece'nin okuma ekranında "hastaneye" kelimesine dokun. Kart kökü (hastane) ve "-ye" ekini mavi, DAT etiketiyle gösterir. Eke dokununca yönelme hâlinin köprü kartı açılır: TİD'de GİTMEK hareketi, Türkçede "hastaneye"nin "ye" kısmı, aralarında animasyonlu ok.
2. Eklerim → İşaretten Türkçeye. DÜN – DOKTOR – HASTA – BAKMAK işaretlerini yap (kamera yoksa kartlara dokun). Dört kart belirir; DÜN kartından BAKMAK kartına bir ok uzanır. Ekleri sürükle; bilerek "-da"yı HASTA'ya koy. Sistem WRONG_FUNCTION der: "-da 'bir yerde' demek. Doktor kime baktı?". "-ya" ile düzeltince cümle yeşil olur, TİD ve Türkçe satırları alt alta görünür.
3. Öğretmen paneli → Ece. Ek haritasında geçmiş zaman "Öğrendi" olur, şimdiki zaman, olumsuzluk ve soru ekleri açılır. Özet cümlesi "ünlü uyumunda zorlanıyor"dan "yönelme ekinde ilerliyor"a değişir.

Uçtan uca API ile denendi (seed: in-memory). Durumu sıfırlamak için backend'i yeniden başlat.

## 8. Değişen ve eklenen dosyalar

**B (ml/, frontend/src/sign/):** `ml/ekler.py`, `ml/ek_bankasi.py`, `ml/dizi.py`, `ml/kok.py` (kelimede `suffixes`), `ml/uyarlama.py` ve `ml/servis.py` (ek farkındalığı, `/ml/ekler/*`, `/ml/recognize_sequence`), `ml/tests/test_ekler.py`, `ml/tests/test_ek_koprusu_servis.py`, `ml/tests/test_uyarlama.py`, `frontend/src/sign/SignRecorder.tsx` (`recordMs`, `recordingLabel`).

**Ortak veri:** `data/seed/suffixes.json`, `data/seed/suffix_exercises.json` (üretilen).

**A (kullanıcının isteğiyle):**

| Katman | Dosyalar |
|---|---|
| Domain | `Suffixes/Suffix.cs`, `Suffixes/SuffixExercise.cs`, `Students/StudentSuffixState.cs` (yeni); `Students/Student.cs`, `Texts/TextParts.cs` (`WordSuffix`) |
| Application | `Suffixes/SuffixService.cs`, `Suffixes/SuffixExerciseService.cs`, `Contracts/SuffixDtos.cs`, `Abstractions/ISuffixBank.cs` (yeni); `IAppDbContext.cs`, `IMlService.cs`, `Texts/TextService.cs`, `DependencyInjection.cs` |
| Infrastructure | `Suffixes/SeedFiles.cs` (yeni); `AppDbContext.cs`, `DemoSeed.cs` (ek profilleri), `DemoContent.cs` (seed kelimelerinde ek kodu), `HttpMlService.cs`, `MockMlService.cs`, `DependencyInjection.cs`, `Kopru.Infrastructure.csproj` (seed kopyası) |
| Api | `Endpoints/SuffixEndpoints.cs` (yeni), `Program.cs` |
| Testler | `backend/tests/Kopru.Tests` (yeni xUnit projesi, çözüme eklendi): `SuffixKnowledgeTests.cs` |
| Frontend | `features/suffixes/*` (yeni: köprü kartı, Eklerim, Anlamını seç/Uyumla, İşaretten Türkçeye, öğretmen ek haritası, sınıf kartı), `api/suffixTypes.ts` (yeni), `design/suffix.ts` (yeni); `api/types.ts`, `api/index.ts`, `api/http.ts` (PUT), `api/mock.ts`, `api/queries.ts`, `features/reading/WordSheet.tsx` (+css), `features/reading/Reading.tsx`, `design/components/WordChip.tsx`, `features/dashboard/StudentDetail.tsx`, `features/dashboard/TeacherDashboard.tsx`, `app/App.tsx`, `app/StudentLayout.tsx` (+css, "Eklerim" sekmesi) |
| Kök | `docker-compose.yml`, `backend/Dockerfile`, `.dockerignore` (yeni) |

**Postgres:** yeni tablolar ve sütunlar var, migration yok. Mevcut Postgres veritabanı için `docker compose down -v` gerekir. In-memory modda bir şey gerekmez.
