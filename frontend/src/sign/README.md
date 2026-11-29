# frontend/src/sign (B'nin klasörü)

Tarayıcıda MediaPipe Holistic ile iskelet noktası çıkarma (görev B2). Noktalar Python modelinin eğitim formatıyla aynı: kare başına 75 nokta (33 vücut + 21 sol el + 21 sağ el), sadece `[x, y]`, bulunamayan el `[0, 0]`.

| Dosya | Ne yapar |
|---|---|
| `holistic.ts` | MediaPipe'ı CDN'den yükler (`package.json`'a dokunmadan), 75 noktayı çıkarır, iskeleti çizer |
| `useSignRecorder.ts` | Kameradan canlı nokta çıkarır, canvas'a çizer, kaydeder; kaydı 30 fps'e denkleştirir |
| `useCamera.ts`, `types.ts` | A'nın yazdığı kamera hook'u ve tipler (değiştirilmedi) |
| `SignVideo.tsx` | TİD Sözlüğü videosu, altında kaynak notuyla. Kelime kartı (`WordSheet.tsx`) ve TİD pratik ekranı (`PracticeWord.tsx`) kullanıyor. Adresler ML'den: [ml/README.md](../../../ml/README.md#tid-videoları-bakanlığın-tid-sözlüğü) |
| `test.html`, `TestPage.tsx` | B'nin test sayfası: http://localhost:5173/src/sign/test.html (sadece geliştirmede) |

## Ekranlara bağlantı: `SignRecorder.tsx`

A, kayıt arayüzünü tekrar kullanılabilir bir bileşene ayırdı: `sign/SignRecorder.tsx`. Hem soru ekranı (`features/questions/SignAnswer.tsx`) hem TİD pratik ekranı (`features/practice/PracticeWord.tsx`) bunu kullanıyor. B2 bağlantısı artık sadece bu dosyada:

| Ne | Değişiklik |
|---|---|
| Hook | `useSignRecorder(videoRef, canvasRef, state === "on")` |
| Kayıt başlangıcı | Geri sayım bitince `startRecording()` |
| Gönderim | `onRecorded([])` yerine `onRecorded(stopRecording())` |
| Çizim | `<video>`'nun hemen altına `<canvas ref={canvasRef} style={SKELETON_CANVAS_STYLE} />` |
| Hazırım butonu | MediaPipe yüklenirken devre dışı, "Hazırlanıyor…" yazar |
| `onRecorded` | Ref'te tutuluyor: üst bileşen her render'da yeni fonksiyon verse de 3 sn zamanlayıcı sıfırlanmaz |
| Kayıt süresi | `recordMs` ve `recordingLabel` (isteğe bağlı). Ek Köprüsü'nün "İşaretten Türkçeye" ekranı işaret dizisini tek kayıtta alır: işaret başına ~1,6 sn |
| Hata mesajı | `onRecorded` hata verirse sessizce "Hazırım"a dönmek yerine mesaj gösterilir: 409 "Bu soruyu zaten cevapladın", 422 "İşaretin tanınamadı…", diğerleri genel mesaj |

- Görünüm ve akış (`SignRecorder.module.css`, metinler, butonlar) A'nın. B sadece yukarıdaki satırlara dokunur; değiştirmesi gerekirse önce A'ya haber verir.
- `SignAnswer.tsx` ve `PracticeWord.tsx` yine tamamen A'nın; B2 için bu dosyalara dokunmak gerekmiyor.
- Geçmiş: B2 ilk önce A'nın onayıyla doğrudan `SignAnswer.tsx`'e bağlanmıştı. A'nın `SignRecorder` ayrımı birleştirilirken bağlantı oraya taşındı, `SignAnswer.tsx` A'nın hâline döndü.

## Notlar

- İlk açılışta ~30 MB (wasm + model) indirilir, sonra tarayıcı önbelleğinden gelir. İnternet gerekiyor; çevrimdışı demo için dosyalar ileride yerel sunulabilir.
- MediaPipe'a ham (aynalanmamış) kare gider; ekrandaki ayna görüntüsü sadece CSS.
- `useSignRecorder(..., trackLive)`: canlı "el görünüyor mu / fps" bilgisi (`live`) sadece `trackLive = true` verilirse güncellenir. Varsayılan false, çünkü bu bilgi ekranı saniyede birkaç kez yeniden render ettirir; SignAnswer'daki gibi render'da kurulan 3 sn kayıt zamanlayıcısı her seferinde sıfırlanır ve kayıt hiç bitmez (bu hata yaşandı ve düzeltildi).
- Tarayıcı saniyede 30'dan az ya da fazla kare işleyebilir. `stopRecording()` kaydı en yakın kareyi seçerek 30 fps'e denkleştirir; model hareketi eğitimdeki hızda görür.
- ML servisi kaydı reddederse (ör. kişi kadrajda değil) `422` ve Türkçe sebep döner. Backend'in bunu öğrenciye "tekrar dene" olarak iletmesi A'nın `HttpMlService` tarafında (şu an 500 dönüyor).
