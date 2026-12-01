/**
 * Pemeriksaan tata letak presentasi di peramban sungguhan.
 *
 * Skrip ini menjalankan hasil build di Chrome headless, menanam satu sesi berisi soal dua baris
 * bergambar, lalu mengukur hal-hal yang tidak bisa dilihat `tsc`: apakah teks multi-baris utuh,
 * apakah gambar kembali dari IndexedDB sesudah halaman dimuat ulang, apakah ada baris opsi yang
 * terpotong di tiap ukuran layar proyektor, dan apakah aplikasi masih terbuka tanpa jaringan.
 *
 * Dijalankan dengan `npm run check:browser` (build dulu, lalu skrip ini). Chrome dicari lewat
 * `CHROME_PATH`, lalu lokasi pemasangan biasa; skrip berhenti dengan pesan jelas kalau tidak ada.
 * Tangkapan layar ditulis ke `.browser-check/` supaya bisa dilihat langsung, dan seluruh proses
 * (preview, Chrome, profil sementara) dimatikan lagi di akhir.
 */
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { killTree, openChrome, sleep, startPreview, waitForUrl } from './lib/cdp.mjs';

const PORT = Number(process.env.BROWSER_CHECK_PORT ?? 4179);
const APP = `http://localhost:${PORT}/`;
const OUT = '.browser-check';
const DEBUG_PORT = Number(process.env.BROWSER_CHECK_DEBUG_PORT ?? 9333);

const VIEWPORTS = [
  { width: 1280, height: 800, name: '1280x800' },
  { width: 1280, height: 720, name: '1280x720' },
  { width: 1024, height: 768, name: '1024x768' },
  { width: 768, height: 1024, name: '768x1024' },
];

const failures = [];
function check(condition, message) {
  if (condition) {
    console.log(`  ok    ${message}`);
  } else {
    console.log(`  GAGAL ${message}`);
    failures.push(message);
  }
}

if (!existsSync('dist/index.html')) {
  console.error('dist/ belum ada. Jalankan `npm run build` lebih dulu (atau `npm run check:browser`).');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const profile = join(tmpdir(), `quizboard-browser-check-${process.pid}`);

const preview = startPreview(PORT);

let browser;
const cleanup = () => {
  browser?.close();
  killTree(preview);
  rmSync(profile, { recursive: true, force: true });
};
process.on('exit', cleanup);
process.on('SIGINT', () => process.exit(130));

try {
  if (!(await waitForUrl(APP))) throw new Error(`vite preview tidak menjawab di ${APP}`);

  browser = await openChrome({ debugPort: DEBUG_PORT, profileDir: profile });
  if (!browser) throw new Error('Chrome tidak ditemukan atau tidak bisa dihubungi');
  const { evaluate, waitFor, metrics, screenshot } = browser;

  // Build baru harus diuji, bukan build yang masih tersimpan di cache service worker.
  await browser.send('Page.navigate', { url: APP });
  await waitFor("document.readyState === 'complete'", 'halaman pertama');
  await evaluate(`(async () => {
    for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
    for (const name of await caches.keys()) await caches.delete(name);
    return true;
  })()`);

  const seed = `(async () => {
    const stem = 'Bacalah petunjuk berikut.\\nKemudian tentukan pernyataan yang benar.';
    const question = {
      id: 1,
      type: 'multiple-choice',
      text: stem,
      options: [
        'Pernyataan pertama',
        'Pernyataan kedua yang sengaja dibuat panjang supaya membungkus ke baris berikutnya di layar proyektor',
        'Pernyataan ketiga',
        'Pernyataan keempat',
      ],
      correctAnswer: 1,
      images: [{ source: 'grafik.png', origin: 'local', src: '', alt: 'Grafik' }],
    };
    const second = {
      id: 2,
      type: 'short-answer',
      text: 'Sebutkan dua contoh.\\nTulis jawabanmu di buku.',
      acceptedAnswers: ['contoh'],
    };
    const quiz = { title: 'Kuis Uji Tampilan', questions: [question, second], originalQuestions: [question, second] };
    localStorage.setItem('quizboard.session.v1', JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      quiz,
      config: { mode: 'practice', timerDuration: 60, shortAnswerTimerDuration: 60, soundEnabled: false },
      currentQuestion: 0,
      wasPresenting: true,
    }));

    // Sesi di localStorage sengaja tanpa Data URL: gambar yang tampil sesudah muat ulang berarti
    // hidrasi dari IndexedDB benar-benar bekerja.
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280"><rect width="480" height="280" fill="#3f6b8f"/><circle cx="150" cy="140" r="80" fill="#f0c04a"/><text x="300" y="150" font-size="30" fill="white" text-anchor="middle">GRAFIK</text></svg>';
    const dataUrl = 'data:image/svg+xml;base64,' + btoa(svg);
    const key = 'grafik.png\\u0000Grafik\\u0000' + stem;
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('quizboard', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('session-images')) db.createObjectStore('session-images');
      };
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction('session-images', 'readwrite');
        transaction.objectStore('session-images').put({ [key]: dataUrl }, 'images');
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
      };
      request.onerror = () => reject(request.error);
    });
    return true;
  })()`;
  await evaluate(seed);

  await browser.send('Page.reload', { ignoreCache: true });
  await waitFor("!!document.querySelector('.btn')", 'layar impor');
  const resumed = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((item) => /Lanjutkan/i.test(item.textContent));
    if (!button) return false;
    button.click();
    return true;
  })()`);

  console.log('\nSesi tersimpan');
  check(resumed, 'kartu "Lanjutkan kuis terakhir" tampil dan bisa ditekan');

  await waitFor("!!document.querySelector('.teacher-controls')", 'bar kontrol presentasi');
  await waitFor("!!document.querySelector('.question-area')", 'soal pertama', 25000);
  await sleep(500);

  console.log('\nPresentasi');
  await metrics(1280, 800);
  await sleep(400);

  const controls = await evaluate("[...document.querySelectorAll('.teacher-controls button')].length");
  check(controls === 9, `bar kontrol punya 9 tombol (terukur ${controls})`);

  const stem = await evaluate(`(() => {
    const element = document.querySelector('.question-text');
    if (!element) return null;
    return { whiteSpace: getComputedStyle(element).whiteSpace, text: element.innerText };
  })()`);
  check(!!stem && stem.whiteSpace === 'pre-line', 'teks soal memakai pre-line');
  check(!!stem && stem.text.includes('\n'), 'baris kedua soal ikut tampil, bukan hanya baris pertama');

  const figure = await evaluate(`(() => {
    const image = document.querySelector('img[src^="data:image/svg"]');
    if (!image) return null;
    return { width: image.naturalWidth, height: image.naturalHeight };
  })()`);
  check(!!figure && figure.width === 480 && figure.height === 280, 'gambar kembali dari IndexedDB sesudah muat ulang');

  const swipe = await evaluate(`(() => {
    const figure = document.querySelector('.question-figure');
    const text = document.querySelector('.question-text');
    if (!figure || !text) return null;
    const f = figure.getBoundingClientRect();
    const t = text.getBoundingClientRect();
    return {
      figureRight: Math.round(f.right),
      textLeft: Math.round(t.left),
      width: Math.round(f.width),
      height: Math.round(f.height),
    };
  })()`);
  check(!!swipe && swipe.figureRight <= swipe.textLeft, 'gambar di kolom kiri, soal di kolom kanan');
  check(
    !!swipe && Math.abs(swipe.width - swipe.height) <= 2,
    `panggung gambar persegi 1:1 (${swipe?.width}x${swipe?.height})`,
  );

  for (const viewport of VIEWPORTS) {
    await metrics(viewport.width, viewport.height);
    await sleep(600);

    const layout = await evaluate(`(() => {
      const area = document.querySelector('.question-area');
      const cards = [...document.querySelectorAll('.answer-card')];
      const last = cards[cards.length - 1];
      return {
        overflowX: document.scrollingElement.scrollWidth - window.innerWidth,
        areaScroll: area ? area.scrollHeight : 0,
        areaClient: area ? area.clientHeight : 0,
        lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : 0,
        areaBottom: area ? Math.round(area.getBoundingClientRect().bottom) : 0,
        options: cards.length,
      };
    })()`);

    console.log(`\nLayar ${viewport.name}`);
    check(layout.overflowX <= 0, `tidak ada geser horizontal (${layout.overflowX} px)`);
    check(layout.options === 4, `empat opsi dirender (terukur ${layout.options})`);
    check(
      layout.areaScroll <= layout.areaClient + 1,
      `isi soal muat di area soal (${layout.areaScroll} <= ${layout.areaClient})`,
    );
    check(
      layout.lastBottom <= layout.areaBottom + 1,
      `opsi terakhir tidak terpotong (bawah ${layout.lastBottom} <= ${layout.areaBottom})`,
    );

    // Di layar desktop gambar harus tetap di kiri dan tetap persegi, bukan cuma muat.
    if (viewport.width >= 1101) {
      const side = await evaluate(`(() => {
        const figure = document.querySelector('.question-figure');
        const text = document.querySelector('.question-text');
        if (!figure || !text) return null;
        const f = figure.getBoundingClientRect();
        const t = text.getBoundingClientRect();
        return { figureRight: Math.round(f.right), textLeft: Math.round(t.left), width: Math.round(f.width), height: Math.round(f.height) };
      })()`);
      check(!!side && side.figureRight <= side.textLeft, `gambar di kiri, teks di kanan`);
      check(!!side && Math.abs(side.width - side.height) <= 2, `panggung gambar persegi (${side?.width}x${side?.height})`);
    }

    await screenshot(OUT, `presentation-${viewport.name}`);
  }

  // Papan ketik: panah kanan harus sama dengan tombol "Soal berikutnya".
  console.log('\nPintasan');
  const beforeKey = await evaluate("(document.querySelector('.pres-counter')?.textContent ?? '').trim()");
  await browser.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: 'ArrowRight',
    code: 'ArrowRight',
    windowsVirtualKeyCode: 39,
    nativeVirtualKeyCode: 39,
  });
  await browser.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'ArrowRight',
    code: 'ArrowRight',
    windowsVirtualKeyCode: 39,
    nativeVirtualKeyCode: 39,
  });
  await sleep(1400);
  const afterKey = await evaluate("(document.querySelector('.pres-counter')?.textContent ?? '').trim()");
  check(
    beforeKey !== afterKey && afterKey.startsWith('02'),
    `panah kanan pindah ke soal berikutnya (${beforeKey} -> ${afterKey})`,
  );

  // Terakhir: tanpa jaringan. Service worker harus menyajikan halaman yang sudah di-precache.
  await metrics(1280, 800);
  await sleep(300);
  await browser.send('Page.reload', { ignoreCache: false });
  await waitFor("document.readyState === 'complete'", 'muat ulang sebelum offline');
  const worker = await evaluate("navigator.serviceWorker.ready.then((r) => !!r.active).catch(() => false)");
  check(worker, 'service worker aktif');
  await sleep(800);

  await browser.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await browser.send('Page.reload', { ignoreCache: false });
  await sleep(2000);
  const offline = await evaluate(`(() => ({
    rootChildren: document.querySelector('#root')?.children.length ?? 0,
    text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 80),
  }))()`);
  console.log('\nTanpa jaringan');
  check(offline.rootChildren > 0, `aplikasi tetap tampil (${offline.text || 'kosong'})`);
  await screenshot(OUT, 'offline-reload');
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error));
  console.error('\nGagal menjalankan pemeriksaan:', error);
} finally {
  cleanup();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} pemeriksaan gagal. Tangkapan layar ada di ${OUT}/.`);
  process.exit(1);
}
console.log(`\nSemua pemeriksaan lulus. Tangkapan layar ada di ${OUT}/.`);
