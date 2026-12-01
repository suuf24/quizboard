/**
 * Contoh template yang satu-satunya dipakai dua tempat: tombol "Unduh template" di layar impor dan
 * tes parser. Dulu teks ini hidup di dalam `App.tsx`, sementara tes (dan prompt AI) menulis
 * contohnya sendiri; begitu aturan parser berubah, ketiganya bisa berselisih tanpa ada yang gagal.
 *
 * Setiap penanda yang disebut di prompt pembuat soal harus muncul di sini: `Title:`, komentar `#`,
 * soal pilihan ganda, soal isian, jawaban alternatif dengan `|`, baris `Image:`, dan soal yang
 * teksnya lebih dari satu baris.
 */
export const TEMPLATE_CONTOH = `Title: IPA - Campuran Soal

# Baris yang diawali # adalah komentar, abaikan saja

# Gambar: tulis di baris Image: di dalam soal. Isinya boleh alamat online
#   (Image: https://...) atau nama berkas gambar di PC yang kamu pilih bersama
#   berkas .txt ini saat impor (Image: diagram.png). Nama berkasnya dicocokkan
#   otomatis, jadi huruf besar-kecil tidak masalah. Teks sesudah tanda | jadi
#   deskripsi gambar untuk pembaca layar. Maksimal 3 gambar per soal.
#   Untuk gambar online, tulis alamat langsung ke berkas gambarnya (bukan alamat
#   halaman web yang menampilkannya), misalnya berakhiran .jpg atau .png.

# Soal pilihan ganda: 4 opsi A-D + Answer: huruf
1. Organ tubuh utama yang berfungsi dalam sistem pernapasan manusia adalah?
A. Jantung
B. Paru-paru
C. Lambung
D. Ginjal
Answer: B

2. Proses pertukaran oksigen dan karbon dioksida di dalam tubuh disebut?
A. Pencernaan
B. Peredaran darah
C. Pernapasan
D. Pembuangan
Answer: C

# Soal boleh lebih dari satu baris. Semua baris sesudah baris nomor, sampai baris
# opsi pertama, tetap bagian dari soal dan pemisah barisnya ikut tampil di layar.
3. Perhatikan pernyataan berikut.
Air mendidih pada suhu 100 derajat Celsius dan membeku pada 0 derajat Celsius.
A. 50 dan 0
B. 80 dan 10
C. 100 dan 0
D. 120 dan 20
Answer: C

# Soal bergambar. Baris Image: di bawah ini sengaja dikomentari supaya template ini
# bisa langsung diimpor tanpa berkas gambar apa pun. Hapus tanda # di depannya
# kalau kamu sudah punya gambarnya.
4. Perhatikan gambar berikut. Bagian yang ditunjuk anak panah adalah?
# Image: alveolus.png | Diagram alveolus di dalam paru-paru
A. Bronkus
B. Alveolus
C. Trakea
D. Diafragma
Answer: B

# Soal isian singkat: tanpa opsi, langsung Answer: teks jawaban
5. Lambang kimia air adalah...
Answer: H2O

# Beberapa jawaban alternatif dipisah tanda | (salah satu saja sudah benar)
6. Satuan turunan SI untuk gaya adalah...
Answer: Newton | N
`;
