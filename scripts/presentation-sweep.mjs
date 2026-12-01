/**
 * Menyapu seluruh kuis contoh, soal demi soal, pada ukuran layar proyektor.
 *
 * Satu soal bisa muat dan soal berikutnya terpotong, jadi memeriksa satu soal buatan tidak cukup.
 * Skrip ini memakai "Coba contoh" (23 soal asli aplikasi), memulai presentasi, lalu berpindah soal
 * sampai habis sambil mengukur apakah isi `.question-area` melewati ruang yang tersedia dan apakah
 * baris opsi terakhir tertutup bar kontrol.
 *
 * Dijalankan dengan `npm run check:presentation` (build dulu, lalu skrip ini). Tangkapan layar
 * soal yang meluber ditulis ke `.browser-check/presentation-sweep-<lebar>x<tinggi>-soal-<n>.png`.
 */
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { killTree, openChrome, sleep, startPreview, waitForUrl } from './lib/cdp.mjs';

const PORT = Number(process.env.BROWSER_CHECK_PORT ?? 4180);
const APP = `http://localhost:${PORT}/`;
const OUT = '.browser-check';
const DEBUG_PORT = Number(process.env.BROWSER_CHECK_DEBUG_PORT ?? 9334);
const VIEWPORTS = [
  { width: 1280, height: 720, name: '1280x720' },
  { width: 1024, height: 768, name: '1024x768' },
];

if (!existsSync('dist/index.html')) {
  console.error('dist/ belum ada. Jalankan `npm run build` lebih dulu (atau `npm run check:presentation`).');
  process.exit(1);
}

const profile = join(tmpdir(), `quizboard-sweep-${process.pid}`);
const preview = startPreview(PORT);

let browser;
const cleanup = () => {
  browser?.close();
  killTree(preview);
  rmSync(profile, { recursive: true, force: true });
};
process.on('exit', cleanup);
process.on('SIGINT', () => process.exit(130));

const measure = `(() => {
  const area = document.querySelector('.question-area');
  const cards = [...document.querySelectorAll('.answer-card')];
  const last = cards[cards.length - 1] ?? document.querySelector('.short-answer-card');
  const grid = document.querySelector('.answer-grid') ?? document.querySelector('.short-answer-card');
  const number = document.querySelector('.pres-counter')?.textContent ?? '';
  const stem = document.querySelector('.question-text')?.innerText ?? '';
  return {
    number: number.trim(),
    stem: stem.replace(/\\s+/g, ' ').slice(0, 60),
    overflowX: document.scrollingElement.scrollWidth - window.innerWidth,
    areaScroll: area ? area.scrollHeight : 0,
    areaClient: area ? area.clientHeight : 0,
    areaBottom: area ? Math.round(area.getBoundingClientRect().bottom) : 0,
    gridBottom: grid ? Math.round(grid.getBoundingClientRect().bottom) : 0,
    lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : 0,
  };
})()`;

try {
  if (!(await waitForUrl(APP))) throw new Error(`vite preview tidak menjawab di ${APP}`);

  browser = await openChrome({ debugPort: DEBUG_PORT, profileDir: profile });
  if (!browser) throw new Error('Chrome tidak ditemukan atau tidak bisa dihubungi');
  const { evaluate, waitFor, metrics, screenshot } = browser;

  /** Membuka kuis contoh dari awal, sampai soal pertama tampil di layar presentasi. */
  const startDemo = async () => {
    await evaluate('localStorage.clear(); true');
    await browser.send('Page.reload', { ignoreCache: true });
    await waitFor("!!document.querySelector('.btn')", 'layar impor');
    const clicked = await evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find((item) => /Coba contoh/i.test(item.textContent));
      if (!button) return false;
      button.click();
      return true;
    })()`);
    if (!clicked) throw new Error('tombol "Coba contoh" tidak ada');
    await waitFor("!!document.querySelector('.start-btn')", 'layar Siap', 25000);
    await evaluate("document.querySelector('.start-btn').click()");
    await waitFor("!!document.querySelector('.teacher-controls')", 'bar kontrol');
    await waitFor("!!document.querySelector('.question-area')", 'soal pertama', 25000);
    await sleep(300);
  };

  await browser.send('Page.navigate', { url: APP });
  await startDemo();

  const questionCount = await evaluate("Number((document.querySelector('.pres-counter')?.textContent ?? '0/0').split('/')[1].trim())");
  console.log(`Kuis contoh berisi ${questionCount} soal.\n`);

  const problems = [];
  for (const [viewportIndex, viewport] of VIEWPORTS.entries()) {
    if (viewportIndex > 0) await startDemo();
    await metrics(viewport.width, viewport.height);
    await sleep(500);
    console.log(`Ukuran ${viewport.name}`);

    let previous = '';
    let tightest = null;
    for (let index = 1; index <= questionCount; index++) {
      await waitFor(
        `(() => {
          const counter = (document.querySelector('.pres-counter')?.textContent ?? '').trim();
          return counter.startsWith('${String(index).padStart(2, '0')}');
        })()`,
        `soal ${index}`,
        20000,
      );
      await sleep(450);

      const measured = await evaluate(measure);
      const clipped = measured.areaScroll > measured.areaClient + 1 || measured.lastBottom > measured.areaBottom + 1;
      const horizontal = measured.overflowX > 0;
      // Jarak antara opsi terakhir dan dasar area soal: inilah ruang yang tersisa sebelum bar
      // kontrol. `scrollHeight` selalu minimal sebesar `clientHeight`, jadi ia tidak bisa dipakai
      // untuk melihat seberapa sesak isinya.
      const slack = measured.areaBottom - measured.lastBottom;
      if (!tightest || slack < tightest.slack) tightest = { index, slack, stem: measured.stem };

      if (clipped || horizontal) {
        problems.push({ viewport: viewport.name, index, ...measured });
        const label = `soal ${index}`;
        console.log(`  LUBER ${label}: isi ${measured.areaScroll} > ruang ${measured.areaClient}, opsi bawah ${measured.lastBottom} vs ${measured.areaBottom}`);
        console.log(`        "${measured.stem}"`);
        await screenshot(OUT, `presentation-sweep-${viewport.name}-soal-${index}`);
      } else if (index % 6 === 0) {
        console.log(`  ${index}/${questionCount} soal muat`);
      }

      previous = measured.number;
      if (index === questionCount) break;

      // Lewati soal lewat tombol bar kontrol; transisinya 750 ms sebelum soal berikutnya masuk.
      await evaluate(`(() => {
        const button = [...document.querySelectorAll('.teacher-controls button')]
          .find((item) => item.getAttribute('aria-label') === 'Soal berikutnya');
        button?.click();
        return true;
      })()`);
      await sleep(1100);
    }
    if (tightest) {
      console.log(`  paling sempit: soal ${tightest.index}, sisa ${tightest.slack} px di atas bar kontrol`);
      console.log(`        "${tightest.stem}"`);
    }
    console.log(`  selesai ${viewport.name} (soal terakhir ${previous})`);
  }

  if (problems.length === 0) {
    console.log('\nSemua soal kuis contoh muat di seluruh ukuran yang diuji.');
  } else {
    console.log(`\n${problems.length} soal meluber. Tangkapan layarnya di ${OUT}/.`);
    for (const problem of problems) {
      console.log(`- ${problem.viewport} soal ${problem.index}: "${problem.stem}"`);
    }
    process.exitCode = 1;
  }
} catch (error) {
  console.error('\nGagal menyapu presentasi:', error);
  process.exitCode = 1;
} finally {
  cleanup();
}
