# reverse.md — Hasil Inspeksi QuizBoard

Dokumen ini adalah hasil pembacaan aplikasi, bukan perubahan. Tidak ada berkas sumber yang
disunting, tidak ada build ulang, dan tidak ada aplikasi yang dijalankan.

Tanggal inspeksi: 23 November 2026.

---

## 0. Metode, dan mengapa hasilnya begini

| Langkah | Alat | Hasil |
| --- | --- | --- |
| Identifikasi target | daftar berkas proyek | Repo berisi sumber lengkap: `src/` 8.380 baris, `dist/` hasil build, `package.json`, `index.html`, `vite.config.ts` |
| Analisis struktur & perilaku | pembacaan sumber langsung (REA skill: untuk repo sumber yang lengkap, pakai alat repo biasa, bukan provider REA) | Seluruh temuan di bawah dikutip ke `berkas:baris` |
| Konfirmasi artefak terkirim | REA `analyze_javascript_application` pada `dist/` | Selesai di ledger, tetapi parsing bundle dibatalkan: `parsed_javascript_files: 0`, `skipped_javascript_files: 1` (`assets/index-DkXYJvk1.js`). Yang sah dipakai dari REA hanya identitas artefak: direktori `dist`, SHA-256 `838d1042…0db66`, 2 berkas relevan, 281.985 byte teks. Evidence: `ev_f139605451c6ab1968e72459e75583eb785eb4f9147e6db89a1d1327708ffff5` |
| Verifikasi isi bundle | pencarian literal pada `dist/assets/index-DkXYJvk1.js` (280.708 byte) | Menemukan `createRoot`, `QuizBoard`, `Kunci Jawaban`, `r.jina.ai`, `quizboard.session.v1`, `chatgpt.com`, `AudioContext` → build ini memang berisi kode yang sama dengan `src/` |

**Batas yang harus dibaca sebelum percaya isi dokumen ini:**

- Semua klaim perilaku berasal dari **kode sumber statis**, bukan dari eksekusi. Tidak ada klik,
  timer, atau audio yang benar-benar dijalankan.
- REA tidak menghasilkan graf modul untuk bundle (analisis dibatalkan). Peta modul di bagian 2
  berasal dari sumber, bukan dari dekompilasi.
- Klaim "berjalan tanpa internet", "suara terdengar", "fullscreen berhasil" adalah **sifat yang
  diniatkan kode**, bukan hasil uji.

---

## 1. Jenis & arsitektur aplikasi

### 1.1 Jenis

**Aplikasi web statis satu halaman (SPA) berbasis React, tanpa backend.** Seluruh logika berjalan
di peramban; tidak ada server aplikasi, tidak ada basis data, tidak ada autentikasi.

Bukti:

| Fakta | Bukti |
| --- | --- |
| SPA React 19, satu root | `src/main.tsx:18` `createRoot(document.getElementById('root')!)` |
| Titik masuk HTML tunggal | `index.html:28` `<script type="module" src="/src/main.tsx">` |
| Tidak ada router | `package.json` tidak memuat react-router; navigasi layar memakai state `screen`  (`src/types.ts:84`, dipakai di `src/App.tsx:1570`, `:1858`, `:2213`) |
| Tidak ada backend/API aplikasi | `package.json:14-18` hanya `@fontsource/*`, `react`, `react-dom` |
| Build statis, path relatif | `vite.config.ts:5` `base: './'` + komentar alasan (boleh disalin ke subfolder/USB) |
| Target deploy statis | `vercel.json:2-6` (`framework: vite`, `outputDirectory: dist`, tanpa fungsi server) |

### 1.2 Arsitektur

Tiga lapis sederhana, semuanya di klien:

```
index.html
  └─ skrip tema pra-paint (localStorage)                    index.html:10-23
  └─ src/main.tsx  →  <App/>                                main.tsx:16-21
        │
        ├─ layar: import → setup → presentation (= 3 cabang render di satu komponen)
        │        src/App.tsx:1570 / :1858 / :2213
        │
        ├─ state React tunggal (useState/useRef) di App      App.tsx:591-686
        │     screen, quiz, config, presState, currentQ, remainingTime, isPaused, …
        │
        ├─ modul domain murni (tanpa React)
        │     parser.ts   teks → Quiz
        │     images.ts   File → Data URL, pencocokan nama
        │     storage.ts  localStorage satu slot
        │     audio.ts    WebAudio, tanpa berkas suara
        │     pastebin.ts tautan → teks
        │     soal-prompt.ts prompt AI + clipboard
        │
        └─ presentasi: App.css (token + 1 bagian per layar)
```

Catatan arsitektur yang terkonfirmasi:

- **Satu komponen besar.** `App()` (`src/App.tsx:591`) memegang seluruh state aplikasi; 104.879
  byte, 2.578 baris. Hanya ada enam komponen pembantu: `QuizPreview` (`:130`), `AnswerKeySheet`
  (`:264`), `QuestionFigure` (`:347`), `MediaPanel` (`:422`), `TimerSetting` (`:544`), `App`.
- **Mesin status presentasi eksplisit**, bukan boolean bertumpuk: `PresentationState` =
  `idle | countdown | question-active | time-warning | time-up | answer-reveal | transitioning |
  quiz-complete` (`src/types.ts:50-58`).
- **Layar `'complete'` dideklarasikan tetapi tidak dipakai.** `AppScreen` memuat `'complete'`
  (`src/types.ts:84`), namun tidak ada cabang `screen === 'complete'` di `App.tsx`; layar selesai
  dirender dari `presState === 'quiz-complete'` di dalam cabang presentation (`src/App.tsx:2538`).
  Ini fakta, bukan bug yang saya perbaiki.
- **Tanpa framework CSS/UI.** Seluruh gaya di `src/App.css` (3.107 baris, 98 custom property) di
  atas token `:root` (`src/App.css:5-…`, blok tema gelap `:137`).
- **Kunci jawaban cetak dipindah ke `document.body`** lewat portal, karena `.app-shell` dan
  `.presentation` memakai `position: fixed; overflow: hidden` (`src/App.tsx:681-684`, sheet
  `:264`, aturan cetak `src/App.css:2976+`).

---

## 2. Komponen & modul utama

### 2.1 Modul domain (`src/`)

| Modul | Baris | Tanggung jawab | Bukti |
| --- | --- | --- | --- |
| `App.tsx` | 2.578 | Semua layar, state, timer, keyboard, sesi, panel gambar, pratinjau, kunci jawaban | `src/App.tsx:591`, cabang render `:1570/:1858/:2213` |
| `App.css` | 3.107 | Token desain, tema gelap, satu bagian per layar, responsif, reduced-motion, lembar cetak | `src/App.css:1-136` (token), `:1236` (presentasi), `:2935` (reduced motion), `:2976` (print) |
| `parser.ts` | 282 | Parse template `.txt` → `Quiz`; semua galat dikembalikan sebagai `ParseResult`, tidak pernah melempar | `src/parser.ts:88` `parseQuizTemplate`; regex `:53-58`; `shuffleArray` `:275`; `normalizeAnswer` `:49` |
| `images.ts` | 415 | Klasifikasi sumber gambar, baca folder hasil seret, normalisasi ke Data URL + pengecilan, pencocokan nama berkas ke soal | `classifySource` `:49`, `splitSelection` `:79`, `collectFromDataTransfer` `:165`, `normalizeImage` `:300`, `attachLocalImages` `:345` |
| `storage.ts` | 322 | Satu slot sesi di `localStorage` + slot tema + slot gerak; validasi payload saat dibaca | `saveSession` `:180`, `loadSession` `:211`, `loadTheme` `:270`, `loadMotion` `:291`, guard `storageAvailable` `:50` |
| `audio.ts` | 90 | 7 isyarat suara dari osilator WebAudio; tanpa berkas audio | `getAudioContext` `:6`, `playTone` `:20`, ekspor `:49-90` |
| `pastebin.ts` | 138 | Normalisasi tautan Pastebin → URL raw, pengambilan lewat pembaca CORS, penjaga "ini benar template, bukan halaman 404" | `pastebinRawUrl` `:54`, `looksLikeQuizTemplate` `:85`, `fetchPastebinText` `:96` |
| `soal-prompt.ts` | 890 | Prompt AI siap pakai + URL ChatGPT terisi + clipboard dengan fallback | `CHATGPT_URL` `:17`, `SOAL_PROMPT` `:19`, `MAX_PREFILL_URL` `:851`, `chatGptPrefillUrl` `:854`, `copyText` `:868` |
| `types.ts` | 91 | Kontrak data: `Question`, `Quiz`, `QuizConfig`, `PresentationState`, `AppScreen`, `ParseResult` | `src/types.ts:1-91` |
| `demo.ts` | 199 | Kuis contoh 23 soal IPA (22 pilihan ganda + isian singkat campuran) + pembuat teks template | `demoQuiz` `:3`, `originalQuestions` `:5`, `getDemoTemplate` `:179` |
| `icons.tsx` | 189 | 18 ikon SVG inline, tanpa pustaka ikon | `src/icons.tsx:37-189` |
| `main.tsx` | 22 | Root React + impor font Latin yang dibundel | `src/main.tsx:7-13`, `:18` |
| `index.css` | 57 | Reset, tinggi penuh, `color-scheme`, fokus, seleksi | `src/index.css:1-57` |

### 2.2 Komponen di dalam `App.tsx`

| Komponen | Baris | Fungsi | Bukti |
| --- | --- | --- | --- |
| `QuizPreview` | 130-258 | Pratinjau soal langkah-demi-langkah, termasuk "Lihat Jawaban"; read-only, tidak menyentuh state kuis | `src/App.tsx:130`, catatan read-only `:124-129` |
| `AnswerKeySheet` | 264-329 | Lembar kunci jawaban cetak (portal ke `body`), tanggal `id-ID` | `src/App.tsx:264` |
| `QuestionFigure` | 347-399 | Panggung gambar soal; slot kosong ditampilkan sebagai "belum dipasang" + tombol zoom | `src/App.tsx:347`, fallback `:387` |
| `MediaPanel` | 422-533 | Panel modal untuk memasang/melepas gambar per slot, melaporkan gambar gagal | `src/App.tsx:422` |
| `TimerSetting` | 544-589 | Kontrol durasi + preset | `src/App.tsx:544`, preset `:69-70` |

### 2.3 Pembagian tanggung jawab (terkonfirmasi dari kode)

- Parsing **tidak** menyentuh React dan tidak melempar: `parseQuizTemplate` selalu mengembalikan
  `{success, quiz?, error?, errorQuestion?}` (`src/parser.ts:88`, `:251-272`).
- Penyimpanan **tidak** mempercayai isi `localStorage`: setiap soal divalidasi (`src/storage.ts:63`),
  setiap kunci config di-whitelist satu per satu (`pickConfig` `:123`).
- Gambar lokal disimpan **sebagai Data URL di dalam sesi**, sehingga tidak butuh server
  (`src/images.ts:9-11`, `src/storage.ts:158-173`).

---

## 3. Dependensi penting

### 3.1 Dependensi runtime (`package.json:14-18`)

| Paket | Versi diminta | Versi terpasang | Peran | Bukti |
| --- | --- | --- | --- | --- |
| `react` | `^19.2.8` | 19.2.8 | Render UI | `package.json:16`; `node_modules/react/package.json` |
| `react-dom` | `^19.2.8` | 19.2.8 | Root + `createPortal` untuk kunci jawaban | `package.json:17`; `src/App.tsx:2`, `:684` |
| `@fontsource/plus-jakarta-sans` | `^5.3.0` | — | Font UI, subset Latin, dibundel (bukan CDN) | `package.json:15`; `src/main.tsx:7-11` |
| `@fontsource/space-mono` | `^5.3.0` | — | Font angka/mono untuk timer | `package.json:14`; `src/main.tsx:12-13` |

### 3.2 Dependensi build/dev (`package.json:19-26`)

| Paket | Versi diminta | Terpasang | Peran |
| --- | --- | --- | --- |
| `vite` | `^8.2.0` | 8.2.2 | Dev server + build |
| `@vitejs/plugin-react` | `^6.0.4` | — | JSX/Fast Refresh |
| `typescript` | `~6.0.2` | 6.0.3 | `tsc -b` di `npm run build` |
| `oxlint` | `^1.75.0` | — | `npm run lint` |
| `@types/react`, `@types/react-dom`, `@types/node` | — | — | Tipe |

Catatan versi: `typescript ~6.0.2` terkunci ke minor (tilde), sedangkan yang lain memakai caret
(`package.json:19-26`).

### 3.3 Dependensi eksternal saat berjalan (bukan paket npm)

Ini yang benar-benar menghubungi jaringan. Terkonfirmasi dari kode, bukan asumsi:

| Layanan | Dipakai di | Kapan | Catatan |
| --- | --- | --- | --- |
| `https://r.jina.ai/` | `src/pastebin.ts:41` (`READER_PREFIX`) | Hanya saat guru memakai tab "Tautan" | Pembaca pihak ketiga, dipilih karena pastebin.com tidak mengirim header CORS; alasan dan hasil uji dicatat di `src/pastebin.ts:1-27` |
| `https://pastebin.com/raw/<id>` | `src/pastebin.ts:76` | Tidak di-`fetch` langsung; hanya jadi target pembaca | `fetch` di `:101` selalu ke `READER_PREFIX` |
| `https://chatgpt.com/` | `src/soal-prompt.ts:17` | Hanya saat tombol "Buat soal" ditekan | Dibuka dengan `window.open(..., 'noopener,noreferrer')`, `src/App.tsx:1550` |
| Gambar `http(s)` yang ditulis guru | `src/images.ts:42-53` | Saat soal bergambar online ditampilkan | Sumber non-http (`javascript:`, `file:`, `data:`) ditolak sebagai `invalid` (`:47-53`) |

**Tidak ada** analitik, telemetri, CDN font, atau SDK pihak ketiga lain di sumber. Font dibundel
lokal (`src/main.tsx:7-13`) dan berkas hasil build memang memuat 16 berkas `.woff/.woff2`
(`dist/assets/`).

### 3.4 API peramban yang menjadi ketergantungan fungsional

| API | Untuk | Bukti |
| --- | --- | --- |
| `localStorage` | Sesi, tema, gerak | `src/storage.ts:10,26,33` |
| `AudioContext` | Semua bunyi | `src/audio.ts:4-14` |
| `canvas.toBlob` + `createImageBitmap` | Pengecilan gambar | `src/images.ts:211-243` |
| `FileReader` | File → Data URL | `src/images.ts:245-252` |
| `FileSystemEntry` (`webkitGetAsEntry`) | Seret satu folder | `src/images.ts:101-176` |
| Fullscreen API | Presentasi | `src/App.tsx:979`, `:1173` |
| `navigator.clipboard` + `execCommand` fallback | Salin prompt | `src/soal-prompt.ts:868-889` |
| `window.print` + `@media print` | Kunci jawaban cetak | `src/App.tsx:1476`, `src/App.css:2976+` |

---

## 4. Entry point

### 4.1 Entry point teknis

| # | Titik masuk | Bukti | Keterangan |
| --- | --- | --- | --- |
| 1 | `index.html` | `index.html:1-30` | Satu-satunya dokumen; `lang="id"`, judul "QuizBoard - Papan Kuis Kelas" |
| 2 | Skrip inline pra-paint | `index.html:10-23` | Membaca `quizboard.theme.v1` dan `quizboard.motion.v1` sebelum render, mencegah kedip putih; di-`try/catch` agar mode privat tidak merusak aplikasi |
| 3 | `src/main.tsx` | `index.html:28` → `src/main.tsx:18` | `createRoot(...).render(<StrictMode><App/></StrictMode>)` |
| 4 | `function App()` | `src/App.tsx:591` | Akar state; layar awal `'import'` (`:593`) |
| 5 | `npm run dev` / `npm run build` | `package.json:7-8` | Dev di port 5173 (`vite.config.ts:8-9`); build `tsc -b && vite build` |
| 6 | `run.bat` | `run.bat:1-…` | Menjalankan `preview` (4173) bila `dist\index.html` ada, jika tidak `dev` (5173) |

### 4.2 Entry point dari sisi pengguna (jalur masuk soal)

Semua bermuara ke satu fungsi, `handleImport` (`src/App.tsx:693`), atau ke `importFromText`
(`:752`):

| Jalur | Pemicu | Bukti |
| --- | --- | --- |
| Unggah berkas `.txt` (+ gambar) | `<input type=file>` → `handleFileInput` | `src/App.tsx:856-871` |
| Seret & lepas (termasuk folder) | `handleDrop` → `collectFromDataTransfer` | `src/App.tsx:838-852`; `src/images.ts:165` |
| Tempel teks | tombol "Tempel teks" → `importPastedText` | `src/App.tsx:775-780` |
| Tautan Pastebin | `importFromLink` → `fetchPastebinText` | `src/App.tsx:790-836` |
| Coba demo | `loadDemo` | `src/App.tsx:929-937`; data `src/demo.ts:3` |
| Lanjutkan sesi tersimpan | kartu "Lanjutkan kuis terakhir" → `resumeSavedSession` | `src/App.tsx:1424`; pemuatan awal `:646` |
| Pasang gambar menyusul | `MediaPanel` → `handleMediaFileInput` | `src/App.tsx:873-917` |

### 4.3 Entry point peristiwa saat presentasi

| Peristiwa | Efek | Bukti |
| --- | --- | --- |
| Keydown global | `f` fullscreen, `g` zoom gambar, `Esc` keluar, `Space`/`P`/`Enter` jeda, `N` soal berikutnya | `src/App.tsx:1240-1322` |
| Keydown pratinjau | `←/→/↑/↓` pindah, `J` jawaban, `Esc` tutup | `src/App.tsx:1327-1358` |
| `fullscreenchange` | Sinkronkan `isFullscreen` | `src/App.tsx:1375-1378` |
| Interval 250 ms | Hitung sisa waktu dari `endTimeRef` (jam dinding) | `src/App.tsx:1041-1113` |
| Perubahan `quiz`/`config` | Simpan sesi dengan jeda 500 ms | `src/App.tsx:1405-1422` |

---

## 5. Fitur yang tersedia

Semua baris di bawah adalah fitur yang **ada di kode**, dengan lokasi bukti.

### 5.1 Impor & penyiapan

| Fitur | Bukti |
| --- | --- |
| Template `.txt` dengan `Title:`, soal bernomor, opsi `A-D`, `Answer:` | `src/parser.ts:4-46` (spesifikasi), regex `:53-58` |
| Dua tipe soal: pilihan ganda (4 opsi) dan isian singkat (banyak jawaban diterima, dipisah `\|`) | `src/parser.ts:126-141`, `:196-247`; tipe `src/types.ts:26-35` |
| Baris komentar `#` diabaikan | `src/parser.ts:58`, `:90-91` |
| Nomor soal boleh bolong; baris tak dikenal dilewati | `src/parser.ts:45`, loop `:104-107` |
| Galat per soal dengan nomor soal | `ParseResult.errorQuestion` `src/types.ts:86-91`; contoh `src/parser.ts:243-246` |
| Gambar per soal, maksimal 3, `Image:`/`Gambar:`, alt setelah `\|` | `src/parser.ts:38-41`, `src/images.ts:19` |
| Gambar online (URL) atau lokal (nama berkas, dicocokkan tanpa peduli huruf besar/kecil & folder) | `src/images.ts:55-62`, `:345-392` |
| Gambar lokal belum dipasang bukan galat; daftar kekurangan muncul di layar Siap | `src/parser.ts:42-43`, `src/images.ts:327-333` |
| Seret satu folder: baca rekursif sampai 4 tingkat, `readEntries` diulang sampai habis | `src/images.ts:126-159` |
| Batas impor: 40 gambar, 25 MB/berkas | `src/images.ts:22-25` |
| Pengecilan otomatis ke sisi terpanjang 1.600 px, WebP lalu PNG; berkas ≤400 KB dipakai apa adanya (GIF animasi tetap hidup) | `src/images.ts:28-30`, `:259-297` |
| Laporan berkas yang dikecilkan dan yang dilewati | `src/images.ts:319-325`; `src/App.tsx:725-735` |
| Unduh template contoh | `src/App.tsx:1480-1539` |
| Impor dari Pastebin lewat `r.jina.ai`, timeout 15 s, tolak halaman 404 yang menyamar `200` | `src/pastebin.ts:41-46`, `:85-93`, `:96-137` |
| Tombol "Buat soal dengan AI": buka ChatGPT terisi prompt, salin ke clipboard, pindah ke tab tempel | `src/App.tsx:1548-1567`; prompt `src/soal-prompt.ts:19` |

### 5.2 Penyiapan sebelum tampil

| Fitur | Bukti |
| --- | --- |
| Dua mode: "Penilaian harian" dan "Latihan di kelas" | `src/types.ts:45`; kartu mode `src/App.tsx:1924-1944` |
| Timer terpisah untuk pilihan ganda dan isian singkat | `src/types.ts:62-63`; `durationForQuestion` `src/App.tsx:77-79` |
| Preset timer + batas 5–300 detik | `src/App.tsx:67-74` |
| Acak urutan soal dan acak pilihan (indeks jawaban dihitung ulang dari teks opsi) | `src/App.tsx:949-970` |
| Tema terang/gelap, tersimpan per perangkat | `src/App.tsx:1387-1392`; `src/storage.ts:26-33`; kartu `src/App.tsx:1950-1968` |
| "Gerak tenang" (pengganti prefers-reduced-motion manual) | `src/App.tsx:1394-1397`; `src/App.css:2961-2974` |
| Bunyi: master on/off, volume, dan 4 sakelar terpisah (pergantian, peringatan, waktu habis, selesai) | `src/types.ts:66-71`; UI `src/App.tsx:2050-2115` |
| Pratinjau langkah-demi-langkah + lihat jawaban | `src/App.tsx:130-258` |
| Cetak kunci jawaban (portal + `@media print`) | `src/App.tsx:1474-1477`, `:264-329` |
| Sesi satu slot: kuis, config, posisi soal, status sedang presentasi | `src/storage.ts:37-46`, `:180-255` |
| Sesi mengecil sendiri bila kuota penuh (buang Data URL gambar lokal, nama berkas tetap) | `src/storage.ts:158-209` |
| Mode privat/kuota penuh tidak mematikan aplikasi | `src/storage.ts:50-61` |

### 5.3 Presentasi

| Fitur | Bukti |
| --- | --- |
| Satu soal per layar, layar penuh otomatis saat mulai | `src/App.tsx:978-984` |
| Hitung mundur 3 detik sebelum soal pertama | `src/App.tsx:1008-1032` |
| Timer berbasis jam dinding (tetap benar saat tab tersembunyi), tick 250 ms | `src/App.tsx:1041-1113` |
| Peringatan 10 detik + bunyi tiap detik, kritis 5 detik | `src/App.tsx:1049-1075` |
| Perbedaan mode saat waktu habis: harian → overlay "Waktu habis" lalu soal berikutnya; latihan → langsung jawaban lalu lanjut | `src/App.tsx:1083-1110` |
| Overlay transisi "Soal berikutnya" 750 ms | `src/App.tsx:64`, `:2349` |
| Jeda/lanjut, lewati soal, tampilkan jawaban manual (mode latihan) | `src/App.tsx:1141-1171`; `isAnswerRevealed` `src/App.tsx:2222` |
| Bar kontrol guru: jeda, berikutnya, jawaban, kunci, mode, bisu, fullscreen, keluar | `src/App.tsx:2384-2439` |
| Kunci jawaban dalam panel + versi cetak | `src/App.tsx:2488-2520`, `:264` |
| Zoom gambar soal (`G` atau klik) | `src/App.tsx:2452-2460`; `src/App.tsx:1268-1277` |
| Dialog keluar dengan fokus terkelola & `Esc` berlapis | `src/App.tsx:1231-1237`, `:1247-1268` |
| Layar selesai + maskot, ulangi atau keluar | `src/App.tsx:2538-2566` |
| Latar jawaban benar/salah dianimasikan, opsi panjang diturunkan ukurannya (>5 kata) | `src/App.tsx:85-89`, `:2303-2308` |

### 5.4 Aksesibilitas & responsif (yang terbukti ada di kode)

| Fitur | Bukti |
| --- | --- |
| `role="dialog"`, `aria-modal`, `aria-label` pada overlay | `src/App.tsx:160` (pratinjau), `:2455` (zoom), `:2467` (dialog keluar), `:2488` (kunci jawaban) |
| Fokus dipindah ke dialog saat dibuka, dikembalikan ke pembuka saat ditutup | `src/App.tsx:1231-1237` |
| `:focus-visible` global 3 px | `src/index.css:48-52` |
| Timer dibacakan lewat `aria-label` | `src/App.tsx:2255` |
| Blok responsif, ponsel lanskap, scrollbar, animasi | `src/App.css:2355`, `:2461`, `:2556`, `:2574` |
| Reduced motion sistem + sakelar manual | `src/App.css:2941-2974` |
| Lembar cetak selalu tinta di atas kertas putih, termasuk saat tema gelap | `src/App.css:2976+` |

---

## 6. Fakta terkonfirmasi vs asumsi

### 6.1 Terkonfirmasi (dibaca langsung di kode/artefak)

1. Aplikasi web statis React 19 + TypeScript + Vite, tanpa backend, tanpa router, tanpa tes.
2. Seluruh state ada di satu komponen `App` di `src/App.tsx`.
3. Tidak ada data siswa dan tidak ada penilaian jawaban; guru menilai lisan/buku
   (`README.md:6-8`, dan tidak ada field siswa di `src/types.ts`).
4. Satu-satunya permintaan jaringan yang ditulis kode: `r.jina.ai`, dan pembukaan tab
   `chatgpt.com` (`src/pastebin.ts:101`, `src/App.tsx:1550`).
5. Gambar lokal menjadi Data URL di dalam `localStorage`, dibatasi 3 MB per sesi
   (`src/images.ts:259-297`, `src/storage.ts:18`).
6. Build `dist/` ada dan berisi kode yang sama dengan sumber (penanda string cocok).
7. Artefak `dist` yang dianalisis REA: SHA-256 `838d1042…0db66`, 2 berkas teks, 281.985 byte.

### 6.2 Asumsi (belum dibuktikan)

1. **"Berjalan tanpa internet."** Kode tidak memanggil jaringan saat impor berkas lokal, tetapi
   saya tidak menjalankannya dengan jaringan dimatikan. Yang bisa dipastikan hanya: font dibundel,
   audio disintesis, tidak ada CDN di sumber.
2. **"Bunyi terdengar di kelas."** `AudioContext` hanya diinisialisasi pada interaksi pengguna
   (`src/App.tsx:942-945`), yang memang pola yang benar, tetapi perangkat/autoplay tidak diuji.
3. **"Fullscreen berhasil."** Panggilan dibungkus `try/catch` kosong (`src/App.tsx:979-983`,
   `:1167-1178`); kegagalan tidak dilaporkan ke UI. Perilaku nyata tidak diuji.
4. **"Pembaca `r.jina.ai` masih hidup dan masih mengembalikan teks mentah."** Klaim ini berasal dari
   komentar hasil uji 29 September 2026 (`src/pastebin.ts:1-27`), bukan dari uji saya; dependensi
   pihak ketiga bisa berubah tanpa perubahan kode.
5. **Kualitas pengecilan gambar** (WebP 0.9) tidak diukur; hanya alurnya yang terbaca.
6. **`dist/` adalah build dari sumber saat ini.** String penanda cocok, tetapi saya tidak
   membandingkan hash per-fungsi; `dist` bertanggal 11 Nov, beberapa berkas sumber juga 11 Nov.
7. **Jumlah soal demo 23** dihitung dari `id:` di `demo.ts`; tidak dijalankan untuk memastikan
   semuanya lolos parser.

### 6.3 Temuan yang bertentangan dengan dokumentasi repo

| Klaim dokumen | Kenyataan di kode | Bukti |
| --- | --- | --- |
| `README.md:33-34`: "font (Outfit, Plus Jakarta Sans, Space Mono) diambil dari Google Fonts" | Font dibundel lewat `@fontsource`, tidak ada permintaan ke Google Fonts; "Outfit" tidak dipakai di mana pun | `src/main.tsx:7-13`; `package.json:14-15`; `src/index.css:30` |
| `README.md:34`: "GIF maskot dimuat dari aplikasi itu sendiri" | Benar, tetapi hanya satu GIF (`/mascot.gif`) dan hanya di layar selesai | `src/App.tsx:57`, `:2539` |

Ini saya catat sebagai temuan, bukan saya perbaiki, sesuai permintaan untuk tidak mengubah apa pun.

---

## 7. Yang tidak dilakukan

- Tidak ada berkas sumber yang disunting; `reverse.md` ini satu-satunya berkas baru.
- Tidak ada `npm run build`, `npm run dev`, `npm run lint`, atau tes apa pun yang dijalankan.
- Tidak ada MCP/REA yang mengeksekusi bundle: analisis JavaScript dibatalkan oleh server, dan
  hasilnya dilaporkan apa adanya (bagian 0).
- Tidak ada rekonstruksi, refactor, atau saran implementasi di dokumen ini.
