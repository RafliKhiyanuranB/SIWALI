# SIWALI — Sistem Informasi Pendaftaran Warga Lab & Asisten Praktikum

**Jurusan Teknik Informatika • Fakultas Teknik • Universitas Trunojoyo Madura (UTM)**

SIWALI merupakan implementasi sistem informasi berbasis rancangan proses bisnis **BPMN 2.0 To-Be** ([`docs/Pendaftaran_Wargalab_dan_Asisten_To-Be.bpmn`](docs/Pendaftaran_Wargalab_dan_Asisten_To-Be.bpmn)), pemetaan solusi **ESIA (PC-01 s.d. PC-08)**, dan pengukuran kinerja **Devil's Quadrangle**.

Seluruh autentikasi, basis data, otorisasi peran (RLS), penyimpanan berkas, dan 7 tugas otomatis BPMN kini berjalan **100% di Supabase** (**React + Vite + React Router + `@supabase/supabase-js` + PostgreSQL + Private Storage + Postgres RPC**).

## Konfigurasi & Menjalankan Aplikasi

1. Pastikan file `.env.local` berisi kredensial proyek Supabase (`VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`).
2. Jalankan perintah berikut pada direktori proyek:

```bash
# 1. Pasang dependensi
npm install

# 2. Verifikasi tipe TypeScript
npm run typecheck

# 3. Bangun berkas produksi (Vite + React + Tailwind CSS)
npm run build

# 4. Jalankan server pengembangan lokal (Vite)
npm run dev
```

## Proyek & Skema Supabase

- **Proyek Supabase**: `siwali-utm` (`ykgfttsxsewhvgzovlsm`, region `ap-southeast-1`)
- **Migrasi SQL (`supabase/migrations/`)**:
  - `202612020001_schema_and_rls.sql` — 13 tabel publik, skema `private`, indeks FK, `GRANT`, trigger `handle_new_user()`, proteksi perubahan peran, dan kebijakan RLS.
  - `202612020002_storage_bucket.sql` — Bucket privat `berkas-pendaftar` (maks. 10 MB, PDF/JPG/JPEG/PNG) dengan RLS berbasis folder pengguna & staf.
  - `202612020003_bpmn_rpc_functions.sql` — Fungsi RPC Postgres (`SECURITY INVOKER`) untuk seluruh 7 tugas otomatis BPMN, rubrik 3 hari, eskalasi 0 lolos (PC-07), penugasan homebase/SK (PC-06), dan KPI Devil's Quadrangle.
  - `202612020004_security_and_perf_hardening.sql` — Pencabutan eksekusi fungsi trigger dari publik/authenticated dan optimasi `initPlan` RLS.
  - `202612020005_fix_schedule_lock.sql` — Penguncian transaksi kuota jadwal MK dengan `pg_advisory_xact_lock` agar kompatibel dengan RLS mahasiswa.
- **Data Awal (`supabase/seed.sql`)**: 4 laboratorium, 6 mata kuliah, 2 periode rekrutmen, 8 jadwal praktikum, 9 akun pengguna terkonfirmasi, 7 lamaran lintas tahap BPMN, dan 3 arsip SK historis.

## Protected Routes & Otorisasi

Aplikasi menggunakan **Supabase Auth (`getClaims()`)** pada [`src/contexts/AuthContext.tsx`](src/contexts/AuthContext.tsx) dan pengaman rute pada [`src/components/ProtectedRoute.tsx`](src/components/ProtectedRoute.tsx) serta [`src/App.tsx`](src/App.tsx):

| Rute | Akses | Fungsi |
|---|---|---|
| `/masuk`, `/daftar` | Publik (`PublicOnlyRoute`) | Masuk & pendaftaran akun baru; pengguna yang sudah masuk otomatis diarahkan ke halaman peran masing-masing |
| `/portal` | Terautentikasi (`ProtectedRoute`) | Portal Calon Pendaftar (pendaftaran & 5 berkas) dan Anggota Aktif (konfirmasi kumpul perdana, pilih MK, pembekalan) |
| `/panitia` | `panitia`, `pengurus` (`RoleRoute`) | Kelola periode, pemeriksaan 5 berkas, rubrik digital 3 hari, rekap otomatis, dan verifikasi kelulusan |
| `/pengurus` | `pengurus`, `panitia` (`RoleRoute`) | Penetapan homebase lab, kuota MK, pembukaan jendela Minggu 3–4, penanganan SOP 0 Lolos (PC-07), dan penerbitan SK |
| `/riwayat` | `panitia`, `pengurus` (`RoleRoute`) | Arsip permanen riwayat penugasan & SK asisten praktikum lintas periode (PC-06) |
| `/to-be` | Terautentikasi (`ProtectedRoute`) | Visualisasi alur BPMN 2.0 To-Be, pemetaan ESIA (PC-01 s.d. PC-08), dan metrik Devil's Quadrangle |

## Akun Uji 5 Lane BPMN

Kata sandi seluruh akun uji pada `supabase/seed.sql`: `utm12345` (login secara manual melalui form `/masuk`):

| Peran / Lane | Email | Keterangan |
|---|---|---|
| Calon Pendaftar | `calon@labti.utm.ac.id` | Siti Aisyah Rahmawati — status `PERLU_REVISI` (4/5 berkas) untuk uji unggah ulang & validasi otomatis |
| Calon Pendaftar | `yohanes@labti.utm.ac.id` | Yohanes Oktanio — status siap penilaian tes seleksi |
| Anggota Aktif | `anggota@labti.utm.ac.id` | Rafli Khiyanuran Bazhari — uji pemilihan MK, pengecekan nilai minimum, kuota & bentrok jadwal |
| Anggota Aktif | `fajar@labti.utm.ac.id` | Muhammad Fajar Nugroho — anggota aktif Lab Komputasi Cerdas |
| Panitia Rekrutmen | `panitia@labti.utm.ac.id` | Nadia Kusuma Wardhani — akses `/panitia`, `/pengurus`, `/riwayat`, `/portal`, `/to-be` |
| Pengurus Lab | `pengurus@labti.utm.ac.id` | Bagas Pratama Putra — akses `/pengurus`, `/panitia`, `/riwayat`, `/portal`, `/to-be` |
