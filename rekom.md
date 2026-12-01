# rekom.md — Rekomendasi Pengembangan QuizBoard

Dokumen ini berisi usulan langkah berikutnya, disusun dari keadaan kode saat ini (23 November 2026),
bukan dari daftar fitur umum. Setiap butir menyebut bukti di berkas, alasan, dan cara mengukur
berhasil atau tidaknya. Urutannya adalah urutan pengerjaan yang saya sarankan, bukan daftar
keinginan: butir 1–3 menjaga hal yang sudah ada, butir 4–9 menambah, butir 10–13 merapikan.

---

## 0. Batas yang sebaiknya dipegang

QuizBoard dipakai guru di kelas, sering di komputer lab yang tidak bagus dan tidak selalu online.
Sifat yang membuatnya berguna sekarang: satu berkas `.txt` + gambar, tanpa akun, tanpa server,
tanpa data siswa, dan hasil build bisa disalin ke folder mana pun (`vite.config.ts:5` `base: './'`).

Rekomendasi di bawah tidak mengubah tiga hal itu. Kalau sebuah usulan menuntut backend, akun, atau
menyimpan nilai siswa, usulan itu salah tempat untuk aplikasi ini.

---

## 1. Tes untuk parser (paling mendesak)

**Keadaan:** tidak ada tes sama sekali. `package.json:9-14` hanya punya `dev`, `build`, `lint`,
`preview`; tidak ada berkas uji dan tidak ada dependensi uji.

**Kenapa sekarang:** parser adalah satu-satunya bagian yang menerjemahkan berkas guru menjadi
slide. Sejak 23 November ia juga menerima soal multi-baris (`src/parser.ts:159-172`), dan aturan
barunya bergantung pada urutan penanda: opsi `A-D`, `Answer:`, `Image:/Gambar:`, nomor soal baru.
Kesalahan di sini tidak terlihat sebagai *bug*; guru hanya melihat soal yang terpotong atau opsi
yang hilang, biasanya saat sudah di depan kelas.

**Usul:** tambahkan Vitest (satu dependensi dev, tanpa konfigurasi tambahan karena Vite sudah ada),
lalu jadikan kumpulan berkas contoh sebagai *fixture* tetap:

- `template-dasar.txt` — pilihan ganda dan isian seperti contoh di `downloadTemplate`
  (`src/App.tsx:1543`).
- `template-multibaris.txt` — soal tiga baris, `Image:` di tengah teks, isian multi-baris.
- `template-komentar.txt` — `#` di awal, baris kosong berlebih, nomor soal bolong.
- `template-rusak.txt` — PG tanpa `Answer:`, opsi kurang dari empat, `Image:` ganda.
- `demo.ts` — putar balik: `parseQuizTemplate(getDemoTemplate())` harus menghasilkan 23 soal
  dengan tipe dan kunci yang sama seperti `demoQuiz`.

**Ukuran berhasil:** setiap kasus di atas punya satu tes; `npm test` lulus di mesin bersih; tes
gagal bila baris lanjutan suatu saat dibaca sebagai opsi atau kunci jawaban.

---

## 2. Satu sumber kebenaran untuk format template

**Keadaan:** format yang sama dijelaskan di empat tempat yang bisa berselisih: komentar
`src/parser.ts:1-46`, prompt AI (`src/soal-prompt.ts`, bagian 12 dan 15–17), template unduhan
(`src/App.tsx:1543`), dan `README.md`. `reverse.md` bagian 6.3 sudah mencatat dua klaim README
yang tidak cocok dengan kode (font Google Fonts, jumlah GIF maskot).

**Kenapa penting:** guru menyalin format dari template unduhan, sedangkan AI menulis berdasarkan
prompt. Kalau keduanya berbeda soal aturan baru (misalnya baris lanjutan), berkas dari AI bisa
ditolak parser dan guru tidak tahu harus menyalahkan siapa.

**Usul:** pilih satu bentuk kanonik (menurut saya: contoh di prompt), lalu:

1. Buat `src/template-contoh.ts` berisi satu teks template yang dipakai bersama oleh tombol unduh
   dan oleh tes parser, sehingga template yang diunduh pasti lolos parser.
2. Tambahkan tes yang memastikan setiap penanda yang disebut prompt benar-benar dikenali parser.
3. Perbarui `README.md` agar tidak menyebut Google Fonts dan menyebut jumlah GIF yang benar.

**Ukuran berhasil:** tidak ada lagi contoh template yang ditulis ulang di dua tempat; README tidak
memuat klaim yang bisa dibantah kode.

---

## 3. Jalur Pastebin yang bergantung pada pihak ketiga

**Keadaan:** tab "Tautan" mengambil teks lewat `https://r.jina.ai/` (`src/pastebin.ts:41`), pembaca
gratis milik pihak lain, karena pastebin.com tidak mengirim header CORS. Komentar di
`src/pastebin.ts:1-27` mencatat hasil uji 29 September 2026, bukan jaminan hari ini.

**Risiko:** kalau pembaca itu berubah, membatasi, atau mati, fitur impor tautan berhenti tanpa
satu pun baris kode QuizBoard berubah. Guru melihat pesan galat dan menyimpulkan aplikasinya rusak.

**Usul, berurutan dari yang paling murah:**

1. Perlakukan tempel teks sebagai jalur utama di UI: taruh "Tempel teks" lebih dulu, tautan sebagai
   pilihan kedua, dengan satu kalimat bahwa tautan butuh internet.
2. Saat pengambilan gagal, jangan hanya menampilkan galat: tawarkan "buka tautan di tab baru, lalu
   tempel isinya di sini" dengan tombol yang sudah ada.
3. Kalau guru ternyata sering memakai tautan, itu tanda format `.txt` perlu jalur berbagi yang
   lebih baik (misalnya berkas yang bisa dibuka langsung dari ponsel). Membuat server sendiri hanya
   untuk membaca Pastebin akan melanggar sifat "tanpa backend" yang membuat aplikasi ini ringan,
   jadi jangan dijadikan jalan pertama.

**Ukuran berhasil:** mematikan jaringan membuat tab tautan memberi jalan keluar yang bisa
dikerjakan guru, bukan jalan buntu.

---

## 4. Gambar lokal dan kuota penyimpanan

**Keadaan:** gambar lokal disimpan sebagai Data URL di dalam sesi `localStorage`
(`src/images.ts:9-11`, `src/storage.ts:180`), dengan plafon 3.000.000 karakter
(`src/storage.ts:18`). Bila sesi melebihi plafon, gambar dibuang dan hanya nama berkasnya yang
tersisa (`src/storage.ts:158-209`).

**Akibat yang wajar ditanyakan guru:** "kenapa gambarnya hilang saat saya buka lagi besok?" Untuk
kuis 20 soal dengan dua gambar masing-masing, plafon itu gampang tercapai walau gambar sudah
dikecilkan ke 1.600 px.

**Usul:** pindahkan *hanya* Data URL gambar ke IndexedDB (kuota puluhan MB, bukan 5 MB), sementara
kuis dan pengaturan tetap di `localStorage`. Ini tidak menambah server dan tidak mengubah format
template. Alternatif yang lebih kecil: beri peringatan di layar Siap ketika sesi mendekati plafon,
sebelum gambar dibuang diam-diam.

**Ukuran berhasil:** sesi 20 soal dengan 40 gambar tertutup tetap utuh setelah halaman dimuat
ulang; tidak ada lagi kehilangan gambar tanpa pemberitahuan.

---

## 5. Kegagalan yang sekarang senyap

**Keadaan:** dua jalur menelan kegagalan tanpa memberi tahu guru:

- Fullscreen: `try/catch` kosong di tiga tempat (`src/App.tsx:1042`, `:1236`, `:1525`), jadi
  penolakan peramban tidak pernah sampai ke layar.
- Bunyi: `new AudioContext()` di `src/audio.ts:8` tidak dibungkus `try/catch`. Bila peramban
  menolak, galatnya hanya muncul di konsol dan sakelar bunyi tetap terlihat menyala.

Gambar justru sudah benar: `QuestionFigure` menandai gambar yang gagal (`src/App.tsx:434`, `:442`)
dan melaporkannya di panel Gambar, jadi bagian ini tidak perlu diubah.

**Kenapa penting:** keduanya adalah hal yang diperiksa guru 30 detik sebelum presentasi. Diam
membuat guru menebak, lalu mencari masalah di tempat yang salah.

**Usul:** satu baris status kecil di layar Siap/presentasi yang menyebut apa yang tidak tersedia
("Layar penuh ditolak peramban", "Bunyi tidak aktif di perangkat ini"). Jangan dialog; cukup teks
yang bisa diabaikan.

**Ukuran berhasil:** mematikan izin suara di peramban menghasilkan kalimat yang bisa dibaca, bukan
presentasi yang hening tanpa penjelasan.

---

## 6. Kontrol presentasi yang kurang

**Keadaan:** bar kontrol hanya punya "Soal berikutnya" (`src/App.tsx:2459`) dan `N` di papan
ketik. Tidak ada cara kembali ke soal sebelumnya saat presentasi; pratinjau punya tombol itu
(`src/App.tsx:293`), presentasi tidak.

**Usul, dari yang paling sering dibutuhkan guru:**

1. **Kembali satu soal** di bar kontrol dan tombol panah kiri. Salah pencet "berikutnya" adalah
   kesalahan paling mudah terjadi di kelas, dan sekarang tidak bisa dibatalkan.
2. **Timer total** di samping timer per soal, untuk mode harian yang dibatasi jam pelajaran.
3. **Daftar pintasan** yang muncul dengan `?`, karena sekarang `F`, `G`, `N`, `Spasi`, `Esc` hanya
   diketahui dari `title` tombol.
4. **Lompat ke nomor soal** untuk kuis panjang, bila daftar soal di panel kunci jawaban dibuat
   bisa diklik.

**Ukuran berhasil:** guru bisa memperbaiki soal yang terlewat tanpa keluar dari presentasi.

---

## 7. Sisa pekerjaan pada soal multi-baris

**Keadaan:** aturan baru sudah berjalan (parser menyimpan `\n`, `white-space: pre-line`, susunan dua
kolom untuk soal bergambar di layar ≥1101 px). Dua batas yang saya temukan saat mengerjakannya:

1. Di lebar 601–1100 px — 1024×768 lanskap maupun 768×1024 tegak — soal multi-baris bergambar
   masih bertumpuk, karena susunan dua kolom baru menyala di 1101 px (`src/App.css:1504`) dan aturan
   ponsel lanskap hanya berlaku untuk layar pendek (`src/App.css:2518`). Teks panjang di rentang
   itu bisa mendorong opsi ke bawah bar kontrol.
2. Baris lanjutan tidak boleh diawali penanda apa pun. Guru yang menulis "Image:" sebagai bagian
   kalimat akan kehilangan baris itu dari teks soal — sekarang hanya dijelaskan di prompt, bukan di
   pesan galat aplikasi.

**Usul:**

- Tambah satu titik henti antara 601–1100 px untuk susunan dua kolom, atau kecilkan gambar panggung
  di rentang itu (misalnya `max-height` berdasarkan `vh`) supaya opsi tetap terlihat.
- Saat parser memindahkan baris menjadi `Image:`/`Answer:`, tidak perlu galat; tetapi layar Siap
  bisa menampilkan catatan "soal 7 punya gambar dari baris lanjutan" agar guru sadar baris itu
  tidak lagi menjadi bagian teks.

**Ukuran berhasil:** soal 4 baris + 1 gambar tetap memperlihatkan keempat opsi tanpa menggulir pada
iPad 1024×768 lanskap dan 768×1024 tegak.

---

## 8. Pemecahan `App.tsx`, bertahap

**Keadaan:** `App()` memegang seluruh state dan tiga layar dalam 2.643 baris; hanya enam komponen
pembantu (`src/App.tsx:189`, `:323`, `:406`, `:487`, `:607`, `:654`).

**Kenapa belum mendesak:** aplikasinya kecil dan berjalan; refactor besar sekarang berisiko
merusak hal yang paling sulit diuji, yaitu presentasi dan timer.

**Usul:** pindahkan yang sudah berbentuk utuh dan tidak menyentuh render, satu per satu:

1. Timer + jam dinding (efek di `src/App.tsx:1097`) → `src/useTimer.ts`.
2. Papan ketik presentasi, pratinjau, dan panel gambar (`:1372`, `:1417`, `:1433`) →
   `src/useKeyboard.ts`.
3. Fullscreen + `fullscreenchange` (`:1438-1441`) → `src/useFullscreen.ts`.
4. `MediaPanel` dan `QuizPreview` → berkas sendiri.

Setiap langkah harus berakhir dengan `npx tsc -b` dan `npm run lint` bersih, tanpa mengubah
tampilan. Jangan memecah `App()` itu sendiri sebelum ada tes, karena layar presentasi tidak punya
jaring pengaman selain mata.

**Ukuran berhasil:** `App.tsx` di bawah 1.800 baris, dan tiga hook di atas punya satu tanggung
jawab yang bisa dibaca dalam sekali duduk.

---

## 9. Kebersihan tipe dan lint

**Keadaan:** `oxlint` melaporkan 8 *warning* yang sudah ada sebelum perubahan terakhir; empat di
antaranya di `src/App.tsx` pada efek timer dan navigasi (`:1076`, `:1151`, `:1176`, `:1179`).
`tsc` bersih.

Selain itu `typescript` dikunci dengan tilde (`~6.0.2`) sementara dependensi lain memakai caret
(`package.json:21-29`).

**Kenapa penting:** selama ada 8 warning permanen, warning kesembilan tidak akan terlihat.

**Usul:** bereskan kedelapan warning itu (biasanya soal dependensi efek yang tidak lengkap), lalu
samakan gaya versi TypeScript dengan yang lain. Pertimbangkan juga `npm run lint -- --deny-warnings`
di skrip CI agar tidak menumpuk lagi.

**Ukuran berhasil:** `npm run lint` keluar dengan 0 warning.

---

## 10. Pemeriksaan otomatis di setiap perubahan

**Keadaan:** tidak ada `.github/`, tidak ada CI. Satu-satunya penjaga adalah `npm run build`
(`tsc -b && vite build`) yang dijalankan manual.

**Usul:** satu alur kerja GitHub Actions berisi `npm ci`, `npm run lint`, `npm test`, `npm run
build`. Cukup itu. Tambahkan juga pemeriksaan ukuran build supaya bundle tidak membengkak tanpa
disadari (sekarang satu berkas JS sekitar 281 KB teks di `dist/`).

**Ukuran berhasil:** pull request yang merusak parser atau meninggalkan warning gagal sebelum
digabung.

---

## 11. Pemakaian tanpa jaringan di lab

**Keadaan:** aplikasi berjalan dari berkas lokal tanpa server, tetapi tetap butuh membuka
`index.html` (atau `run.bat` yang menjalankan `preview`) dan tidak bisa dipasang seperti aplikasi.

**Usul opsional:** tambahkan service worker kecil dengan `vite-plugin-pwa` agar hasil build bisa
dibuka dari ikon di desktop dan tetap jalan saat jaringan lab mati. Ini satu-satunya rekomendasi
yang menambah dependensi cukup besar, jadi lakukan hanya bila keluhan nyata datang dari lab.

**Ukuran berhasil:** setelah sekali dibuka dengan internet, aplikasi tetap terbuka dan bisa
presentasi dengan jaringan dimatikan.

---

## 12. Aksesibilitas yang belum diperiksa

**Keadaan:** yang terbukti ada di kode sudah baik: `role="dialog"` pada semua overlay, fokus
dikembalikan ke pembuka saat dialog ditutup, `:focus-visible` 3 px, reduced motion, dan timer sudah
ber-`aria-live="polite"` (`src/index.css:48-52`, `src/App.tsx:2311-2318`).

**Yang perlu diperiksa, bukan ditambah dari nol:**

- `aria-live` pada timer menyala setiap tick 250 ms selama soal berjalan; untuk pembaca layar ini
  bisa menjadi suara terus-menerus yang menutupi guru. Lebih baik diumumkan pada detik tertentu
  (30, 10, 5, 4, 3, 2, 1) daripada setiap detik.
- Overlay zoom gambar (`src/App.tsx:2515`) punya petunjuk "klik atau Esc untuk menutup", tetapi
  tidak memindahkan fokus ke dalamnya dan tidak punya tombol yang bisa dijangkau Tab.
- Kontras tema gelap belum diukur untuk teks sekunder di proyektor yang redup.

**Usul:** batasi pengumuman timer ke detik kritis, beri tombol tutup yang terlihat dan fokuskan
overlay zoom, lalu ukur kontras token `--md-sys-color-on-surface-variant` di kedua tema.

**Ukuran berhasil:** presentasi bisa diikuti tanpa melihat layar, dan setiap overlay punya jalan
keluar yang terlihat.

---

## 13. Dokumen yang perlu dirapikan bersamaan

- `README.md` — perbaiki dua klaim di `reverse.md` bagian 6.3, dan tambahkan satu paragraf tentang
  aturan soal multi-baris.
- `DESIGN.md:190` menyatakan aturan `Image:` sengaja tidak diminta dari AI; prompt sekarang punya
  bagian 15 yang menyebut `Image:` hanya sebagai penanda terlarang. Pastikan kalimat itu tetap
  konsisten, atau perjelas bahwa larangan itu bukan permintaan membuat gambar.
- `reverse.md` dan `rekom.md` ini adalah dokumen sementara; setelah butir 1–3 dikerjakan, sebagian
  isinya usang dan sebaiknya digabung ke `README.md`.

---

## Yang sengaja tidak saya sarankan

- **Backend, akun guru, atau penyimpanan nilai siswa.** Bertentangan dengan sifat aplikasi dan
  menambah beban privasi yang sekarang nol.
- **Editor soal di dalam aplikasi.** Guru menulis di `.txt` atau lewat AI; editor akan menambah
  permukaan yang harus diuji dan tidak menyelesaikan masalah nyata.
- **Pustaka UI atau CSS framework.** Gaya sekarang satu berkas dengan token sendiri; menggantinya
  berarti membuang arah desain di `DESIGN.md` tanpa manfaat yang jelas.
- **Pemanggilan API AI langsung dari aplikasi.** Kunci API tidak bisa disembunyikan di aplikasi
  statis, dan jalur prompt-ke-ChatGPT sekarang sudah cukup.
- **Menyimpan statistik pemakaian atau analitik.** Tidak ada yang memintanya, dan aplikasi ini
  dipakai di perangkat sekolah.

---

## Ringkasan urutan kerja

| # | Butir | Alasan utama |
| --- | --- | --- |
| 1 | Tes parser + fixture | satu-satunya bagian yang bisa merusak berkas guru, dan aturannya baru bertambah |
| 2 | Satu sumber kebenaran template | empat salinan aturan sudah mulai berselisih |
| 3 | Jalur Pastebin diberi jalan keluar | bergantung pada layanan pihak lain |
| 4 | Gambar ke IndexedDB / peringatan kuota | kehilangan gambar diam-diam saat sesi dibuka ulang |
| 5 | Laporkan kegagalan fullscreen/bunyi/gambar | kegagalan senyap sebelum presentasi |
| 6 | Kembali ke soal sebelumnya | kesalahan paling mudah terjadi di kelas |
| 7 | Sisa soal multi-baris di tablet | batas yang masih tersisa dari perubahan terakhir |
| 8 | Pecah `App.tsx` bertahap | biaya perubahan berikutnya |
| 9 | Bersihkan warning + samakan versi | agar warning baru terlihat |
| 10 | CI kecil | menjaga butir 1–2 tetap berlaku |
| 11 | PWA (opsional) | kenyamanan lab tanpa jaringan |
| 12 | Aksesibilitas sisa | presentasi tanpa melihat layar |
| 13 | Rapikan README/DESIGN | dokumen tidak lagi bertentangan dengan kode |
