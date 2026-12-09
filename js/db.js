// Thin IndexedDB wrapper. All data lives on the device; nothing is sent anywhere.

const DB_NAME = 'expense-tracker';
const DB_VERSION = 1;

// store name -> keyPath
export const STORES = {
  categories: 'id',
  transactions: 'id',
  recurring: 'id',
  merchants: 'key',
  settings: 'key',
};

let dbPromise;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, keyPath] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath });
          if (name === 'transactions') store.createIndex('date', 'date');
        }
      }
      // Future schema changes: check req.oldVersion here and migrate.
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(storeName, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const db = {
  getAll: (store) => run(store, 'readonly', (s) => s.getAll()),
  put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
  putMany: (store, values) => run(store, 'readwrite', (s) => { values.forEach((v) => s.put(v)); }),
  delete: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
  clear: (store) => run(store, 'readwrite', (s) => s.clear()),
  /**
   * Replace the contents of every store in ONE transaction. If any write fails,
   * the browser rolls the whole thing back, so existing data is never half-erased.
   */
  replaceAll: async (rowsByStore) => {
    const db = await open();
    const names = Object.keys(STORES);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(names, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Save was cancelled'));
      try {
        for (const name of names) {
          const s = tx.objectStore(name);
          s.clear();
          for (const row of rowsByStore[name] || []) s.put(row);
        }
      } catch (err) {
        tx.abort();
        reject(err);
      }
    });
  },
};
