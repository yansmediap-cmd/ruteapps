# AI Konteks - Honda Babel Executive Touring Dashboard

## Ringkasan Aplikasi

Aplikasi ini adalah dashboard web Next.js untuk visualisasi dan pengelolaan asset branding Honda di Pulau Belitung. Fitur mencakup autentikasi role-based, dashboard OpenStreetMap, marker asset, filter layer, search asset, admin CRUD asset, upload foto, CSV import/export, dynamic asset type, Route Touring Planner, dan location autocomplete berbasis Nominatim.

## Stack & Struktur

- Framework: Next.js 15 App Router + React + JavaScript.
- Styling/UI: TailwindCSS + shadcn/ui/Radix components.
- Map: React Leaflet + OpenStreetMap.
- Auth: JWT custom via cookie `hb_session`.
- Database utama: MongoDB via `MONGO_URL` dan `DB_NAME`.
- Fallback localhost: in-memory local DB otomatis aktif jika MongoDB tidak tersedia.
- Upload foto: local file storage ke `public/uploads`.
- CSV: PapaParse.

## File Penting

- `app/api/[[...path]]/route.js` - semua endpoint API auth/assets/upload/routes.
- `lib/auth.js` - JWT, cookie auth, opsi cookie dev/production.
- `lib/seed-data.js` - sengaja kosong untuk production; tidak ada sample asset seed.
- `app/page.js` - dashboard map utama.
- `app/assets/page.js` - halaman asset management.
- `app/routes/page.js` - halaman Route Touring Planner.
- `components/MapView.jsx` - OpenStreetMap/marker/picker/route display.
- `components/AssetFormDialog.jsx` - form CRUD asset, upload foto, map coordinate picker.
- `components/RouteFormDialog.jsx` - form CRUD route dan Nominatim autocomplete.
- `.env.example` - contoh variabel environment wajib.
- `test_result.md` - arsip hasil audit/testing lama; jangan dijadikan sumber credential production.

## User Production

Tidak ada akun default/demo. Saat collection `profiles` kosong, admin pertama dibuat dari environment:

```env
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=use-a-strong-password
ADMIN_NAME=Administrator
```

Setelah admin pertama dibuat, hapus/kosongkan `ADMIN_PASSWORD` di environment production.

## Environment Wajib

Lihat `.env.example`:

```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=honda_babel_db
NEXT_PUBLIC_BASE_URL=http://localhost:3000
JWT_SECRET=change-this-to-a-long-random-production-secret
CORS_ORIGINS=http://localhost:3000
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-this-admin-password
ADMIN_NAME=Administrator
```

Catatan: `.env` lokal harus tetap di-ignore oleh `.gitignore` dan tidak boleh di-commit.

## Command Run Lokal

```bash
npm install
npm run dev
```

URL lokal:

```text
http://localhost:3000
```

## Catatan Production Cleanup 2026-06-21

1. Auto seed user demo dihapus.
2. Auto seed 30 asset sample Belitung dihapus.
3. Auto seed sample route dihapus.
4. Login page tidak lagi menampilkan atau mengisi default credential.
5. Aplikasi hanya seed konfigurasi dasar `asset_types`.
6. Database kosong harus menampilkan empty state, bukan data palsu.
