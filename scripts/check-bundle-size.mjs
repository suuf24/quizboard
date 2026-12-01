/**
 * Pagar ukuran hasil build. Aplikasi ini dibuka di PC lab, dan berkas JS-nya dulu sekitar 281 KB
 * teks. Batas di bawah bukan angka keramat: ia hanya memastikan penambahan berikutnya terlihat
 * sebagai kesalahan CI, bukan sebagai satu kalimat di catatan rilis.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ASSET_DIR = 'dist/assets';
const MAX_JS_BYTES = 420 * 1024;

let files;
try {
  files = readdirSync(ASSET_DIR).filter((name) => name.endsWith('.js'));
} catch {
  console.error(`Tidak menemukan ${ASSET_DIR}. Jalankan npm run build lebih dulu.`);
  process.exit(1);
}

let total = 0;
for (const name of files) {
  const size = statSync(join(ASSET_DIR, name)).size;
  total += size;
  console.log(`${name} ${(size / 1024).toFixed(1)} KB`);
}

console.log(`Total JS ${(total / 1024).toFixed(1)} KB (batas ${(MAX_JS_BYTES / 1024).toFixed(0)} KB)`);

if (total > MAX_JS_BYTES) {
  console.error('Hasil build melewati batas ukuran. Periksa dependensi baru sebelum digabung.');
  process.exit(1);
}
