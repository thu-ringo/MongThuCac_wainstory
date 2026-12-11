export type PendingNote = { key: string; userId: string; body: unknown; chapterId: string };
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('cham-trang-local', 2);
    req.onupgradeneeded = () => {
      for (const name of ['notes', 'drafts'])
        if (!req.result.objectStoreNames.contains(name))
          req.result.createObjectStore(name, { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function queued(userId: string): Promise<PendingNote[]> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction('notes').objectStore('notes').getAll();
      req.onsuccess = () =>
        resolve((req.result as PendingNote[]).filter((x) => x.userId === userId));
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
export async function enqueue(item: PendingNote) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('notes', 'readwrite');
      tx.objectStore('notes').put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function dequeue(key: string) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('notes', 'readwrite');
      tx.objectStore('notes').delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
type LocalDraft = { key: string; userId: string; body: unknown };
export async function localDrafts(userId: string): Promise<LocalDraft[]> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction('drafts').objectStore('drafts').getAll();
      req.onsuccess = () =>
        resolve((req.result as LocalDraft[]).filter((x) => x.userId === userId));
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
export async function putDraft(userId: string, chapterId: string, body: unknown) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite');
      tx.objectStore('drafts').put({ key: userId + ':' + chapterId, userId, body });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function dropDraft(userId: string, chapterId: string) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite');
      tx.objectStore('drafts').delete(userId + ':' + chapterId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function clearUser(userId: string) {
  for (const n of await queued(userId)) await dequeue(n.key);
  for (const d of await localDrafts(userId))
    await dropDraft(userId, d.key.slice(userId.length + 1));
}
