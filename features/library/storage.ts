import { emptyLibrary, LibraryError, type Library } from "./model";

// One versioned guest document keeps item and membership changes atomic.
// Close each connection after the transaction so upgrades aren't blocked by idle tabs.
function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("neolist", 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("guests");
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new LibraryError("Close other WAHHList tabs, then retry."));
    };
  });
}

async function transact(next?: Library) {
  const db = await openDatabase();
  try {
    return await new Promise<Library>((resolve, reject) => {
      const tx = db.transaction("guests", next ? "readwrite" : "readonly");
      const store = tx.objectStore("guests");
      const request = store.get("local");
      let current: Library;
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(next ?? current);
      request.onsuccess = () => {
        current = request.result ?? emptyLibrary();
        if (!next) return;
        if (current.revision !== next.revision - 1) {
          reject(new LibraryError("Your library changed in another tab. Refresh before saving again."));
          tx.abort();
          return;
        }
        store.put(next, "local");
      };
    });
  } finally {
    db.close();
  }
}

export const guestRepository = {
  load: () => transact(),
  save: (next: Library) => transact(next),
};

// Account copies use separate keys and never replace the guest document.
export async function accountRecord<T>(userId: string, value?: T, expected?: T): Promise<T | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction("guests", value === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("guests");
      const key = "account:" + userId;
      const request = store.get(key);
      request.onsuccess = () => {
        if (value === undefined) return;
        if (JSON.stringify(request.result) !== JSON.stringify(expected)) {
          reject(new LibraryError("Account data changed in another tab. Refresh before editing."));
          tx.abort();
          return;
        }
        store.put(value, key);
      };
      tx.oncomplete = () => resolve(value ?? request.result as T | undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
