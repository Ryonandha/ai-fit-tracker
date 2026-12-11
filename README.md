# AI FIT — Pelacak Diet, Latihan & AI Coach Gemini

Aplikasi web full-stack responsif berbasis **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Prisma ORM (PostgreSQL)**, dan **Vercel AI SDK + Gemini 3.5 Flash-Lite** untuk memantau program diet (*cutting*, *bulking*, *maintenance*), latihan, hidrasi, dan durasi tidur dalam **Bahasa Indonesia**.

## Fitur Utama
- **Kalkulator BMR, TDEE & Makro Otomatis (`src/lib/nutrition.ts`):** Menggunakan persamaan Mifflin-St Jeor dengan penyesuaian otomatis `-400 kkal` (*Cutting*), `+350 kkal` (*Bulking*), atau `0 kkal` (*Maintenance*) beserta pembagian Protein, Karbohidrat, dan Lemak proporsional.
- **Dasbor Interaktif (`/`):** Ring progres kalori, bar progres makro, tombol cepat air **+250 ml**, pencatatan jam tidur & status pemulihan, catatan harian, pemilih tanggal aktif, serta kartu proaktif **Saran Pintar Hari Ini** (1-klik *Saran Makan Berikutnya* & *Saran Olahraga Hari Ini* dengan tombol *Catat ke Log*).
- **Pemindai Foto & Teks Makanan AI (`POST /api/analyze-meal`):** Unggah foto makanan dari kamera/galeri atau ketik menu santai dalam Bahasa Indonesia untuk menghitung kalori, makro, dan waktu makan secara otomatis.
- **Pencatat Latihan Dinamis & Kalibrasi AI (`POST /api/analyze-workout`):** Kolom set/repetisi/beban otomatis menyesuaikan kategori (`Kekuatan` vs `Kardio`/`Mobilitas`), dilengkapi estimasi kalori terbakar berbasis berat badan pengguna.
- **Konfigurasi Profil & Target (`/profile`):** Pratinjau perhitungan BMR/TDEE/Makro secara langsung yang menghitung ulang dan menyimpan target harian ke PostgreSQL.
- **AI Lifestyle & Fitness Coach (`/coach` & `POST /api/chat`):** Obrolan *streaming* berbasis `useChat` + `gemini-3.5-flash-lite` yang otomatis membaca `UserProfile` dan `DailyLog` hari ini sebagai konteks.
- **Generator Rencana 1-Klik AI (`POST /api/generate-plan`):** Menghasilkan rekomendasi menu makanan & latihan terstruktur (`generateObject` + `zod`) sesuai sisa kalori/makro dan kondisi tidur, dengan tombol simpan 1-klik ke database.

## Cara Menjalankan Lokal

1. **Salin konfigurasi environment:**
   ```bash
   cp .env.example .env
   ```
   Isi `DATABASE_URL`, `DIRECT_URL` (PostgreSQL / Supabase / Neon), dan `GEMINI_API_KEY`.

2. **Install dependensi & generate Prisma Client:**
   ```bash
   npm install
   npx prisma generate
   ```

3. **Sinkronkan skema database ke PostgreSQL:**
   ```bash
   npx prisma db push
   ```

4. **Jalankan server pengembangan:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.
