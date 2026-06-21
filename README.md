# Honda Babel Executive Touring Dashboard

Interactive OpenStreetMap dashboard untuk visualisasi asset branding Honda di Pulau Belitung. Dilengkapi role-based access (admin/viewer), real-time stats, marker clustering, layer filters, dan CRUD asset management.

## ⚡ Stack

- **Next.js 15** (App Router) + JavaScript
- **TailwindCSS** + **shadcn/ui** (dark theme, Honda red accents)
- **React Leaflet 4** + **leaflet.markercluster** + OpenStreetMap
- **MongoDB** (local) - sebagai pengganti Supabase pada deployment ini
- **Custom JWT auth** (bcryptjs + jsonwebtoken, httpOnly cookies)
- **Local file storage** (`public/uploads`) untuk foto asset
- **PapaParse** untuk CSV import/export

> Catatan: Spesifikasi awal meminta Supabase. Pada deployment ini di-adaptasi ke MongoDB + custom auth + local storage agar berjalan tanpa setup eksternal. Semua fitur fungsional tetap utuh.

## 🔑 Default Credentials

| Role   | Email                     | Password    |
|--------|---------------------------|-------------|
| Admin  | `admin@honda-babel.com`   | `admin123`  |
| Viewer | `viewer@honda-babel.com`  | `viewer123` |

User di-seed otomatis pada first run.

## 🚀 Cara Menjalankan

```bash
yarn install
sudo supervisorctl restart nextjs
```

Aplikasi tersedia di port 3000 (dikelola oleh supervisor). MongoDB sudah berjalan secara lokal.

Variabel environment di `/app/.env`:
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=honda_babel_db
NEXT_PUBLIC_BASE_URL=...
JWT_SECRET=...
```

## 📊 Skema Database (MongoDB Collections)

### `profiles`
```
{ id, email, password (bcrypt hash), full_name, role: 'admin'|'viewer', created_at }
```

### `assets`
```
{ id, name, type, latitude, longitude, address, area, status, photo_url, notes, created_at, updated_at }
```

### Asset Types (14)
`billboard`, `neonbox`, `umbul_umbul`, `dealer`, `ahass`, `pos`, `restaurant`, `hotel`, `tourism`, `spbu`, `event`, `competitor`, `traffic_point`, `accident_point`

### Status
`active`, `maintenance`, `damaged`, `expired`

## 📦 Fitur

### Dashboard / (semua user)
- Fullscreen OpenStreetMap di Belitung
- Marker berwarna unik per asset type + clustering
- Filter layer per asset type (checkbox)
- Search asset by name/area/address
- Click marker → drawer detail (foto, status, koordinat, notes)
- Right panel: Executive summary (total, breakdown per type & status)

### Asset Management `/assets` (admin only)
- Data table dengan search & filter
- Create / Edit / Delete asset
- **Map picker**: klik peta otomatis isi lat/lng
- Upload foto (disimpan di `public/uploads`)
- **Import CSV** & **Export CSV**

### Auth
- Login dengan email/password
- Protected routes (redirect ke /login)
- Role-based: viewer tidak bisa akses /assets
- Logout via sidebar

## 📁 Struktur Folder

```
app/
  api/[[...path]]/route.js   # Semua API endpoints
  login/page.js              # Login page
  assets/page.js             # Asset management (admin)
  page.js                    # Main dashboard
  layout.js, globals.css
components/
  SidebarNav.jsx
  SummaryPanel.jsx
  FilterPanel.jsx
  MapView.jsx                # React Leaflet wrapper (SSR-safe via dynamic import)
  AssetDrawer.jsx
  AssetFormDialog.jsx
  ui/                        # shadcn components
lib/
  constants.js               # Asset types, statuses, colors, Belitung center
  auth.js                    # JWT helpers, cookies
  seed-data.js               # 30 seed assets
```

## 🔌 API Endpoints

| Method | Endpoint                  | Auth   | Deskripsi                          |
|--------|---------------------------|--------|------------------------------------|
| POST   | `/api/auth/login`         | -      | Login, set JWT cookie              |
| POST   | `/api/auth/logout`        | -      | Clear cookie                       |
| GET    | `/api/auth/me`            | -      | Get current user                   |
| GET    | `/api/assets`             | auth   | List assets (search, types, status)|
| POST   | `/api/assets`             | admin  | Create asset                       |
| GET    | `/api/assets/:id`         | auth   | Get one asset                      |
| PUT    | `/api/assets/:id`         | admin  | Update asset                       |
| DELETE | `/api/assets/:id`         | admin  | Delete asset                       |
| GET    | `/api/assets/stats`       | auth   | Dashboard metrics                  |
| GET    | `/api/assets/export`      | auth   | Export CSV                         |
| POST   | `/api/assets/import`      | admin  | Import CSV                         |
| POST   | `/api/upload`             | admin  | Upload foto (multipart/form-data)  |

## 🎯 Seed Data

First run otomatis insert 30 asset Belitung: Tanjung Pandan, Manggar, Sijuk, Tanjung Tinggi, Tanjung Kelayang, dll. (lihat `lib/seed-data.js`).
