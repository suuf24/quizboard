/**
 * Penyimpanan data gambar sesi.
 *
 * Gambar lokal yang ikut sesi berisi Data URL, dan satu foto 1600 px sudah memakan sekitar 200 KB
 * karakter. Plafon localStorage sekitar 5 MB dibagi seluruh situs, jadi dua puluh soal bergambar
 * gampang melewatinya dan gambar dibuang diam-diam. IndexedDB punya kuota puluhan MB, jadi hanya
 * Data URL gambar yang pindah ke sana; kuis, setelan, dan posisi soal tetap di localStorage.
 *
 * Semua fungsi di sini selalu bisa gagal tanpa melempar: peramban privat atau kuota penuh cukup
 * membuat gambar tidak tersimpan, bukan membuat aplikasi berhenti.
 */

const DB_NAME = 'quizboard';
const DB_VERSION = 1;
const STORE_NAME = 'session-images';
/** Satu slot, sama seperti sesi di localStorage. */
const RECORD_KEY = 'images';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });

  return dbPromise;
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | null,
): Promise<T | null> {
  return openDatabase().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const transaction = db.transaction(STORE_NAME, mode);
          const request = work(transaction.objectStore(STORE_NAME));
          if (!request) {
            resolve(null);
            return;
          }
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
          transaction.onabort = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

/** Menyimpan data gambar, dikunci per soal + nama berkas. true kalau benar-benar tertulis. */
export async function saveImageData(entries: Record<string, string>): Promise<boolean> {
  const written = await runTransaction<IDBValidKey>('readwrite', (store) => store.put(entries, RECORD_KEY));
  return written !== null;
}

/** Membaca data gambar sesi terakhir, atau null kalau belum ada atau tidak bisa dibaca. */
export async function loadImageData(): Promise<Record<string, string> | null> {
  const stored = await runTransaction<unknown>('readonly', (store) => store.get(RECORD_KEY));
  if (typeof stored !== 'object' || stored === null) return null;

  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(stored as Record<string, unknown>)) {
    if (typeof value === 'string') entries[key] = value;
  }
  return entries;
}

export async function clearImageData(): Promise<void> {
  await runTransaction<undefined>('readwrite', (store) => store.delete(RECORD_KEY));
}
