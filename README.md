# Portofolio

Katalog **36 game edukasi Bahasa Arab** karya siswa kelas **11 RPL SMKN 6 Jakarta** —
arsip portofolio pembelajaran.

Desain *Atelier Curatorial Archive* — arsip kuratorial cream/emerald.

---

## Stack

- **React 18 + Vite + TypeScript**
- **Tailwind CSS** (palet cream/emerald kuratorial)
- **Supabase** — PostgreSQL, RPC `SECURITY DEFINER`, Row Level Security, Storage
- **Vercel** — hosting dengan rewrite SPA

## Menjalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:5173`.

> Tanpa konfigurasi Supabase, aplikasi otomatis berjalan dalam **Mode Demo**:
> 36 siswa + guru + admin disimpan di `localStorage`, lengkap dengan upload gambar
> (dikompresi ke WebP sebagai data URL). Cocok untuk presentasi UI.

### Akun demo

| Peran | Username | Hak |
| --- | --- | --- |
| Siswa | `01-ananda` (pola `NN-namadepan`) | Isi portofolio sendiri |
| Guru | `bu-nana` | Pantau 36 siswa + komentar tiap fase |
| Admin | `admin.dev` | Semua hak guru + kelola akun siswa |

> **Kata sandi tidak dicantumkan di README** — repo ini bersifat publik, sehingga
> kredensial apa pun yang ditulis di sini akan langsung bocor. Ambil daftar
> kredensial dari `supabase/roster.csv` (untuk siswa) dan dari konfigurasi lokal
> Anda untuk akun guru/admin. Jangan pernah menaruh kredensial di repo.

Semua username siswa mengikuti pola `NN-namadepan` sesuai nomor absen, mis.
`14-jundi` (Muhamad Jundi Al Hafidz) atau `36-zariel`.

> **Catatan data:** daftar 36 siswa mengikuti presensi resmi kelas 11 RPL, dan
> tautan game diambil dari hasil pengumpulan tugas Bahasa Arab. Kolom **Fase 1
> (materi)** dan **Fase 3 (catatan bimbingan)** sengaja kosong — diisi sendiri
> oleh siswa melalui dashboard. Kolom **Fase 2 (teknologi)** sudah terisi di
> seed `roster.csv` berdasarkan domain tautan game: `WordWall` (28), `GitHub
> Pages` (5), `Vercel` (2), `ChatGPT Site` (1). Tidak ada deteksi otomatis di
> runtime — kalau tautan siswa pindah host, ubah kolomnya manual.

## Menghubungkan Supabase

1. Buat project di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, jalankan seluruh isi [`supabase/schema.sql`](./supabase/schema.sql).
   File ini membuat tabel `accounts`, view `student_showcase`, 9 RPC (login,
   simpan portofolio, daftar siswa, 2 komentar per fase, dan 3 pengelolaan
   akun), bucket `project-assets`, policy storage, serta seed 36 siswa + guru +
   admin.

   > Sudah punya project lama? Jalankan juga
   > [`supabase/migration-guru-role.sql`](./supabase/migration-guru-role.sql)
   > agar peran `guru` aktif dan Bu Nana dipisahkan dari admin.
3. Salin `.env.example` menjadi `.env.local`:

   ```bash
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

   > Sudah punya project lama? Jalankan juga
   > [`supabase/migration-view-username.sql`](./supabase/migration-view-username.sql)
   > agar kolom `username` tersedia di view katalog (dibutuhkan dashboard admin),
   > dan
   > [`supabase/migration-phase-comments.sql`](./supabase/migration-phase-comments.sql)
   > agar tabel komentar per fase + RPC admin-nya tersedia.

4. Jalankan ulang `npm run dev`. Mode demo otomatis nonaktif.

> **Keamanan:** kata sandi di-hash `pgcrypto` (`crypt` + `gen_salt('bf')`),
> RLS aktif penuh pada `accounts`, dan semua mutasi data lewat RPC yang
> memverifikasi `username` + `password`. Katalog publik hanya membaca view
> `student_showcase` (tanpa hash & tanpa akun admin).

## Struktur

```
src/
  components/   Header, kartu siswa, modal detail, avatar inisial, dsb.
  context/      AuthContext (sesi + kredensial untuk RPC)
  lib/          api.ts (Supabase/demo), imageUpload.ts (kompresi WebP), format.ts
  pages/        CatalogPage, LoginPage, StudentDashboard, AdminDashboard, AboutPage
supabase/
  schema.sql    Skema lengkap + seed 36 siswa, guru & admin
  roster.csv    Daftar absen, username, nama, teknologi, tautan game
public/assets/  Logo Portofolio, logo SMKN 6, foto gedung — lihat README di folder ini
```

## Mengubah daftar siswa

Semua data awal bersumber dari `supabase/roster.csv`. Bila ada siswa yang
mengumpulkan revisi tautan game:

1. **Mode demo** — ubah `src/lib/demoData.ts` (array `SEEDS`).
2. **Supabase** — ubah baris terkait di `supabase/schema.sql`, atau langsung
   lewat Dashboard Admin (`/admin` → Edit).

## Fitur

**Publik** — hero + statistik, pencarian real-time (nama/absen/materi/engine),
filter teknologi & status kelengkapan, sortir, katalog 36 kartu, modal detail
4 fase ADDIE, dan **pemutar game di dalam web** (lihat bagian di bawah).

## Pemutar Game di Dalam Web

Tombol **Mainkan Game** (kartu katalog, modal detail, dashboard siswa, tabel
admin) tidak lagi melempar pengunjung ke tab baru. Game terbuka di *overlay*
layar penuh dengan nama siswa, badge teknologi, tombol `Tab Baru`, dan `Tutup [ESC]`.

Karena penyedia game punya kebijakan penyematan berbeda, pemutar bekerja dua cara:

| Host | Perlakuan |
| --- | --- |
| GitHub Pages, Vercel, dsb. | dimuat langsung via `<iframe>` (fullscreen, audio, gamepad) |
| `wordwall.net`, `*.chatgpt.site` | iframe **tidak** dipaksa — muncul panel penjelasan + tombol **Mainkan di Tab Baru** |

Deteksi dilakukan di `src/lib/embed.ts` (`canEmbed`) memakai daftar host yang
sudah diketahui mengirim header `X-Frame-Options: SAMEORIGIN` / CSP
`frame-ancestors 'self'` (`BLOCKED_HOSTS`: `wordwall.net`, `wordwall.com`,
`*.chatgpt.site`). Header tidak dibaca dari browser — browser tidak
mengeksposnya ke JS. Host baru yang memblokir penyematan perlu ditambahkan ke
daftar itu. Tautan mentah di modal detail tetap dapat dibuka di tab baru sebagai
jalur cadangan.

**Siswa** — edit profil & bio, unggah/hapus foto (avatar inisial otomatis bila
kosong), form Fase 1–4, tautan game (otomatis `https://`), unggah screenshot
dengan kompresi WebP di browser (maks 2 MB), serta **melihat catatan Bu Nana**
di bawah tiap fase.

**Guru** — monitoring 36 siswa + indikator kelengkapan, pencarian & filter,
ekspor CSV, melihat detail portofolio, dan **komentar per fase**.

**Admin** — semua hak guru, ditambah **kelola akun siswa**: tambah siswa baru,
ubah username / nomor absen / nama, ganti atau reset kata sandi, dan hapus akun
beserta komentarnya. Tombol kelola hanya muncul untuk peran admin.

## Komentar Pembimbing per Fase

Guru (Bu Nana) maupun admin dapat memberi catatan pada **masing-masing dari 4
fase** setiap siswa.

- **Menulis** — buka detail siswa dari katalog publik atau tabel monitoring,
  lalu isi kolom komentar di bawah fase yang dituju. Komentar tersimpan sebagai
  nama guru/admin yang sedang masuk (mis. *Bu Nana, S.Pd.*), maksimal 1000
  karakter.
- **Membaca** — siswa melihat komentar tersebut langsung di bawah form fase
  yang sama pada dashboard-nya; pengunjung publik juga dapat membacanya di
  modal detail.
- **Menghapus** — guru/admin dapat menghapus komentarnya lewat ikon tempat sampah.
- **Rekap** — tabel monitoring menampilkan jumlah komentar per siswa.

Secara teknis: tabel `phase_comments` (RLS aktif, akses langsung dicabut),
view baca-publik `phase_comments_public`, dan dua RPC `SECURITY DEFINER` —
`admin_add_phase_comment` serta `admin_delete_phase_comment` — yang
memverifikasi username + password admin sebelum menulis.

## Build & Deploy

```bash
npm run build     # output: dist/
npm run preview
```

Deploy ke Vercel — `vercel.json` sudah menyertakan rewrite ke `/index.html`
agar React Router tidak 404 saat refresh.

## Tampilan

| Katalog Publik | Detail 4 Fase |
| --- | --- |
| ![Katalog](./screenshots/01-katalog.png) | ![Detail](./screenshots/02-detail-modal.png) |

| Dashboard Siswa | Monitoring Admin |
| --- | --- |
| ![Dashboard](./screenshots/04-dashboard-siswa.png) | ![Admin](./screenshots/03-admin.png) |

| Login | Versi Mobile |
| --- | --- |
| ![Login](./screenshots/06-login.png) | ![Mobile](./screenshots/08-katalog-mobile.png) |

| Komentar Admin per Fase | Catatan untuk Siswa |
| --- | --- |
| ![Komentar](./screenshots/11-komentar-form.png) | ![Catatan](./screenshots/12-komentar-siswa.png) |

| Pemutar Game (iframe) | Panel Fallback WordWall |
| --- | --- |
| ![Pemutar](./screenshots/16-pemutar-vercel.png) | ![Fallback](./screenshots/14-pemutar-fallback.png) |

## Uji UI (opsional)

```bash
npx playwright install chromium
npm run build && npm run preview   # terminal terpisah
npm run smoke                      # uji alur utama + screenshot
```

## Keamanan

Lapisan pertahanan yang sudah aktif (lihat `supabase/migration-hardening.sql`):

- **RLS penuh** pada `accounts` & `phase_comments` — anon tidak bisa membaca
  tabel mentah (termasuk `password_hash`), hanya view publik `student_showcase`
  dan `phase_comments_public`.
- **RPC `SECURITY DEFINER`** memverifikasi username + kata sandi di server dan
  memeriksa peran; siswa hanya bisa mengubah datanya sendiri, guru hanya
  monitoring + komentar, admin kelola akun.
- **Anti brute-force**: 10 percobaan gagal dalam 15 menit mengunci akun 5 menit
  (`login_attempts`, tidak dapat diakses anon).
- **Validasi server-side**: URL wajib `http(s)` (menutup stored XSS
  `javascript:`), batas panjang tiap kolom, komentar ≤ 1000 karakter.
- **bcrypt cost 10** untuk kata sandi baru; hash lama (cost 6) dinaikkan otomatis
  saat pengguna berhasil login.
- **Header keamanan** di `vercel.json`: CSP ketat, HSTS, `nosniff`,
  `X-Frame-Options`, Permissions-Policy.
- **Storage** `project-assets`: publik untuk baca, unggah hanya gambar
  (jpeg/png/webp) ≤ 2 MB, timpa/hapus ditolak.

> Kredensial **tidak** disimpan di repo. Untuk menjalankan smoke test ke server
> live, set `SMOKE_ADMIN_PASSWORD` dan `SMOKE_STUDENT_PASSWORD`.
