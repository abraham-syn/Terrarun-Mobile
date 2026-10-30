"use client";

/** Location points that could not reach the city yet.

The queue is written to localStorage only as AES-GCM ciphertext. The key is a
non-extractable CryptoKey kept in IndexedDB, so the plaintext trail never sits
in web storage and a page script cannot read the key material out. Where the
browser offers neither, nothing is persisted and the queue stays in memory.
*/

export type QueuedPoint = {
  runId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number | null;
  timestamp: string;
};

export type QueueCache = {
  read(): string | null;
  write(value: string | null): void;
};

const DB_NAME = "terrarun-offline";
const KEY_STORE = "keys";
const KEY_ID = "queue-key";
const QUEUE_PREFIX = "terrarun.queue.v1.";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

export async function sealPoints(points: QueuedPoint[], key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(points)));
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(cipher), iv.length);
  return toBase64(combined);
}

export async function openPoints(payload: string, key: CryptoKey): Promise<QueuedPoint[]> {
  try {
    const bytes = fromBase64(payload);
    if (bytes.length <= 12) return [];
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    const parsed = JSON.parse(decoder.decode(plain)) as QueuedPoint[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // A tampered or stale payload is simply dropped, never surfaced as a crash.
    return [];
  }
}

export async function loadPoints(cache: QueueCache, key: CryptoKey): Promise<QueuedPoint[]> {
  const payload = cache.read();
  return payload ? openPoints(payload, key) : [];
}

export async function savePoints(cache: QueueCache, points: QueuedPoint[], key: CryptoKey): Promise<void> {
  cache.write(points.length ? await sealPoints(points, key) : null);
}

function openKeyDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(KEY_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getQueueKey(): Promise<CryptoKey | null> {
  if (typeof indexedDB === "undefined" || typeof crypto === "undefined" || !crypto.subtle) return null;
  try {
    const db = await openKeyDatabase();
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const request = db.transaction(KEY_STORE, "readonly").objectStore(KEY_STORE).get(KEY_ID);
      request.onsuccess = () => resolve(request.result as CryptoKey | undefined);
      request.onerror = () => reject(request.error);
    });
    if (existing) return existing;
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(KEY_STORE, "readwrite").objectStore(KEY_STORE).put(key, KEY_ID);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
    return key;
  } catch {
    return null;
  }
}

export function userQueueCache(userId: string): QueueCache {
  const name = `${QUEUE_PREFIX}${userId}`;
  return {
    read: () => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    write: (value) => {
      try {
        if (value) window.localStorage.setItem(name, value);
        else window.localStorage.removeItem(name);
      } catch {
        // Storage might be full or blocked; the in-memory queue still works.
      }
    },
  };
}
