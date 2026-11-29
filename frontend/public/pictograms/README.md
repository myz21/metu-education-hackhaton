# Pictogramlar

Köprü'nün kendi sembolleri: logo renklerinde (mürekkep `#16121c`, turkuaz `#3fb9b1`,
mercan `#ff5f6d`, sarı `#f5d33a`), kalın mürekkep çerçeveli çizimler.

- `<ad>.svg` kaynak, `<ad>.png` 300×300 şeffaf PNG. Backend, ml ve mock `/pictograms/<ad>.png` kullanır.
- Dosya adı kökün ASCII hâlidir: kütüphane → `kutuphane`, öğretmen → `ogretmen` (bkz. `ml/kok.py` `ascii_kok`).
- `extra/` henüz kullanılmayan hazır semboller (anne, baba, hastane, su, araba, kedi, uyu, koş …).
  Kullanmak için dosyayı bu klasöre taşı; ml otomatik bulur, seed'de adı yaz.

Yeniden üretmek / yeni sembol eklemek: `frontend/scripts/pictograms.py` içine çizimi ekle, sonra

```bash
python3 frontend/scripts/pictograms.py frontend/public/pictograms
for f in frontend/public/pictograms/*.svg frontend/public/pictograms/extra/*.svg; do
  rsvg-convert -w 300 -h 300 "$f" -o "${f%.svg}.png"
done
```

Önceki sürümde kullanılan ARASAAC pictogramlarının (CC BY-NC-SA 4.0, Sergio Palao) yerini bu çizimler aldı.

## Henüz sembolü olmayanlar

- `bak.png`, `getir.png`, `gotur.png`: ARASAAC (CC BY-NC-SA 4.0, Sergio Palao), id 8718, 7279, 6139.
- `ates.svg`, `ilac.svg`, `para.svg`, `hediye.svg`: Google Noto Emoji (Apache 2.0).
- Burada dosyası olmayan kelimelerin resmi ARASAAC sitesinden gelir (`ml/data/arasaac.json`).

Bunlara sembol çizilince aynı adla PNG koymak yeter.
