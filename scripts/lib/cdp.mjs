/**
 * Pembungkus kecil Chrome DevTools Protocol untuk skrip pemeriksaan.
 *
 * Dipakai `scripts/browser-check.mjs` dan `scripts/presentation-sweep.mjs`: keduanya perlu
 * membuka Chrome headless, menjalankan JavaScript di halaman, mengatur ukuran layar, dan
 * menyimpan tangkapan layar. Tanpa satu tempat, setiap skrip akan menyalin ~100 baris yang sama.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export { sleep };

export function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;

  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

export function killTree(child) {
  if (!child || child.killed) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

/**
 * Menjalankan `vite preview` untuk hasil build. Langsung lewat Node (`node_modules/vite/bin`),
 * bukan `npx`: di Windows `npx.cmd` hanya bisa dijalankan dengan `shell: true`, dan itu membuat
 * argumen digabung mentah ke satu baris perintah.
 */
export function startPreview(port) {
  const viteBin = join('node_modules', 'vite', 'bin', 'vite.js');
  if (existsSync(viteBin)) {
    return spawn(process.execPath, [viteBin, 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
  }
  return spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
}

export async function waitForUrl(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      /* server belum siap */
    }
    await sleep(200);
  }
  return false;
}

/**
 * Menjalankan Chrome headless dan menyambung ke halaman pertamanya.
 * Mengembalikan `null` kalau Chrome tidak bisa dihubungi atau halaman tidak pernah terbuka.
 */
export async function openChrome({ debugPort, profileDir, width = 1280, height = 800 }) {
  const executable = findChrome();
  if (!executable) return null;

  const chrome = spawn(executable, [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    `--window-size=${width},${height}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let page;
  for (let i = 0; i < 60 && !page; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      page = (await res.json()).find((target) => target.type === 'page');
    } catch {
      /* Chrome belum siap */
    }
    if (!page) await sleep(250);
  }
  if (!page) {
    killTree(chrome);
    return null;
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let seq = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, (message) =>
        message.error ? reject(new Error(`${method}: ${JSON.stringify(message.error)}`)) : resolve(message.result),
      );
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  };

  const waitFor = async (expression, label, timeoutMs = 20000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evaluate(expression)) return;
      await sleep(150);
    }
    throw new Error(`menunggu ${label} melebihi ${timeoutMs} ms`);
  };

  const metrics = (w, h) =>
    send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });

  /** Tangkapan layar disimpan ke `outputDir` supaya hasilnya bisa dilihat langsung. */
  const screenshot = async (outputDir, name) => {
    mkdirSync(outputDir, { recursive: true });
    const result = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outputDir, `${name}.png`), Buffer.from(result.data, 'base64'));
  };

  const close = () => {
    try {
      ws.close();
    } catch {
      /* sudah tertutup */
    }
    killTree(chrome);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  return { send, evaluate, waitFor, metrics, screenshot, close };
}
