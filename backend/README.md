# Köprü: backend

ASP.NET Core 8, Clean Architecture, modüler monolit.

## Çalıştırma

```bash
cd backend
dotnet run --project src/Kopru.Api      # http://localhost:5000, Swagger: /swagger
```

Geliştirmede veritabanı bellek içindedir ve her açılışta demo sınıfı (Ali, Ece, Mert) yüklenir.
Frontend'i bu backend'e bağlamak için `frontend/.env.development` içinde `VITE_MOCK=false` yapın.

PostgreSQL ile:

```bash
docker compose up db
ConnectionStrings__Kopru="Host=localhost;Database=kopru;Username=kopru;Password=kopru" \
ASPNETCORE_ENVIRONMENT=Production dotnet run --project src/Kopru.Api
```

## Ayarlar

| Ayar | Varsayılan | Anlamı |
|---|---|---|
| `Database:UseInMemory` | Development'ta `true` | Bellek içi veritabanı |
| `ConnectionStrings:Kopru` | boş | PostgreSQL bağlantısı |
| `Ml:UseMock` | `true` | Sahte ML servisi. `false` iken Python servisine gider |
| `Ml:BaseUrl` | `http://localhost:8000/ml/` | Python servisinin adresi |

## Katmanlar

```
src/
├── Kopru.Domain/          Varlıklar, kelime durum makinesi, domain olayları (bağımlılık yok)
├── Kopru.Application/     Kullanım senaryoları, arayüzler (IMlService, IAppDbContext), olay dinleyicileri
├── Kopru.Infrastructure/  EF Core, demo verisi, ML servisi (HTTP ve sahte), SignalR
└── Kopru.Api/             Minimal API endpoint'leri, hata eşleme, Swagger
```

## Endpoint'ler

| Metot | Yol | Ne yapar |
|---|---|---|
| GET | `/api/students` | Öğrenci listesi |
| GET | `/api/students/{id}` | Kelime haritası, geçmiş, hedef kelimeler |
| GET | `/api/students/{id}/progress` | Bu hafta öğrenilen kelimeler |
| GET | `/api/students/{id}/assignments` | Bekleyen ödevler |
| GET | `/api/classes/current/overview` | Öğretmen paneli satırları |
| POST | `/api/texts` | Metni seçilen öğrencilere uyarla |
| GET | `/api/texts/{id}` | Uyarlama önizlemesi |
| POST | `/api/texts/{id}/publish` | Ödev olarak gönder |
| GET | `/api/assignments/{id}` | Ödev metni ve soruları |
| POST | `/api/assignments/{id}/word-taps` | Öğrenci kelimeye dokundu |
| POST | `/api/assignments/{id}/answers` | Dokunarak cevap |
| POST | `/api/assignments/{id}/answers/sign` | İşaretle cevap (noktalar ML servisine gider) |
| GET | `/health` | Sağlık kontrolü |
| WS | `/hubs/class` | SignalR: `activityChanged(studentId)` |

Hatalar RFC 7807 problem details olarak döner: 404 bulunamadı, 409 soru zaten cevaplandı, 422 işaret tanınamadı.
