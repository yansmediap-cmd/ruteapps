# Honda Babel Executive Touring Dashboard

Interactive Google Maps dashboard untuk visualisasi asset branding Honda di Pulau Belitung. Aplikasi mendukung role-based access, dashboard coverage, marker asset, CRUD asset, import/export CSV, Route Touring Planner, dan Asset Focus Mode untuk menyembunyikan POI bawaan Google Maps.

## Stack

- **Next.js 15** App Router + JavaScript
- **TailwindCSS** + **shadcn/ui** dark dashboard
- **Google Maps JavaScript API** + custom Asset Focus styling
- **MongoDB** untuk persistence
- **Custom JWT auth** dengan `bcryptjs`, `jsonwebtoken`, dan httpOnly cookie
- **Local file storage** via `UPLOAD_DIR`
- **PapaParse** untuk CSV import/export

## Production Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment template:

```bash
cp .env.example .env
```

3. Isi environment production:

```env
MONGODB_URI=
JWT_SECRET=
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
GOOGLE_MAPS_API_KEY=
NEXT_PUBLIC_APP_URL=
UPLOAD_DIR=
MAX_UPLOAD_SIZE_MB=5
```

> Tambahkan `ADMIN_EMAIL`, `ADMIN_PASSWORD`, dan `ADMIN_NAME` hanya saat bootstrap admin pertama jika database masih kosong.

4. Build dan jalankan aplikasi production:

```bash
npm run build
npm run start
```

Untuk deployment production, jalankan sesuai platform hosting Anda dengan environment di atas.

## Admin Bootstrap

Tidak ada demo credential dan tidak ada user demo otomatis.

Jika collection `profiles` masih kosong, aplikasi akan membuat **satu admin pertama** dari environment berikut saat API pertama kali dipanggil:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `ADMIN_NAME`

Setelah admin pertama dibuat, hapus atau kosongkan `ADMIN_PASSWORD` dari environment production dan kelola user berikutnya dari proses operasional internal.

## Data Initialization

Aplikasi hanya melakukan seed konfigurasi dasar berikut:

### Asset Types

- `billboard`
- `neonbox`
- `umbul_umbul`
- `dealer`
- `ahass`
- `pos`
- `restaurant`
- `hotel`
- `tourism`
- `spbu`
- `event`
- `competitor`
- `traffic_point`
- `accident_point`

### Status

- `active`
- `maintenance`
- `damaged`
- `expired`

Aplikasi **tidak** men-seed asset lokasi palsu, sample route, dummy statistic, atau demo user. Jika database kosong, UI menampilkan empty state.

## Database Collections

### `profiles`

```js
{ id, email, password, full_name, role, created_at, updated_at }
```

### `assets`

```js
{ id, name, type, latitude, longitude, address, area, status, photo_url, notes, created_at, updated_at }
```

### `asset_types`

```js
{ id, key, label, color, icon, is_active, created_at, updated_at }
```

### `routes`

```js
{ id, name, description, points, route_geometry, route_summary, route_instructions, created_at, updated_at }
```

## Main Features

### Dashboard `/`

- Fullscreen OpenStreetMap view
- Marker clustering and asset type filters
- Asset search by name, area, and address
- Asset detail drawer
- Executive summary from real database data only
- Route coverage overlay and coverage metrics

### Asset Management `/assets`

- Search, filter, create, edit, delete asset
- Admin-only mutations
- Viewer read-only access
- Map picker for coordinates
- Image upload with MIME and size validation
- CSV import/export
- Dynamic asset type management

### Route Touring Planner `/routes`

- Create, edit, delete routes
- Map route preview
- Location autocomplete for route point names via Nominatim OpenStreetMap
- Automatic latitude/longitude fill when selecting a suggestion
- OSRM routing with straight-line fallback if the routing service is unavailable

## API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | Login and set session cookie |
| POST | `/api/auth/logout` | Public | Clear session cookie |
| GET | `/api/auth/me` | Public | Return current session user |
| GET | `/api/assets` | Auth | List assets |
| POST | `/api/assets` | Admin | Create asset |
| GET | `/api/assets/:id` | Auth | Get one asset |
| PUT | `/api/assets/:id` | Admin | Update asset |
| DELETE | `/api/assets/:id` | Admin | Delete asset |
| GET | `/api/assets/stats` | Auth | Dashboard metrics from real assets |
| GET | `/api/assets/export` | Auth | Export assets as CSV |
| POST | `/api/assets/import` | Admin | Import assets from CSV |
| POST | `/api/upload` | Admin | Upload image |
| GET | `/api/asset-types` | Auth | List asset types |
| POST | `/api/asset-types` | Admin | Create asset type |
| PUT | `/api/asset-types/:id` | Admin | Update asset type |
| DELETE | `/api/asset-types/:id` | Admin | Delete unused asset type |
| GET | `/api/routes` | Auth | List routes |
| POST | `/api/routes` | Admin | Create route |
| GET | `/api/routes/:id` | Auth | Get one route |
| PUT | `/api/routes/:id` | Admin | Update route |
| DELETE | `/api/routes/:id` | Admin | Delete route |
| GET | `/api/routes/:id/coverage` | Auth | Calculate route asset coverage |

## Security Notes

- Passwords are hashed with bcrypt.
- Session cookie is httpOnly.
- In production, cookie uses `Secure` and `SameSite=None`.
- Mutating endpoints are admin-only.
- Upload endpoint accepts image MIME types only and enforces a 5 MB default limit.
- Use a strong `JWT_SECRET` in production.
