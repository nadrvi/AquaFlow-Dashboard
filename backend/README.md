# AquaFlow Backend

Backend API berbasis Hono, Supabase, dan Mastra.

## Setup

1. Salin `.env.example` menjadi `.env`.
2. Isi konfigurasi Neon/PostgreSQL dan OpenRouter.
3. Jalankan:

```bash
npm install
npm run dev
```

Server berjalan di `http://localhost:8787` secara default.

## Struktur

- `src/config` — konfigurasi environment
- `src/lib` — klien Supabase dan registry tabel
- `src/routes` — route HTTP
- `src/services` — logika bisnis
- `src/mastra` — agent dan tools AI
- `src/app.ts` — komposisi aplikasi Hono
- `src/server.ts` — proses server Node

## Perintah

```bash
npm run typecheck
npm run build
npm start
```

## Endpoint Utama

- `GET /health`
- `GET /api/dashboard`
- `POST /api/login`
- `POST /api/signup`
- `POST /api/reset-password`
- `GET|POST /api/crud/:table`
- `PUT|DELETE /api/crud/:table/:id`
- `POST /api/ai-chat`

## Database Neon/PostgreSQL

Set `DATABASE_URL` atau `NEON_DATABASE_URL` dengan pooled PostgreSQL connection string Neon:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require
DATABASE_SSL=true
```

Sesuaikan migration schema AquaFlow:

```bash
npm run migrate
```

Backend menggunakan `pg` Pool dan seluruh tabel/kolom dinamis dibatasi melalui whitelist tabel serta parameterized query.

## Registrasi dan workspace

Registrasi terbuka; setiap akun baru mendapatkan workspace sendiri dan data operasionalnya dipisahkan dari akun lain. `AUTH_TOKEN_SECRET` tetap wajib disetel dan minimal 32 karakter. Jalankan `npm run migrate` sebelum memakai backend dengan database yang sudah ada. Jika database memiliki beberapa akun dan data operasional lama, migrasi workspace akan berhenti agar pemilik data lama dapat ditentukan secara eksplisit, bukan membagikan data tersebut secara diam-diam.
