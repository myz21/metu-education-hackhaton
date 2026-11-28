# frontend/src/sign (B'nin klasörü)

Tarayıcıda MediaPipe Holistic ile iskelet noktası çıkarma (görev B2). Noktalar Python modelinin eğitim formatıyla aynı: kare başına 75 nokta (33 vücut + 21 sol el + 21 sağ el), sadece `[x, y]`, bulunamayan el `[0, 0]`.

| Dosya | Ne yapar |
|---|---|
| `holistic.ts` | MediaPipe'ı CDN'den yükler (`package.json`'a dokunmadan), 75 noktayı çıkarır, iskeleti çizer |
| `useSignRecorder.ts` | Kameradan canlı nokta çıkarır, canvas'a çizer, kaydeder; kaydı 30 fps'e denkleştirir |
| `useCamera.ts`, `types.ts` | A'nın yazdığı kamera hook'u ve tipler (değiştirilmedi) |
| `test.html`, `TestPage.tsx` | B'nin test sayfası: http://localhost:5173/src/sign/test.html (sadece geliştirmede) |

## A'nın soru ekranına bağlantı (A'nın bilgisiyle B yaptı)

İşaretle cevap ekranı A'nın dosyası: `features/questions/SignAnswer.tsx`. B2 kodunun çalışması için bu dosyada küçük bir bağlantı gerekiyordu. **A'ya haber verilerek, A'nın onayıyla B ekledi** (dosyanın geri kalanı A'nın). Değişen satırlar:

| Ne | Değişiklik |
|---|---|
| Import | `import { SKELETON_CANVAS_STYLE, useSignRecorder } from "../../sign/useSignRecorder";` |
| Hook | `const canvasRef = useRef(...)` ve `useSignRecorder(videoRef, canvasRef, state === "on")` |
| Kayıt başlangıcı | Geri sayım bitince `startRecording()` |
| Gönderim | `frames: []` yerine `frames: stopRecording()` |
| Çizim | `<video>`'nun hemen altına `<canvas ref={canvasRef} style={SKELETON_CANVAS_STYLE} />` |
| Hazırım butonu | MediaPipe yüklenirken devre dışı, "Hazırlanıyor…" yazar |

- Canvas stili satır içi (`SKELETON_CANVAS_STYLE`), bu yüzden `SignAnswer.module.css`'e dokunulmadı.
- **Bundan sonra:** `SignAnswer.tsx` yine A'nın. A tasarımı ve akışı istediği gibi değiştirebilir; sadece yukarıdaki satırlar korunmalı. B, kayıt mantığında bir değişiklik gerekirse bunu `sign/` içinde yapar, `SignAnswer.tsx`'e tekrar dokunmadan önce A'ya haber verir.
- Bu ekleme `feat/ai` dalında. A'nın dalına geçene kadar A'nın `SignAnswer.tsx`'te aynı satırları değiştirmemesi, merge'de çakışma olmaması için yeterli.

## Notlar

- İlk açılışta ~30 MB (wasm + model) indirilir, sonra tarayıcı önbelleğinden gelir. İnternet gerekiyor; çevrimdışı demo için dosyalar ileride yerel sunulabilir.
- MediaPipe'a ham (aynalanmamış) kare gider; ekrandaki ayna görüntüsü sadece CSS.
- `useSignRecorder(..., trackLive)`: canlı "el görünüyor mu / fps" bilgisi (`live`) sadece `trackLive = true` verilirse güncellenir. Varsayılan false, çünkü bu bilgi ekranı saniyede birkaç kez yeniden render ettirir; SignAnswer'daki gibi render'da kurulan 3 sn kayıt zamanlayıcısı her seferinde sıfırlanır ve kayıt hiç bitmez (bu hata yaşandı ve düzeltildi).
- Tarayıcı saniyede 30'dan az ya da fazla kare işleyebilir. `stopRecording()` kaydı en yakın kareyi seçerek 30 fps'e denkleştirir; model hareketi eğitimdeki hızda görür.
- ML servisi kaydı reddederse (ör. kişi kadrajda değil) `422` ve Türkçe sebep döner. Backend'in bunu öğrenciye "tekrar dene" olarak iletmesi A'nın `HttpMlService` tarafında (şu an 500 dönüyor).
