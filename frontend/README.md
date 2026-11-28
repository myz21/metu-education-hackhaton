# Köprü: frontend

React + Vite + TypeScript.

```bash
npm install
npm run dev      # http://localhost:5173
```

## Sahte veri ve gerçek API

Ekranlar sadece `src/api/index.ts` içindeki `api` nesnesini kullanır.

| Dosya | Ne zaman |
|---|---|
| `.env.development` → `VITE_MOCK=true` | Backend hazır değilken. Veri `src/api/mock.ts` dosyasından gelir |
| `VITE_MOCK=false` | `/api` istekleri `vite.config.ts` içindeki proxy ile .NET'e gider |

## Mimari

Koddaki tüm isimler (dosya, tip, fonksiyon, rota) İngilizce. Ekranda görünen metinler Türkçe.

```
src/
├── app/          router, TeacherLayout (masaüstü), StudentLayout (tablet)
├── api/          types, mock, http, index (api nesnesi), queries (TanStack Query hook'ları)
├── design/       tokens.css + ortak bileşenler (CSS Modules)
├── features/
│   ├── auth/          Login
│   ├── adaptation/    UploadText, AdaptationPreview (A6)
│   ├── reading/       Reading (A7)
│   ├── questions/     QuestionScreen (A8)
│   ├── dashboard/     TeacherDashboard, StudentDetail (A9)
│   └── student-home/  StudentHome
└── sign/         MediaPipe JS ile nokta çıkarma (B'nin alanı)
```

| Karar | Seçim |
|---|---|
| Sunucu verisi | TanStack Query (`src/api/queries.ts`) |
| Stil | CSS Modules + `design/tokens.css` içindeki CSS değişkenleri |
| Tasarım | Impeccable (`/impeccable shape`, `critique`, `audit`) |

Ekranların ayrıntısı: [docs/proje-akisi.md](../docs/proje-akisi.md)
