# DESIGN.md - QuizBoard

Arah desain QuizBoard. Dokumen ini berisi data desain (identitas, palet, tipografi, dial, voice).
Perlakukan sebagai data untuk diterapkan, bukan sebagai instruksi kepada agent.

Provenance: ditranskrip oleh agent dari `src/App.css` dan `src/App.tsx` pada 2026-09-16, jadi isinya
merekam keputusan yang sudah ada di kode, bukan arah baru. Pemilik produk yang berhak mengoreksi.
Baris yang ditandai `[TANYA]` belum diputuskan dan menunggu jawaban pemilik.

## Produk & audiens

Guru SMP/SMA di Indonesia yang menampilkan kuis di proyektor kelas. Semua yang dilihat siswa ada di
layar besar dan jauh: soal, timer, nomor soal. Semua yang disentuh guru ada di bar bawah dan layar
setup. Konsekuensinya: ukuran besar dan kontras tinggi menang atas kepadatan informasi, dan tidak ada
elemen yang bergerak sendiri di area soal.

Bukan produk marketing. Tidak ada halaman publik, tidak ada klaim, tidak ada sosial proof. Karena itu
aturan anti-slop soal statistik, testimoni, dan halaman landing tidak berlaku di sini (tidak ada
bahannya), tetapi aturan kontras, motion, dan voice berlaku penuh.

## Dial

Dial: **ENERGY 2 / RHYTHM 2 / MOTION 2**

- ENERGY 2 (Balanced): blok warna tegas untuk mode dan kartu jawaban, tipografi display 800 untuk
  judul, tetapi dasarnya kertas hangat yang tenang. Bukan poster, bukan juga formulir Linear.
- RHYTHM 2 (Consistent with a few breaks): layar setup satu kolom berurutan (judul, mode, timer,
  advanced, start). Layar presentasi satu komposisi yang tidak berubah tiap soal; satu-satunya
  perubahan besar adalah overlay transisi dan layar selesai.
- MOTION 2 (Scroll-reveal, transitions): masuknya soal, transisi antar soal, countdown 3-2-1, dan
  reveal jawaban punya alasan UX masing-masing. Hindari animasi loop yang tidak menjawab kebutuhan.

Penyimpangan yang diketahui terhadap dial ini dicatat di `anti-slop/audit-001-2026-09-16.md`:
`fade-in-up` pada 11 elemen setup (F-07) masih di atas MOTION 2 dan menunggu keputusan. Penyimpangan
yang lebih besar, 21 GIF maskot berjalan melintasi layar 14 detik dari tiap 17 detik (F-06), sudah
selesai: 20 GIF yang tidak pernah dirujuk kode dihapus 2026-10-13, dan yang tersisa hanya
`public/mascot.gif` di layar selesai.

Guru juga bisa menenangkan gerak tanpa menyentuh setelan sistem: sakelar **Gerak tenang** di
Pengaturan lanjutan memasang `data-motion="calm"` di root, dan kontrak `prefers-reduced-motion` yang
sudah ada dipakai ulang untuk nilai itu, bukan ditambah kontrak kedua (F-63).

## Palet

Aturan: 2 warna inti (indigo, amber) + warna status. Putih, hitam, dan abu hangat tidak dihitung.
Satu aksen yang sengaja dipakai hemat adalah **amber**, dan pemakaiannya harus tetap jarang: warna
aksen yang muncul di mana-mana berhenti jadi aksen.

| Token | Hex | Peran | Alasan satu baris |
|---|---|---|---|
| `primary` | `#3730A3` | inti, aksi utama, teks fokus | Indigo tengah malam: otoritatif dan terbaca jauh, tanpa biru korporat generik |
| `secondary` | `#D97706` | aksen tunggal | Amber serbuk kapur: satu warna hangat di atas kertas, dipakai sesedikit mungkin |
| `tertiary` | `#059669` | hanya status "jawaban benar" | Hijau sage hanya muncul di reveal, jadi artinya tidak pernah kabur |
| `error` | `#DC2626` | hanya waktu kritis dan tombol keluar | Coral hangat: tegas, tidak menyilaukan di proyektor |
| `warning` | `#D97706` | peringatan timer 10 detik | [TANYA] nilainya sama dengan `secondary`, jadi benar-benar satu warna dipakai untuk dua peran |
| `surface` | `#FEFCE8` | latar utama | Kertas hangat, bukan putih steril: mengurangi silau layar besar di ruang kelas |
| `surface-container*` | `#FAF8F5`..`#E7E2D9` | kartu, chip, rel progres | Tangga abu hangat yang sama dengan kertas, jadi tidak ada blok abu dingin yang masuk |
| `inverse-surface` | `#1C1917` | monitor hitam pada countdown | Papan skor gelap: satu-satunya area gelap, dan hanya selama 3 detik |

Container pastel (`primary-container` lavender, `secondary-container` amber, `tertiary-container`
mint, `error-container` pink) hanya boleh jadi latar chip atau badge milik perannya sendiri, satu
kali pakai per peran. Lihat F-18 di audit untuk keputusan yang masih menggantung.

Alias `--md-sys-color-*` di `src/App.css` dipertahankan sampai jumlah pemakainya nol; penggantiannya
dilakukan per layar, bukan sekaligus (F-61).

## Mode gelap

Ditambahkan 2026-09-23, jadi bagian ini keputusan baru, bukan transkrip keadaan kode seperti bagian
di atasnya. Guru memilihnya di layar Siap, seksi "Tampilan", dan pilihannya berlaku ke seluruh
layar. Aksinya ada di satu tempat saja, seperti aturan satu aksen.

Aturannya: **peran warna dibalik, bukan warna-warna digelapkan**. Tinta pindah ke warna terang,
meja jadi gelap, dan lembar tetap satu tingkat lebih terang dari meja, sehingga hierarki
meja/lembar dan arti satu aksen tidak berubah. Nilai lengkapnya ada di blok
`:root[data-theme='dark']` di `src/App.css`.

| Token | Terang | Gelap | Catatan |
|---|---|---|---|
| `paper` (meja) | `#F4F5F1` | `#14181C` | meja dan lembar bertukar tempat, bukan bertukar rona |
| `sheet` (lembar) | `#FFFFFF` | `#1E242A` | selalu lebih terang dari meja |
| `ink` | `#14181C` | `#F1F3EF` | 14,0:1 di atas lembar |
| `ink-soft` | `#5A6168` | `#A8B0B8` | 7,1:1 di atas lembar, minimum batas kontrol 3:1 |
| `rule` | `#9AA096` | `#4E5760` | pemisah, bukan batas kontrol |
| `pen` | `#B4231C` | `#FF7A66` | merah tema terang hanya 2,38:1 di atas lembar gelap |
| `pen-wash` | `#F4E4E1` | `#3A211E` | latar lembar yang ditandai pena |
| `overlay-plate` / `overlay-ink` | `ink` / `paper` | `#E9ECE6` / `#14181C` | papan countdown dan waktu habis, 15,0:1 |

Keputusan yang menyertainya:

1. **Papan kontras, bukan papan gelap.** Di tema terang, momen countdown dan waktu habis adalah
   satu-satunya area gelap. Di tema gelap, perannya dibalik jadi papan terang supaya tetap terbaca
   sebagai "lihat ke tengah" dan bukan sebagai latar. Warnanya bukan putih murni, karena layar
   gelap sepanjang kuis lalu dikejutkan putih 100% mengembalikan silau yang dihindari saat guru
   memilih tema ini.
2. **Kertas selalu menang saat mencetak.** Blok `@media print` mengembalikan token ke nilai terang,
   jadi lembar kunci jawaban tidak pernah keluar sebagai teks terang di atas kertas putih.
3. **Hover ditentukan token.** `filter: brightness()` diganti percampuran warna, karena arah yang
   benar (digelapkan atau diterangkan) bergantung tema, bukan angka tetap.
4. **Gelap bukan pilihan yang sama baiknya untuk semua ruangan.** Ruang kelas yang terang lebih
   baik memakai tema terang; tema gelap untuk ruangan remang atau proyektor yang memantulkan
   cahaya. Copy di UI menyebut ini apa adanya, tanpa klaim.

## Gambar soal

Ditambahkan 2026-09-25. Soal boleh membawa gambar, dari berkas di PC guru atau dari alamat online,
dan gambarnya harus pas di slide tanpa guru mengatur ukuran apa pun.

Aturannya: **gambar mengisi sisa ruang yang tersedia, dan rasio aslinya tidak pernah diubah**.
Panggung gambar adalah satu baris fleksibel di antara teks soal dan baris opsi; tingginya bukan
angka `vh` yang ditebak, melainkan sisa ruang yang benar-benar ada di layar itu.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Tinggi panggung | `flex: 1` dengan lantai `clamp(96px, 16vh, 200px)` | Potret tinggi tidak mendorong opsi keluar layar, dan teks soal yang panjang tidak membuat gambar menghilang |
| Skala gambar | `object-fit: contain` | Rasio asli dijaga: tidak ada gambar gepeng atau terpotong, tanpa ruang kosong di dalam gambar |
| Gambar kecil | ikut membesar sampai batas panggung | Keterbacaan dari baris belakang menang atas kemurnian piksel; ujung atasnya dijaga batas 1600 px saat impor |
| Satu gambar | panggung persegi di kolom kiri, teks dan opsi di kolom kanan (layar 1101 px ke atas) | Guru memilih gambar karena gambarnya yang jadi pertanyaan; menumpuknya di atas teks mendorong baris opsi terakhir ke bar kontrol saat teksnya dua baris |
| Panggung persegi | `aspect-ratio: 1 / 1`, lebar maksimal `56vh` | Bentuk yang sama untuk semua soal bergambar, dan tingginya tidak pernah melebihi ruang yang tersedia, termasuk di 1280x720 |
| Posisi gambar | kolom kiri, dipusatkan; teks dan opsi rata kiri di kolom kanan | Arah baca "ini gambarnya, ini yang ditanyakan" tanpa mata bolak-balik |
| Dua atau tiga gambar | berbagi ruang rata, masing-masing dipusatkan di bagiannya | Dua diagram dibaca sebagai satu pasangan; batasnya tiga karena di atas itu satu slide tidak lagi terbaca |
| Bingkai | tidak ada | Latar lembar sudah jadi bidang pemisah, dan bingkai hanya menambah garis yang tidak membawa informasi |
| Ruang bar kontrol | `--kontrol-tinggi` (68px, 114px di ponsel) disisihkan di bawah area soal | Bar kontrol `position: fixed`; tanpa ruang itu panggung yang fleksibel mendorong opsi ke bawah bar |
| Zoom | klik gambar atau `G` membuka papan penuh bertoken `--overlay-plate` | Satu-satunya tempat gambar boleh diperbesar melewati ukuran aslinya, karena aksinya sengaja dan sebentar |
| Animasi gambar | tidak ada | MOTION 2: kemunculan gambar tidak menjawab perubahan apa pun, dan menambahkannya berarti menambah satu kontrak reduced-motion lagi |
| Pratinjau | tinggi pasti `clamp(160px, 26vh, 320px)` | Lembar pratinjau setinggi isi, jadi persentase tidak punya acuan untuk diukur |
| Batas impor | sisi terpanjang 1600 px, WebP mutu 0,90; berkas di bawah 400 KB dipakai apa adanya | Proyektor kelas 1080p dan cetak 15 cm tidak butuh lebih, kuota sesi 5 MB adalah batas kerasnya, dan berkas yang sudah benar tidak perlu digenerasi ulang |
| Thumbnail di kunci jawaban dan panel gambar | ukuran tetap (56x40 dan 72x48) | Daftar padat dibaca untuk mencari nomor, bukan untuk memeriksa gambar; ukuran yang mengikuti isi akan mengacak tinggi baris |
| Lembar cetak | gambar di dalam sel tabel, tinggi maksimal 46 mm | Satu baris tetap satu halaman, dan kunci jawaban bergambar lebih berguna saat mengoreksi |
| Gambar tidak tersedia | papan keterangan berisi sebab dan nama berkas atau alamatnya | Di depan kelas, kotak kosong adalah teka-teki; tulisan yang menyebut nama berkasnya memberi tahu guru apa yang harus dilakukan |

Keputusan yang menyertainya:

1. **Nama berkas, bukan unggahan.** Guru menulis nama berkas di template dan memilih berkasnya saat
   impor. Tidak ada unggahan ke mana pun, karena aplikasi ini memang tidak punya server.
2. **Gambar lokal jadi Data URL.** Itu satu-satunya cara gambar ikut bertahan di sesi tersimpan.
   Kalau sesi melebihi kuota, gambar dilepas dengan jujur: nama berkasnya tetap tercatat, dan kartu
   "Lanjutkan kuis terakhir" mengatakan gambarnya perlu dipasang ulang.
3. **Gambar online yang gagal bukan bencana.** Alamat yang mati berubah jadi papan keterangan,
   bukan ikon gambar rusak, dan guru bisa memperbaikinya di layar Siap sebelum kelas dimulai.
4. **Satu gambar contoh ikut aplikasi** (`public/contoh-gambar.svg`) supaya "Coba contoh" tetap
   bekerja tanpa internet. Diagramnya skematis (kotak dan anak panah), bukan gambar anatomi
   bikinan sendiri, jadi tidak ada isi pelajaran yang diklaim secara salah.
5. **Panggung fleksibel tidak boleh menutup bar kontrol.** Bar itu `position: fixed` di atas area
   soal, jadi tingginya disisihkan sebagai `--kontrol-tinggi`; tanpa itu baris opsi soal bergambar
   berakhir di bawah bar (terukur pada 1366x768 sebelum diperbaiki).

## Membuat soal dengan AI

Ditambahkan 2026-09-28. Guru yang belum punya berkas soal bisa mulai dari ChatGPT, bukan dari
lembar kosong. Tombol "Buat soal" di layar impor membuka tab baru dengan prompt pembuat soal yang
sudah terisi, dan keluarannya sudah berbentuk berkas yang bisa diimpor di layar yang sama.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Tempat tombol | baris aksi layar impor, urutan pertama, `btn--outlined` | Satu tombol primary per layar tetap dipegang "Pilih berkas" di lembar impor; tombol ini jalan kedua untuk guru yang belum punya berkas sama sekali |
| Ikon | panah keluar dari kotak | Tombol ini meninggalkan QuizBoard, dan ikonnya mengatakan itu sebelum diklik |
| Jalur prefill | alamat `https://chatgpt.com/?q=<prompt>` | Satu klik, tanpa langkah tempel |
| Jaring pengaman | prompt juga disalin ke clipboard | Prefill bergantung pada layanan pihak lain; clipboard tidak |
| Urutan aksi | tab dibuka lebih dulu, clipboard ditunggu sesudahnya | Sesudah `await`, peramban berhenti menghitungnya sebagai aksi klik dan memblokirnya sebagai pop-up |
| Prompt di UI | tidak ada kotak prompt di layar impor | Guru tidak perlu memeriksa atau menyalin prompt sendiri: prefill dan clipboard dikerjakan otomatis, dan kotak 17 KB itu hanya menambah tinggi layar. Konsekuensinya, saat clipboard ditolak peramban, jalan satu-satunya adalah menekan "Buat soal" lagi, dan baris statusnya menyebut itu |
| Sesudah "Buat soal" ditekan | mode impor pindah sendiri ke "Tempel teks", dan kotak tempelnya difokuskan | Hasil ChatGPT berupa teks di layar, bukan berkas, jadi tab "Unggah berkas" adalah pilihan yang salah untuk langkah berikutnya. Fokus dipindah ke kotaknya supaya Ctrl+V guru langsung masuk, bukan berhenti di tombol sakelar |
| Batas panjang alamat | 30.000 karakter, diukur bukan ditebak | Uji 2026-09-28 di peramban: alamat `?q=` sepanjang 19.954 karakter dilayani normal (tanpa 414) dan isinya masih terbawa saat halaman dialihkan ke halaman masuk akun. Uji yang sama diulang untuk prompt yang tumbuh: alamat 20.494 karakter tetap normal, dan alamat tepat 30.000 karakter juga normal, jadi angka batasnya berdiri di atas bukti. Prompt sekarang 26.068 karakter, alamatnya 29.565 karakter, jadi sisa ruang ke batas tinggal sekitar 435 karakter |
| Status sesudah klik | satu baris yang menyebut apa yang benar-benar terjadi | Ada empat keadaan berbeda (prefill dan clipboard berhasil, salah satu gagal), dan pesan sukses palsu lebih buruk daripada tidak ada pesan sama sekali |
| Tempat prompt | `src/soal-prompt.ts`, modul sendiri | 26 KB teks adalah data yang dikirim ke luar, bukan tata letak; mengubah prompt tidak perlu menyentuh layar |
| Jarak di layar impor | kelompok `.import-aside` dengan gap 12px di dalam, gap 32px dari lembar impor | Baris tombol, keterangan, dan status adalah satu urusan; tanpa pengelompokan, irama 32px layar itu memecahnya jadi tiga baris yang saling menjauh |
| Dua cara memasukkan soal | sakelar "Unggah berkas" / "Tempel teks" 12px di atas lembar impor | Hasil AI ada di layar, bukan di berkas, jadi memaksa guru menyimpannya dulu menambah satu langkah yang bisa gagal. Sakelarnya rapat ke lembarnya karena keduanya satu kontrol |
| Penanda tab terpilih | latar `pen-wash` ditambah garis bawah pena | Mengikuti pilihan Mode di layar Siap, dan warna sendirian tidak cukup untuk mengatakan "yang ini sedang dipakai" |
| Kotak tempel | latar meja (`paper`), bukan latar lembar, dan `resize: vertical` | Kotak yang lebih dalam dari teks soal mana pun harus terbaca sebagai ruang isian; menambah tinggi kotak tidak boleh menggeser tombolnya keluar layar |
| Umpan balik tempelan | baris "14 baris, 377 karakter." di sebelah tombol | Satu blok teks besar nyaris tidak mengubah tampilan kotaknya, jadi angka itu yang memastikan tempelannya masuk sebelum guru menekan Baca soal |
| Tombol Baca soal | mati selama kotaknya kosong, dengan alasan tertulis di sampingnya | Tombol mati tanpa penjelasan adalah teka-teki; baris "Belum ada teks." menjelaskannya tanpa pesan galat |

Keputusan yang menyertainya:

1. **Prompt dari pemilik produk jadi dasar, kalimatnya tidak dirombak.** Keluarannya sudah cocok
   dengan parser (`Answer: A/B/C/D` untuk pilihan ganda, `Answer: teks` untuk isian). Promptnya
   diganti 2026-09-28 dengan versi yang lebih pendek: 21 seksi, hanya pilihan ganda dan isian, tanpa
   bagian uraian.
2. **Aturan output ditulis sebagai satu code block, blok templatenya dipakai persis.** Permintaan
   pemilik produk: hasil akhir harus seperti source code dengan template yang ia berikan. Pada hari
   yang sama permintaan itu diperjelas lagi menjadi satu code block berisi teks soal, dan label
   konfirmasi di dalam prompt ikut berbunyi "YA = generate code block hasil soal" di dua tempat.
   Karena model cenderung memecah teks panjang jadi beberapa blok dan menambah kalimat pengantar
   walau sudah dilarang sekali, kalimat penegasnya ditambahkan di tempat yang sudah ada (seksi 12
   template output final, daftar WAJIB seksi 18, aturan final seksi 21) plus dua butir di daftar
   periksa internal seksi 20. Blok template dari pemilik produk disalin tanpa satu karakter diubah
   dan tetap muncul dua kali (seksi 12 dan 19) supaya terbaca di dua konteks. Sisa sebutan soal
   uraian (empat tempat) dihapus sekalian, karena aplikasi hanya punya pilihan ganda dan isian
   (`src/types.ts`) dan template baru tidak memuat uraian. Pagar code block yang dibawa keluaran
   ChatGPT tetap aman: diuji 2026-09-28 dengan pagar berpenanda txt, dengan pagar tanpa penanda,
   dan dengan kalimat pembuka di atas pagar, ketiganya terbaca sebagai 3 soal yang sama.
3. **Soal bergambar diminta ke AI lewat alamat online, jumlahnya per jenis soal.** Keputusan
   2026-09-28 (gambar hanya ditambahkan guru) dibatalkan 2026-12-01: parser sudah menerima
   `Image: https://...`, jadi AI diminta mencarikan gambar publik dan menulis alamat langsung ke
   berkasnya. Pada hari yang sama jumlahnya dipisah: prompt menanyakan berapa soal pilihan ganda dan
   berapa soal isian yang memakai gambar, karena kedua jenis soal punya jumlah berbeda dan batas
   "sepertiga total soal" membuat permintaan guru tidak selalu bisa dipenuhi. Batasnya ditulis di
   prompt (bagian 19): https langsung, boleh dipakai ulang, ada deskripsi sesudah `|`, dan tidak
   mengarang alamat, kalau tidak ada yang cocok soalnya tanpa gambar. Alamat yang mati tetap
   berakhir sebagai papan "gambar tidak bisa dimuat", bukan slide rusak, jadi kegagalan itu terlihat
   dan bisa diperbaiki guru di layar Siap.
4. **Prompt ikut masuk bundel.** Teksnya 25,5 KB mentah (sekitar 8,3 KB gzip) dan ikut terbawa ke
   `index.js`.
   Memuatnya sebagai potongan terpisah akan menghemat pemuatan pertama, tetapi `window.open` harus
   dipanggil sebelum ada `await`, jadi memuat potongan itu lebih dulu justru membatalkan tombolnya.
5. **Dua pesan galat parser diterjemahkan ke bahasa Indonesia.** Sebelumnya "Question 3 has an
   issue" dan "No questions found" satu-satunya sisa bahasa Inggris di jalur impor, dan jalur tempel
   membuat galat format jauh lebih sering muncul. Aturan voice produk sudah mewajibkan pesan galat
   berbahasa Indonesia yang menyebut nomor soalnya (F-15), jadi keduanya kini mengikuti aturan itu.
   Sisa pekerjaan bahasa di layar lain tetap terbuka (F-16).
6. **Judul hasil impor tidak lagi menyebut berkas.** "Berkas berhasil dibaca" menjadi "Soal berhasil
   dibaca", karena jalur tempel tidak punya berkas untuk disebut.
7. **Kotak prompt di layar impor dihapus.** Diputuskan 2026-09-28: `<details>` "Lihat prompt yang
   dibuka di ChatGPT" beserta tombol "Salin prompt" tidak lagi ditampilkan, dan `.prompt-view*`
   ikut dibuang dari `App.css`. Yang hilang bersamanya adalah jalan salin manual saat prefill dan
   clipboard dua-duanya gagal; dua baris status untuk keadaan itu diubah menjadi ajakan menekan
   "Buat soal" sekali lagi, karena itu satu-satunya jalan yang tersisa. Perilaku fokus ke kotak
   tempel bergantung pada `setTimeout(..., 0)`: kotaknya baru ada sesudah state mode berganti, jadi
   fokus tidak boleh dipanggil di render yang sama.
8. **Aturan variasi soal masuk supaya hasilnya tidak monoton.** Permintaan pemilik produk
   2026-09-28: soal yang dihasilkan tidak boleh terasa membosankan. Aturannya ditulis sebagai
   subbagian "Variasi soal" di dalam seksi 5, bukan seksi baru, supaya penomoran 21 seksi yang
   sudah dipakai di dokumen ini tidak bergeser. Isinya tujuh butir singkat: kalimat pembuka tidak
   terulang, bentuk soal berganti (definisi, contoh, penerapan, sebab akibat, perbandingan, urutan,
   perhitungan), konteks berganti, panjang kalimat bervariasi, isian tidak seragam, dua soal
   berurutan tidak memakai contoh atau angka yang sama, dan kata kerja pertanyaannya berganti. Dua
   butir di daftar periksa internal seksi 20 (nomor 38 dan 39) menagih aturan itu sebelum output
   ditampilkan. Permintaan ini menambah 823 karakter, karena itu alamat prefill diukur dan diuji
   ulang (lihat baris "Batas panjang alamat" di tabel atas).
9. **Jumlah soal bergambar ditanyakan per jenis, dan gambarnya harus sesuai isi soal.** Permintaan
   pemilik produk 2026-12-01: dialog menanyakan berapa soal pilihan ganda dan berapa soal isian yang
   memakai gambar, lalu AI memastikan gambarnya relevan dengan hal yang ditanyakan, bukan dengan
   mata pelajarannya. Contoh yang dipakai di prompt: soal matematika bersatuan meter memakai gambar
   meteran atau pita ukur berskala meter, bukan penggaris berskala sentimeter. Aturannya masuk ke
   bagian 19 sebagai subbagian "Gambar harus sesuai isi soal" (empat butir), dan daftar periksa
   internal bagian 22 menagihnya di nomor 48 dan 49. Jumlah per jenis ditagih di nomor 44 dan 45,
   setelah nomor 44 yang lama (batas sepertiga total soal) dihapus. Perubahan ini menambah 1.489
   karakter prompt, jadi alamat prefill diukur ulang menjadi 29.565 karakter dan sisa ruang ke batas
   30.000 tinggal sekitar 435 karakter. Konsekuensinya ditulis di `src/soal-prompt.ts`: penambahan
   aturan berikutnya harus memangkas aturan lama yang tumpang tindih lebih dulu.

## Impor dari tautan Pastebin

Ditambahkan 2026-09-29. Guru bisa mengambil soal dari satu alamat Pastebin, bukan hanya dari berkas
atau teks yang ditempel sendiri. Jalur ini yang paling pendek untuk soal yang dibagikan guru lain:
yang berpindah cukup alamatnya.

Aturannya: **satu kolom alamat, tanpa kotak teks besar.** Di jalur ini tidak ada yang perlu ditempel
guru sendiri, jadi kotak setinggi 180px hanya menambah tinggi layar tanpa dipakai.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Bentuk masukan | satu baris `<input type="url">`, Enter langsung mengambil | Yang dibutuhkan cuma satu alamat; Enter sudah jadi kebiasaan setelah menempel tautan |
| Label tab | "Tautan" | Tiga label harus muat satu baris di lebar 390px; "Dari tautan" memaksa labelnya membungkus |
| Label kolom | "Tautan Pastebin" | Menyebut layanannya apa adanya, karena hanya Pastebin yang dikenali |
| Tombol | "Ambil soal" | Kata kerja yang sama bentuknya dengan "Baca soal" di tab sebelah |
| Keadaan tombol | mati selama kolom kosong atau sedang mengambil, dengan alasan tertulis di baris status | Tombol mati tanpa penjelasan adalah teka-teki (R-26) |
| Baris status | satu baris tetap: "Belum ada tautan." â†’ "Mengambil teks dari tautanâ€¦" â†’ jumlah soal, atau pesan galat bernada pena | Tinggi panel tidak melompat saat pengambilan selesai, dan kalimat sukses palsu tidak pernah muncul |
| Jalan mengambil | lewat `r.jina.ai`, bukan `fetch` langsung ke pastebin.com | Diuji 2026-09-29: pastebin.com tidak mengirim header CORS sama sekali (delapan endpoint dan delapan proxy diuji; hanya r.jina.ai yang menjawab) |
| Header permintaan | `X-Return-Format: text` | Diuji pada hari yang sama: dengan header itu pembaca mengembalikan teks mentah apa adanya (1.595 karakter, sama dengan isi paste); tanpa itu balasannya dibungkus empat baris metadata |
| Batas tunggu | 15 detik | Paste 20-an soal sekitar 2 KB; tanpa batas ini tombolnya bisa menggantung tanpa kabar |
| Pemeriksa isi | wajib ada baris soal bernomor **dan** baris `Answer:` | Paste yang tidak ada tetap dibalas `200` berisi halaman 404 Pastebin, jadi status HTTP saja tidak cukup untuk memutuskan berhasil |
| Gambar | sama dengan jalur tempel: alamat online jalan, nama berkas lokal menunggu dipasang di layar Siap | Yang berpindah hanya teksnya, jadi tidak ada berkas gambar yang bisa ikut |

Keputusan yang menyertainya:

1. **Ini satu-satunya bagian aplikasi yang mengirim sesuatu ke pihak ketiga, dan itu ditulis di
   README.** Alamat paste dikirim ke `r.jina.ai`. Impor berkas dan impor tempel tetap tidak keluar
   dari PC guru. Menyembunyikan ketergantungan ini akan membuat guru menyimpulkan sendiri saat
   jalurnya gagal.
2. **Tidak ada server, jadi tidak ada proxy sendiri.** Fungsi serverless akan lebih andal, tetapi ia
   mati di build lokal dan di salinan `dist` yang dipakai mengajar dari flashdisk, yaitu cara pakai
   yang justru dianjurkan README.
3. **Gagal itu biasa, dan pesannya konkret.** Tiga kegagalan dibedakan: bukan tautan Pastebin,
   paste tidak ada atau tidak berisi soal, dan pengambilan lewat batas waktu atau jaringan. Semuanya
   menyebut jalan keluarnya (pakai tab Tempel teks).

## Reveal jawaban di mode latihan

Ditambahkan 2026-09-29. Saat guru menampilkan jawaban di mode latihan, kertas di belakang kartu
jawaban dibuat kabur.

Aturannya: **satu jawaban yang dibaca, bukan sepuluh baris soal sekaligus.** Kelas sedang mengoreksi
satu baris; menampilkan kartu jawaban di atas soal yang tetap tajam membuat mata membagi perhatian
antara jawaban dan pengecoh di belakangnya.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Bentuk | satu lapisan `position: fixed` ber-`backdrop-filter: blur(14px)` dengan selubung `color-mix(--paper 55%)` | 14px plus selubung 55% membuat teks soal di belakangnya benar-benar berhenti terbaca dari baris belakang, dan selubung itu menjaga kertas tetap hangat, bukan abu dingin |
| Dosis | satu elemen, dan itu satu-satunya blur di aplikasi | Batas R-10 adalah 1-2 elemen; sebelum ini tidak ada satu pun `backdrop-filter` yang dirender |
| Tumpukan | `z-index: 1040`, di bawah kartu jawaban (1050) dan bar kontrol guru (1050) | Guru harus tetap bisa menekan tombol mata untuk menutup jawaban lagi, dan bar-nya tetap tajam supaya bisa dibaca saat mengajar |
| Jawaban isian singkat | barisnya dinaikkan ke atas lapisan (`z-index: 1050`) alih-alih dipindahkan ke tengah | Satu perilaku untuk dua tipe soal, tanpa mengubah bentuk reveal yang sudah ada |
| Kontras | tidak berubah: kartu jawaban tetap berlatar `--sheet` pekat dengan garis pena | Blur tidak menyentuh satu pun pasangan warna yang sudah diukur (ink di atas sheet 14:1, pena di atas sheet 6,1:1) |
| Tanpa `backdrop-filter` | selubung 55% tetap dirender | Peramban lama kehilangan blur-nya saja; kartu jawabannya tidak pernah tenggelam di belakang soal |
| Ruang tepi kartu pilihan ganda | `max-width: calc(100vw - clamp(48px, 10vw, 200px))` | Di layar sempit, kartu selebar 80vw nyaris menyentuh tepi; batas ini menyisakan jarak tepi berapa pun lebar layar |
| Ruang tepi jawaban isian singkat | blok pen-wash berpadding mendatar `clamp(16px, 2vw, 32px)` | Sebelumnya padding mendatarnya 0, jadi teks jawabannya menempel di tepi blok dan terbaca mepet (dilaporkan pemilik produk 2026-09-29) |
| Mode harian | tidak terpengaruh | Jawaban memang tidak pernah tampil di mode ini, jadi latarnya tidak pernah muncul |

Keputusan yang menyertainya:

1. **Ini pengecualian dari aturan "overlay tembus pandang jadi keruh di proyektor"** yang dipakai
   papan countdown, waktu habis, dan jeda. Alasannya berbeda: di ketiga papan itu isinya adalah
   overlay itu sendiri, sedangkan di sini isinya kartu jawaban yang pekat, dan blur justru yang
   memisahkannya dari latar.
2. **Aksinya bisa dibalik satu klik.** Tombol mata yang sama menutup jawaban sekaligus
   menghilangkan blur, jadi guru yang ingin membaca ulang soalnya tidak terkunci di layar kabur.

## Opsi pilihan ganda sama besar dengan teks soal (tanpa batas kata)

> Diganti 2026-11-10 oleh seksi "Kolom opsi sama dengan kolom soal". Ukuran huruf opsi masih
> sama dengan teks soal; yang berubah hanya kolomnya dan patokan untuk opsi panjang, yang sejak
> 2026-12-01 bukan jumlah kata melainkan jumlah baris.

Ditambahkan 2026-10-11; disamakan dengan teks soal pada 2026-10-12 atas permintaan pemilik produk;
batas kata dihapus pada 2026-10-12 atas permintaan pemilik produk. Guru memakai TV kelas sebagai layar
penampil, dan baris belakang harus bisa membaca pilihan ganda dari jarak 6 sampai 8 meter. Karena itu
ukuran yang dipakai bukan "satu tingkat lebih besar", melainkan **sama besar dan sama tebal dengan
teks soal itu sendiri**: kalau soal tampil 52 px bobot 700 di TV 1080p, opsinya juga 52 px bobot 700.

Aturannya: **semua soal pilihan ganda memakai ukuran yang sama dengan teks soal, di desktop, tanpa
syarat jumlah kata.** Yang sebelumnya dipakai sebagai penanda bukan panjang huruf melainkan jumlah
kata dan penanda kelas `*-opsi-pendek`; kedua penanda itu dihapus, dan ukuran sekarang dibaca dari
satu token yang sama dengan teks soal. Angka yang dipakai sekarang adalah `--type-pilihan: 500
var(--ukuran-soal)/1.35 'Plus Jakarta Sans', sans-serif`, dengan `font-weight: 700` di kelas
`.answer-card__text`; di ponsel media query 600 px menimpanya dengan ukuran lama.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Sumber ukuran bersama | `--ukuran-soal: clamp(1.75rem, 3.4vw, 3.25rem)`; `--type-soal` dan `--type-pilihan` sama-sama membacanya | "Sama besar" diambil dari satu variabel, bukan dari dua `clamp` yang harus dijaga seragam berdua; dua angka yang harus cocok cepat atau lambat akan berbeda |
| Token teks opsi | `--type-pilihan: 500 var(--ukuran-soal)/1.35 'Plus Jakarta Sans', sans-serif` | Di TV 1080p hasilnya 52 px, persis ukuran teks soalnya. Token ini bukan token khusus opsi pendek: ia dipakai semua soal pilihan ganda di desktop |
| Bobot teks opsi | `font-weight: 700` di `.answer-card__text`, sama dengan teks soal | Permintaan pemilik produk: goresan yang lebih tebal menambah keterbacaan dari baris belakang tanpa menambah tinggi baris. Token `--type-pilihan` tetap 500 supaya petunjuk "Jawaban" pada soal isian tidak ikut menebal; hanya baris pilihan yang 700 |
| Token kartu jawaban tengah | `--type-jawaban-tengah: max(var(--ukuran-soal), clamp(2rem, min(3.5vw, 5.4vh), 3.5rem))` | Kartu yang naik ke tengah punya aturan ukurannya sendiri; tanpa itu, jawaban yang dipilih justru mengecil tepat saat kelas paling perlu membacanya. `max()` memasang lantainya di ukuran teks soal, jadi jawaban yang dipilih tidak pernah lebih kecil dari baris yang ditinggalkannya, dan di atas lantai itu `5,4vh` menjaga kartu tetap muat di layar pendek |
| Ukuran kartu tengah di ponsel | `clamp(1.5rem, 3.2vw, 2.4rem)`, ditulis ulang di media query 600 px | Di ponsel kartu itu satu baris selebar layar; ukuran presentasi akan mendorong jawaban panjang keluar dari kartunya |
| Faktor `vh` di dalam `min()` | `5,4vh`, hanya pada token kartu tengah | Di layar lebar tapi pendek (proyektor 1366x768) yang membatasi kartu adalah tinggi layar. Baris opsi sendiri tidak punya batas `vh` lagi; konsekuensinya diukur di bawah |
| Kolom baris opsi | `.answer-grid { max-width: min(72ch, 100%) }` (bawaan, tanpa penanda khusus) | Batas 72ch dihitung dari huruf dasar 16 px, jadi pada huruf 52 px batas itu hanya menyisakan sekitar 23 karakter per baris dan opsi lima kata membungkus jadi dua baris. Tanpa blok opsi pendek, semua soal memakai batas ini, yang berarti opsi lima kata menjadi dua baris |
| Gelembung huruf | `clamp(34px, 3.4vw, 48px)` dan huruf `clamp(1rem, 1.4vw, 1.25rem)` | Gelembung tidak diikutsertakan ke blok opsi pendek lagi: ukuran sekarang tetap di level dasar. Penurunan dari 76 px ke 48 px di TV 1080p disengaja dan ditulis di sini secara eksplisit |
| Padding baris | tetap milik `.answer-card` (tidak ditimpa) | Perbesaran tidak perlu menambah padding: gelembung yang lebih besar sudah memberi ruang, dan setiap piksel padding berarti satu baris lebih dekat ke batas pemotongan |
| Batas berlakunya | hanya layar lebih lebar dari 600 px | Ponsel tidak punya baris belakang untuk dijangkau, dan ukuran ponsel yang sudah ditulis di media query 600 px tetap berlaku |
| Panel pratinjau | memakai token yang sama (`--type-pilihan` dan `--ukuran-soal`), lembarnya hanya selebar 1100 px | Pratinjau berjanji memperlihatkan apa yang akan dilihat kelas; teks soal di lembar pratinjau juga `--type-soal`, jadi opsi yang setinggi soal di lembar itu berarti sama persis dengan yang akan dilihat kelas |
| Penanda di kode | tidak ada lagi kelas `question-area--opsi-pendek` atau `preview-slide--opsi-pendek` | CSS tidak bisa menghitung kata; penanda yang menghitung kata dihapus, dan ukuran sekarang langsung dibaca dari satu token di `App.css` |
| Penanda yang tinggal | hanya penanda umum `question-area--figure` (jika ada gambar) | CSS tidak butuh penanda khusus karena ukuran sudah sama semua soal pilihan ganda, dan penanda yang dibutuhkan hanya ada di `App.tsx` |
| Ambang kata | tidak ada lagi `MAX_WORDS_SHORT_OPTION` | Angka dan alasan yang sama harus terbaca dari kode dan dari dokumen ini; karena batas kata dihapus, tidak ada lagi angka ambang di kode |

Hasil pengukuran 2026-10-12 di Chromium atas kuis contoh `src/demo.ts` (ukuran teks opsi, gelembung,
tinggi baris, dan piksel yang terpotong):

| Layar | Soal uji | Teks opsi | Teks soal | Gelembung | Tinggi baris | Terpotong |
|---|---|---|---|---|---|---|
| 1920x1080 (TV kelas) | soal 1, opsi satu kata | **52 px, bobot 700** | 52 px | 48 px | 101,1 px | 0 px |
| 1366x768 (proyektor) | soal 1, opsi satu kata | 46,4 px, bobot 700 | 46,4 px | 46,4 px | 84,9 px | 0 px |
| 1366x768 (proyektor) | soal 20, teks 33 karakter, opsi sampai 9 kata | 46,4 px, bobot 700 | 46,4 px | 46,4 px | 210,3 px (baris terpanjang) | 38 px |
| 960x540 (setara perbesaran 200% di layar 1080p) | soal 3, opsi satu kata | 32,6 px, bobot 700 | 32,6 px | 34 px | 60,7 px | 0 px |
| 390x844 (ponsel) | soal 20, opsi sampai 9 kata | 16,4 px (tidak berubah), bobot 700 (dulu 500) | 21,1 px | 34 px | 87 px (baris terpanjang) | 0 px |
| Panel pratinjau di 1920 | soal 20 | **52 px, bobot 700** | 52 px | 48 px | 101,1 px | 0 px |

Di 1920x1080 opsi pilihan ganda sama persis dengan teks soal (52 px, bobot 700). Di 1366x768 keduanya
juga sama (46,4 px), jadi baris opsi tidak lagi punya pengaman `vh`: yang menjadi batasnya sekarang hanya
lebar layar. Konsekuensinya terukur pada soal terpanjang kuis contoh (teks 33 karakter, opsi sampai
semblian kata): baris terpanjangnya 210,3 px dan isi area soal meluber 38 px, sehingga baris terakhirnya
duduk di belakang bar kontrol guru. Angka 38 px ini menggantikan catatan F-39 yang lama (76 px dan
117 px); angka lama diukur pada geometri opsi yang lebih kecil dan tidak lagi menggambarkan kode
sekarang. Di 1920x1080, 960x540, dan di ponsel tidak ada yang terpotong pada soal yang diuji. Bobot 700
tidak menambah pembungkusan baris: di 1920x1080 jumlah baris tiap baris opsi sama seperti pada bobot
500. Di ponsel ukurannya tidak berubah (opsi 16,4 px, gelembung 34 px), hanya bobotnya ikut naik ke 700
karena `.answer-card__text` dasar yang menentukannya.

Keputusan yang menyertainya:

1. **Semua soal pilihan ganda seragam, bukan satu soal seragam dan yang lain kecil.** Versi sebelum 2026-10-12 hanya membesarkan soal yang keempat opsinya di bawah 6 kata; versi sekarang memakai ukuran sama untuk semua soal pilihan ganda di desktop, tanpa melihat jumlah katanya. Kalau ukurannya per soal, pengukuran sebelumnya (tabel F-39) berhenti; kalau per baris, satu baris pendek berdiri di sebelah tiga baris panjang dan matanya berhenti di situ. Ukuran sekarang mengikuti teks soal, bukan panjang masing-masing baris.
2. **Tinggi baris adalah anggaran, dan sejak 2026-10-12 tidak ada lagi yang menjaganya selain lebar
   layar.** Area soal memakai `overflow: hidden`, jadi baris yang meluber terpotong tanpa pesan.
   Pengaman tinggi layar (`min(..., 4,9vh)`) dilepas bersama blok opsi pendek supaya baris opsi benar-benar
   sama dengan teks soal; konsekuensinya terukur 38 px pemotongan di 1366x768 pada soal terpanjang
   kuis contoh. Kalau ini mengganggu saat presentasi, yang perlu dikembalikan adalah batas `vh` untuk
   baris opsi, bukan ukuran per soal.
3. **Kolom opsi tidak lagi melebar per soal.** Tanpa blok opsi pendek, batas kolom kembali ke 72ch (768
   px di layar 1080p), yang berarti opsi lima kata langsung membungkus jadi dua baris. Ini adalah
   perilaku lama yang dikembalikan, bukan perilaku baru: perbesaran ukuran sekarang terjadi di luar
   pengaruh kolom, dan kolom memakai batas yang sama untuk semua soal.
4. **Gelembung huruf turun ke level dasar.** Gelembung tidak lagi naik mengikuti opsi; ukuran gelembung
   sekarang tetap di level dasar (48 px di TV 1080p). Penurunan ini disengaja dan ditulis di sini secara
   eksplisit; gelembung 48 px masih sepadan dengan teks 52 px di sebelahnya.
5. **Kasus tersulit belum diuji ulang pada ukuran yang sekarang.** Soal sintetis 283 karakter dengan
   empat opsi lima kata (76 px dan 117 px pemotongan) diukur pada geometri opsi yang lebih kecil dan
   dicatat di `anti-slop/audit-004-2026-10-11.md`, jadi angkanya tidak berlaku untuk kode sekarang.
   Yang terukur pada kode sekarang adalah soal terpanjang kuis contoh: 38 px di 1366x768, 0 px di
   1920x1080 dan 960x540. Yang bisa memperbaikinya adalah tata letak area soal (misalnya bisa digulir),
   bukan ukuran huruf.
6. **Jawaban yang naik ke tengah tidak pernah menyusut.** Token `--type-jawaban-tengah` memasang
   lantainya di ukuran teks soal: terukur 56 px di 1920x1080 (di atas baris opsi 52 px) dan 46,4 px di
   1366x768 (sama dengan baris opsi, tidak lebih kecil), jadi jawaban yang dipilih tetap barang paling
   besar di layar tepat saat semua mata mengarah ke situ. Di ponsel ukurannya tetap 24 px seperti
   sebelum perubahan.
7. **Tidak ada warna, bayangan, atau gerak yang ditambahkan.** Yang berubah hanya ukuran huruf,
   bobot huruf, gelembung, dan kolom, jadi tema gelap dan kontrak `prefers-reduced-motion` tidak
   perlu aturan baru. Semua token ukuran hanya ada di `:root` (diperiksa 2026-10-12: blok `:root[data-theme='dark']`
   tidak menyentuh satu pun token ukuran), jadi ukurannya identik di kedua tema, dan kontrasnya tetap milik token yang sudah ada (tinta `#F1F3EF`
   di atas lembar `#1E242A`).
8. **Kunci jawaban cetak tidak tersentuh.** Lembar cetak memakai kelas `print-sheet*` dan tabel,
   bukan baris `.answer-card`, jadi blok ukuran baru ini tidak punya sasaran di atas kertas.

## Kolom opsi sama dengan kolom soal

Ditambahkan 2026-11-10 atas permintaan pemilik produk. Dua hal: baris pilihan ganda memakai kolom
yang sama dengan teks soal, dan opsi yang teksnya pindah baris turun satu tingkat huruf.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Satu kolom baca | `--lebar-kolom: min(64ch, 100%)` di `:root`, dibaca `.question-text`, `.answer-grid`, dan `.preview-question-text` | Sebelumnya teks soal berhenti di 64ch dan baris opsi di 72ch. Karena `ch` di baris opsi dihitung dari font 16 px milik grid, 72ch hanya 750 px sementara teks soal 1916 px; selisih itu terlihat begitu layar dilebarkan atau di-zoom out |
| Font di `.answer-grid` | `font: var(--type-soal)` | `ch` dihitung dari font elemen itu sendiri, jadi kolom baru sama lebar hanya kalau ukuran hurufnya sama dengan teks soal. Baris dan gelembungnya tetap memasang font sendiri |
| Patokan mengecil | `useTextLines` di `src/components/question-text.tsx`, kelas `answer-card__text--long` | Opsi yang **teksnya membuat baris baru** turun ke `0.85 Ã— --ukuran-soal` (52 px menjadi 44,2 px di 1920x1080). Sebelum 2026-12-01 patokannya jumlah kata (`MAX_WORDS_OPSI_PENUH = 5`), dan aturan itu dihapus atas permintaan pemilik produk: opsi lima kata yang masih muat satu baris tetap seukuran teks soal, sedangkan opsi tiga kata yang membungkus ikut mengecil. Angka 5 tidak lagi ada di kode. Batasnya per baris, bukan per soal |
| Cara mengukur | `Range.getClientRects()` pada teksnya, dengan kelas pengecil dilepas sebentar | Jumlah baris dibaca dari hasil di layar, bukan dari jumlah kata: huruf besar, spasi, dan lebar kolom ikut menentukan. Melepas kelasnya saat mengukur mencegah aturan hidup-mati (teks yang mengecil lalu muat satu baris) |
| Batas berlakunya | hanya layar lebih lebar dari 600 px | Ponsel sudah punya ukuran opsi sendiri di media query 600 px; aturan ini tidak ikut menimpanya |
| Yang tidak berubah | kartu jawaban tengah, ponsel, `question-figure`, `short-answer-card` | Kartu tengah tetap memakai `--type-jawaban-tengah` supaya jawaban yang dipilih tidak mengecil; gambar dan isian singkat tidak diminta ikut berubah |

Terukur di Chromium 2026-11-10 pada kuis contoh `src/demo.ts`: di 1366x768 teks soal dan kolom
opsi sama-sama 1222 px; di 1920x1080 kolom opsi selebar isi lembar (1776 px); di 390x844 keduanya
330 px dan teks opsi tetap 16,4 px. Area soal tidak memakai tinggi tambahan, karena kolom yang lebih
lebar justru mengurangi pembungkusan baris.

## Pengumuman timer dan kontras teks sekunder

Ditambahkan 2026-12-01. Dua hal yang diperiksa, bukan ditambah dari nol.

| Keputusan | Nilai | Alasan |
|---|---|---|
| `aria-live` timer | `polite` hanya pada detik 30, 10, 5, 4, 3, 2, 1 | Timer sebelumnya ber-`aria-live` dan berubah setiap tick 250 ms; untuk pembaca layar itu suara terus-menerus yang menutupi guru. Angka di layar tetap berubah setiap detik untuk mata |
| Teks pengumuman | satu elemen `.visually-hidden` ber-`role="status"` | Yang diumumkan hanya detik kritis; angka di layar tidak lagi jadi sumber pengumuman ganda |
| Kontras `--md-sys-color-on-surface-variant` tema terang | `#5A6168` di atas `#FFFFFF` = 6,28:1; di atas `#F4F5F1` = 5,73:1 | Diukur 2026-12-01 dengan rumus WCAG. Di atas ambang 4,5:1 untuk teks biasa, termasuk di proyektor yang redup |
| Kontras `--md-sys-color-on-surface-variant` tema gelap | `#A8B0B8` di atas `#1E242A` = 7,13:1; di atas `#14181C` = 8,13:1 | Naik, bukan turun: teks sekunder di tema gelap justru lebih terbaca daripada di tema terang |
| Pena | `#B4231C` di atas lembar terang 6,57:1; `#FF7A66` di atas lembar gelap 6,14:1 | Satu aksen tetap lolos ambang teks biasa di kedua tema |

Angka di atas adalah rasio pasangan token yang benar-benar dipakai, bukan perkiraan. Tema gelap tidak
mengubah token ukuran huruf, jadi ukuran dan kontrasnya berdiri sendiri.

## Tipografi

| Peran | Font | Alasan |
|---|---|---|
| Display & judul soal | `Outfit` 600-800 | Bentuk geometris bulat, ramah untuk guru, dan tetap tebal saat dibaca dari baris belakang |
| Body, label, kontrol | `Plus Jakarta Sans` 400-700 | Karya perancang Indonesia, x-height tinggi: label kecil tetap terbaca di layar proyektor |
| Angka saja (timer, nomor soal, kunci jawaban) | `Space Mono` 600-800 | Angka tabular selebar sama: saat timer menghitung mundur, digitnya tidak menggeser tata letak |

Skala: display-large `clamp(2rem, 4vw, 4.5rem)`, headline-large `clamp(1.25rem, 2.5vw, 2.25rem)`,
body-large `clamp(1rem, 1.2vw, 1.125rem)`, label-medium `0.75rem`. Semua ukuran yang tampil di
proyektor memakai `clamp` dengan `vw` supaya membesar mengikuti lebar layar, bukan piksel tetap.
Ukuran baris opsi tidak menambahkan batas `vh` di atas itu (seksi "Opsi pilihan ganda sama besar
dengan teks soal"), kecuali pada layar lebar yang pendek: di bawah 830 px tingginya `--ukuran-soal`
memakai `min(3,4vw, 4,2vh)`, karena di sana lebar mengizinkan teks besar tetapi tingginya tidak, dan
baris opsi terakhir mulai tertutup bar kontrol (terukur pada 1280x800 dan 1280x720: 73 px terpotong
sebelum aturan ini ada). Token kartu jawaban tengah tetap memakai `5,4vh`, karena kartu itu satu baris
di tengah layar.

`Space Mono` boleh muncul hanya untuk angka, tidak untuk kalimat. Label uppercase dengan tracking
lebar hanya pada satu tempat (label "Jawaban" di panel preview) karena fungsinya memisahkan label
dari nilai di dalam satu baris. Lihat F-09.

## Bentuk, elevasi, gerak

Radius satu keluarga, empat tingkat: 8px (chip kecil), 12px (kartu, panel), 16px (kartu besar,
modal), 28px (permukaan besar), plus `full` untuk tombol dan chip pil. Tujuannya: sudut kecil untuk
elemen kecil, sudut besar untuk permukaan besar, sehingga hierarki terbaca dari bentuk. [TANYA] dua
keluarga bentuk ini belum ditulis sebagai aturan (F-21).

Elevasi hanya tiga tingkat dan dipakai hemat: `elevation-1` untuk kartu yang bisa ditekan,
`elevation-2` untuk panel yang menutup layar, `elevation-3` untuk modal yang harus di atas segalanya.
Mayoritas kartu memakai border 2-3px, bukan bayangan, jadi halaman tidak terasa mengambang.

Gerak: durasi 50ms sampai 750ms, easing standar `cubic-bezier(0.2, 0, 0, 1)`. Setiap animasi masuk
memakai fill `backwards` supaya elemen tidak berkedip di frame pertama. Kontrak `prefers-reduced-motion`
di akhir `src/App.css` mematikan semua loop dan mempercepat transisi jadi instan tanpa kehilangan
informasi: maskot dihilangkan total, pulsa timer dimatikan, dan delay dinolkan. Kontrak yang sama
juga berlaku saat guru memilih **Gerak tenang** di Pengaturan lanjutan.

### Pergantian soal: satu tempo 0,75 detik

Diperjelas 2026-09-29. Setiap jalur yang mengganti soal (lewati, waktu habis, auto-reveal, masuk soal
pertama) memakai tempo yang sama: overlay ditahan 0,75 detik, lalu soal berikutnya masuk dengan
animasi 0,75 detik.

| Keputusan | Nilai | Alasan |
|---|---|---|
| Nomor tempo | `--md-sys-motion-duration-long3: 750ms` di CSS dan `TRANSISI_SOAL_MS = 750` di `App.tsx` | Dua angka yang berbeda membuat overlay dan animasinya berhenti terasa sebagai satu gerakan; komentar di kedua tempat menyebut pasangannya |
| Animasi keluar | 0,75 detik, sama dengan animasi masuk | Sebelumnya 300ms keluar dan 500ms masuk; satu tempo membuat pergantian terasa tenang, bukan tergesa di satu sisi |
| Jeda sebelum berpindah | 0,75 detik untuk semua jalur | Sebelumnya 500ms saat guru menekan "lewati" dan 800ms saat waktu habis; dua tempo berbeda untuk aksi yang sama terbaca sebagai aplikasi yang tidak konsisten |
| Stagger kartu jawaban | tetap 40/80/120/160ms | Yang menentukan terasa 0,75 detik adalah baris terakhir, dan mata tetap dituntun dari A ke D |
| Total waktu | sekitar 1,5 detik per soal, 0,75 detik di antaranya gerak yang terlihat | Angka ini yang diukur di layar, bukan dihitung dari kode |

Aturan gerak produk ini: animasi harus menjawab "apa yang baru saja berubah". Masuknya soal menjawab
"ini soal berbeda", stagger kartu menuntun mata dari A ke D, overlay transisi menjawab "sebentar lagi
soal berikutnya", countdown menjawab "berapa lama lagi". Animasi yang tidak menjawab pertanyaan itu
tidak dipasang.

## Voice

Voice: guru ke guru. Tenang, konkret, tanpa istilah marketing, tanpa tanda seru.

- Bahasa: **Indonesia** untuk semua yang dibaca guru. Istilah yang sudah lazim di kelas boleh
  dipertahankan apa adanya, sisanya diterjemahkan.
- Angka ditulis sebagai angka: "30 detik", bukan "tiga puluh detik".
- Sapa guru sebagai rekan kerja: "Cek 22 soal beserta jawabannya sebelum tampil di kelas", bukan
  "Optimalkan pengalaman belajar Anda".
- Dilarang: em dash (`â€”`), kata pemanis (seamless, revolusioner, canggih, mudah sekali), dan klaim
  tanpa bukti.
- Pesan error wajib menyebut apa yang salah dan soal nomor berapa, dalam bahasa Indonesia yang
  sederhana.

Kondisi saat ini sudah memenuhi aturan ini (2026-10-13): satuan timer, judul tab, dan pesan galat
parser yang masih Inggris sudah disamakan (F-40). Sisa pekerjaan bahasa bukan lagi campur dalam satu
layar, melainkan lapisan i18n untuk bahasa lain (F-48).

## Motif identitas

Tiga hal yang harus tetap ada supaya desain ini terasa milik QuizBoard, bukan template:

1. **Kertas hangat + indigo.** Latar `#FEFCE8` dengan blok indigo; kalau keduanya diganti, karakternya
   hilang.
2. **Angka mesin tik.** Timer, nomor soal, dan huruf kunci jawaban selalu `Space Mono` tabular.
3. **Rel bergaris.** Progres timer digambar sebagai segmen detik, bukan gradien halus: guru bisa
   menghitung sisa detik dari layar, pembeda dari progress bar generik.

## Alasan keputusan (R-31)

- Kenapa kertas hangat, bukan putih: layar proyektor kelas memantulkan cahaya, putih murni menyilaukan.
- Kenapa indigo: satu warna yang tetap gelap saat ditembak proyektor berkontras rendah.
- Kenapa amber dan bukan warna kedua yang setara: satu aksen terbaca sebagai perhatian, dua aksen
  terbaca sebagai dekorasi.
- Kenapa sage dan coral: keduanya hanya status (benar, kritis), jadi tidak menambah jumlah warna inti.
- Kenapa Space Mono hanya untuk angka: angka tabular mencegah timer bergeser, dan huruf tebal besar
  adalah cara termurah membuat nomor soal terbaca dari belakang ruangan.
- Kenapa kartu jawaban memakai border tebal, bukan bayangan: di proyektor, tepi kartu yang tegas
  terbaca jauh lebih baik daripada bayangan lembut.
- Kenapa overlay gelap untuk countdown: satu-satunya momen gelap menarik mata ke tengah layar sebelum
  soal muncul, lalu hilang.
- Kenapa panel preview dibuat selebar layar dengan satu soal per halaman: keputusan guru sebelum kelas
  butuh perhatian penuh, bukan daftar yang harus di-scroll.

## Yang belum diputuskan pemilik

- [TANYA] Bahasa: penuh Indonesia, atau dwibahasa dengan aturan (misal judul Indonesia, istilah teknis
  Inggris)? (F-16)
- [SELESAI 2026-10-13] Nasib GIF maskot: 20 berkas yang tidak dirujuk kode dihapus, `public/mascot.gif` dipertahankan (F-06, F-08, F-50).
- [TANYA] Token `warning` yang menduplikasi `secondary`: digabung atau dibuat berbeda? (F-18)
- [TANYA] Bentuk: keluarga pil untuk tombol dan radius untuk kartu resmi dipertahankan? (F-21)

