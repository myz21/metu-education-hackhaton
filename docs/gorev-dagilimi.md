# Köprü: Görev Dağılımı

Projenin akışı ve ekranlar için: [proje-akisi.md](proje-akisi.md)

## Roller

| | **A: Ürün** | **B: Yapay zekâ** |
|---|---|---|
| Teknoloji | .NET + React | Python |
| Sorumlu olduğu klasörler | `backend/`, `frontend/` | `ml/`, tarayıcıdaki MediaPipe JS kodu |
| Ortak alan | `contracts/`, `docker-compose.yml`, demo provası | aynı |

> MediaPipe JS kodu frontend'de çalışsa da B'nin sorumluluğunda. Tarayıcıdaki nokta çıkarma, modelin eğitimdeki formatıyla birebir aynı olmak zorunda ve bunu en iyi model tarafını bilen kişi doğrular.

**İşaretler:** ⭐ demo için şart. İşaretsiz görevler ancak zaman kalırsa yapılır. Süreler 20 saatlik bir hackathon için tahmindir.

---

## Ortak: ilk 1 saat

| # | Görev | Süre |
|---|---|---|
| 0.1 | ⭐ `contracts/` dosyasındaki istek/cevap formatlarını birlikte yazın | 30 dk |
| 0.2 | ⭐ Demo için 30–40 kelime seçin: AUTSL listesinde olanlar + metindeki kelimeler | 20 dk |
| 0.3 | ⭐ 3 öğrenci profili (Ali, Ece, Mert) ve demo metnini sabitleyin | 10 dk |

### Sözleşme taslağı (`contracts/`)

```jsonc
// POST /ml/tani  (istek)
{ "kareler": [[[0.51, 0.32] /* ...75 nokta */] /* ...kareler */], "adaylar": ["okul", "kitap", "kalem", "ev"] }
// cevap
{ "tahmin": "okul", "guven": 0.97, "skorlar": { "okul": 0.97, "kitap": 0.02 } }

// POST /ml/uyarla  (istek)
{ "metin": "...", "bilinen_kokler": ["ev", "anne"], "yeni_oran_ust_sinir": 0.10 }
// cevap
{
  "metin": "...",
  "kelimeler": [{ "yuzey": "kütüphaneye", "kok": "kütüphane", "yeni": true }],
  "sorular": [],
  "yeni_oran": 0.08
}
```

A, ML servisi hazır olana kadar bu örnek cevapları döndüren sahte (mock) bir istemciyle çalışır. B aynı örnek isteklerle servisini test eder.

---

## A: Ürün (.NET + React)

| # | Görev | Süre | Bağımlılık |
|---|---|---|---|
| A1 | ⭐ .NET çözüm iskeleti (Clean Architecture), PostgreSQL, EF Core modelleri | 1,5 sa | 0.1 |
| A2 | ⭐ Seed verisi: 3 öğrenci, kelime durumları, kelime → pictogram + TİD video eşleşmesi | 1 sa | 0.2, 0.3 |
| A3 | ⭐ ML servisi istemcisi (Adapter) + mock sürümü | 1 sa | 0.1 |
| A4 | ⭐ API: metin yükle, öğrencilere uyarla, ödev getir, cevap kaydet | 2 sa | A1, A3 |
| A5 | ⭐ React iskeleti: router, tasarım sistemi, API istemcisi | 1 sa | yok |
| A6 | ⭐ **Uyarlama önizleme ekranı:** 3 sütun yan yana (demonun ana anı) | 2 sa | A4, A5 |
| A7 | ⭐ **Okuma ekranı:** pictogramlar, yeni kelime çerçevesi, dokununca TİD videosu | 2 sa | A5 |
| A8 | ⭐ Soru ekranının arayüzü: 4 resimli seçenek, dokunarak cevaplama | 1 sa | A5 |
| A9 | ⭐ Öğretmen paneli: öğrenci kartları + kelime haritası | 1,5 sa | A4 |
| A10 | Domain olayları (Observer) + SignalR ile canlı panel | 1 sa | A4, A9 |
| A11 | Google ile giriş + roller | 1 sa | A1 |
| A12 | Çalışma kâğıdı PDF çıktısı | 1 sa | A7 |
| A13 | Veli e-postası | 45 dk | A10 |
| A14 | GitHub Actions (CI) + docker-compose | 45 dk | yok |

## B: Yapay zekâ (Python)

| # | Görev | Süre | Bağımlılık | Durum |
|---|---|---|---|---|
| B1 | ⭐ FastAPI iskeleti, mevcut `tid/` kodunu `/tani` endpoint'ine bağla | 1 sa | 0.1 | ✅ |
| B2 | ⭐ **MediaPipe JS ile nokta çıkarma (tarayıcıda)** ve Python formatıyla birebir aynı olduğunun testi | 2 sa | B1 | ✅ |
| B3 | ⭐ Hareket başlangıç/bitiş tespiti + güven eşiği | 1 sa | B2 | 🟡 Güven eşiği ve açık küme var; başlangıç/bitiş tespiti yok (sabit 3 sn kayıt) |
| B4 | ⭐ Kök analizi (Zeyrek) + `/kokler` endpoint'i | 1,5 sa | yok | ✅ |
| B5 | ⭐ **Uyarlama döngüsü:** LLM ile sadeleştirme + kök analiziyle oran doğrulama + tekrar deneme | 3 sa | B4 | 🟡 Çalışıyor; ücretsiz kota bitince zayıf modele düşüp kötü metin yazıyor |
| B6 | ⭐ Soru üretimi: cevabı demo setindeki bir işaret olan, 4 seçenekli sorular | 1,5 sa | B5 | ✅ |
| B7 | ⭐ LLM cevaplarını önbelleğe alma (internet kesilirse demo devam etsin) | 45 dk | B5 | 🟡 Önbellek var; demo metinleri önceden önbelleğe alınmadı (metinler kesinleşince) |
| B8 | Fotoğraftan metin çıkarma (OCR) | 1 sa | yok | ⬜ |
| B9 | DTW yedeği (AUTSL'de olmayan kelimeler için) | 1,5 sa | B2 | ⬜ |
| B10 | Kelime kartında kök ve ek açıklaması ("-ye = bir yere doğru") | 45 dk | B4 | ✅ |
| B11 | Ek Köprüsü: **Ek avı.** Okuma ekranında çalışılan ek gizlenir, öğrenci o eki taşıyan kelimeleri bulup dokunur; bulunanlar renklenir, kaçırılanlar sonda gösterilir (işlev, +0.05). Uyarlama cevabındaki `suffix_counts` kullanılır | 2 sa | Ek Köprüsü | ⬜ |
| B12 | Ek Köprüsü: **Yaz (serbest üretim).** Öğrenci metinle ilgili bir cümle yazar; LLM anlamı koruyup sadece ekleri ve söz dizimini düzelten hedefi üretir; `/ml/ekler/siniflandir` hata türüne göre kategorili geri bildirim verir | 2,5 sa | Ek Köprüsü, B7 | ⬜ |
| B13 | Ek Köprüsü: **Yerleştirme testi.** Yeni öğrenci için 6–8 soruluk kısa ek taraması; sonuca göre başlangıç durumları ve olasılıklar | 1,5 sa | Ek Köprüsü | ⬜ |
| B14 | Ek Köprüsü: üretim alıştırmasında **kart sırasını öğretmen düzenlesin** (Türkçe söz dizimine göre) | 1 sa | Ek Köprüsü | ⬜ |
| B15 | Ek Köprüsü: **köprü kartında video.** Kimse işaret bilmediği için öneri: köprünün TİD glosslarını (DÜN, GİTMEK...) Bakanlık TİD Sözlüğü videolarıyla eşleyip art arda oynatmak; vurgulanan işaretin videosu çerçeveli. Sözlükte olmayan gloss kartla kalır | 1,5 sa | Ek Köprüsü | ⬜ |

> **Ek Köprüsü** (plan: [ek-koprusu-plan.md](ek-koprusu-plan.md)): morfoloji katmanı, alıştırma bankası, işaret dizisi tanıma ve uyarlamada ek farkındalığı yapıldı (B). B11–B15 A'nın ekranlarına da dokunur; ML tarafı B'de, ekran değişiklikleri A'ya haber verilerek.

---

## Entegrasyon noktaları

| Saat | Ne birleşir? | Kim? |
|---|---|---|
| 0–1 | Sözleşme yazıldı, repo iskeleti ve docker-compose çalışıyor | A + B |
| ~6 | A3'teki mock kaldırılır, gerçek `/tani` ve `/uyarla` bağlanır | A + B |
| ~8 | B2'deki MediaPipe JS kodu, A8'deki soru ekranına takılır | B yazar, A takar |
| ~12 | **Uçtan uca demo akışı** çalışıyor olmalı (çirkin olsa bile) | A + B |
| 12–17 | ⭐ olmayan görevler + cila + sunum slaytları | ayrı ayrı |
| 17–20 | Kod dondurulur, sadece demo provası yapılır | A + B |

Entegrasyonu sona bırakmayın. Hackathonlarda en çok zamanı son saatte birleştirmeye çalışmak yer.

## Kritik yol ve yük dengesi

- En riskli iki görev **B2** (tarayıcıdaki noktaların modelle uyumu) ve **B5** (uyarlama döngüsü). İkisi de demonun teknik kalbi, bu yüzden B'ye daha az yardımcı görev verildi.
- A'nın işi daha fazla ama daha az riskli.
- B erken biterse A'dan **A12 (PDF)** veya **A10 (SignalR)** görevini alır.
- A geride kalırsa ilk vazgeçilecekler **A11 (Google giriş)** ve **A13 (e-posta)**. Sunumda "mimaride hazır" diye anlatılır.
- `demo-kritik` işler bitmeden `zaman-kalirsa` işlerine başlanmaz.

---

## Git kuralları

- **`main` korumalı:** doğrudan push yok, sadece PR ile merge. CI geçmeden merge edilmez.
- **Kısa ömürlü dallar:** `feat/okuma-ekrani`, `feat/ml-tani-endpoint`, `fix/...`. Bir dal en fazla birkaç saat yaşar.
- **Küçük PR'lar:** her PR tek bir iş yapar, karşı taraf 5 dakikada bakıp onaylayabilir.
- **Squash merge** ile `main` geçmişi temiz kalır.
- Dalınızı düzenli güncelleyin: `git pull --rebase origin main`
- **CODEOWNERS:** `ml/` için B, `backend/` ve `frontend/` için A otomatik reviewer olur.
- **Commit mesajları:** `feat(ml): DTW yedeği eklendi`, `fix(frontend): soru ekranı kamera izni`

## Takip

- Her görev bir GitHub issue'su olur. Görev numarası (A6, B5...) issue başlığına yazılır.
- **Etiketler:** `frontend`, `backend`, `ml`, `demo-kritik`, `zaman-kalirsa`
- **Projects panosu:** Yapılacak → Yapılıyor → İncelemede → Bitti
- PR açıklamasına `Closes #12` yazılır, issue merge'de otomatik kapanır.
