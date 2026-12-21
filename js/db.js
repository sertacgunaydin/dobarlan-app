// IndexedDB Medya Deposu — Fotoğraflar, GIF'ler ve kısa videolar için istemci tarafı depolama
import { blobToBase64, base64ToBlob } from './utils.js';

const DB_NAME = 'dobarlan_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'media';

let dbPromise = null;
const objectUrlCache = new Map();

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function saveMedia(id, blob, meta = {}) {
  const db = await openDB();
  // Eski cached ObjectURL'yi temizle
  if (objectUrlCache.has(id)) {
    URL.revokeObjectURL(objectUrlCache.get(id));
    objectUrlCache.delete(id);
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      id,
      blob,
      mimeType: blob.type || meta.mimeType || 'image/jpeg',
      kind: meta.kind || (blob.type?.startsWith('video/') ? 'video' : 'image'),
      updatedAt: Date.now()
    });
    tx.oncomplete = () => resolve(id);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMediaRecord(id) {
  if (!id) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function getMediaUrl(id) {
  if (!id) return null;
  if (objectUrlCache.has(id)) return objectUrlCache.get(id);
  const rec = await getMediaRecord(id);
  if (!rec || !rec.blob) return null;
  const url = URL.createObjectURL(rec.blob);
  objectUrlCache.set(id, url);
  return url;
}

export async function deleteMedia(id) {
  if (!id) return;
  if (objectUrlCache.has(id)) {
    URL.revokeObjectURL(objectUrlCache.get(id));
    objectUrlCache.delete(id);
  }
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllMedia() {
  for (const url of objectUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlCache.clear();
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Yedekleme için tüm IndexedDB medyalarını Base64 sözlüğüne çevirir
export async function exportAllMediaAsBase64(maxSingleBytes = 8 * 1024 * 1024) {
  const db = await openDB();
  const records = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });

  const out = {};
  for (const rec of records) {
    if (!rec.blob || rec.blob.size > maxSingleBytes) continue;
    const dataUrl = await blobToBase64(rec.blob);
    out[rec.id] = {
      dataUrl,
      mimeType: rec.mimeType,
      kind: rec.kind
    };
  }
  return out;
}

export async function importMediaFromBase64(mediaMap = {}) {
  const entries = Object.entries(mediaMap);
  for (const [id, item] of entries) {
    if (!item?.dataUrl) continue;
    const blob = base64ToBlob(item.dataUrl);
    await saveMedia(id, blob, { mimeType: item.mimeType, kind: item.kind });
  }
}
