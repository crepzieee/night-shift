// Shared notes storage. Uses the artifact db capability when available, else localStorage on this device.
const LS = (k) => `ns-${k}-local`;
let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      try {
        if (!window.claude || typeof window.claude.use !== 'function') return null;
        const db = await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 12000))]);
        return db || null;
      } catch { return null; }
    })();
  }
  return dbPromise;
}

function lsRead(name) {
  try { return JSON.parse(localStorage.getItem(LS(name)) || '[]'); } catch { return []; }
}
function lsWrite(name, arr) {
  try { localStorage.setItem(LS(name), JSON.stringify(arr.slice(0, 200))); } catch {}
}

const clean = (d, id) => ({
  id,
  text: String(d.text || '').slice(0, 300),
  name: String(d.name || '').slice(0, 40),
  at: Number(d.at) || 0,
});

export const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Live list. cb({ items, shared: bool, error?: bool }). Returns unsubscribe.
export function watch(name, cb, limit = 80) {
  let done = false, unsub = null, gotData = false;
  const local = () => cb({ items: lsRead(name), shared: false });
  const timer = setTimeout(() => { if (!gotData) { gotData = true; cb({ items: lsRead(name), shared: false, slow: true }); } }, 10000);
  getDb().then((db) => {
    if (done) return;
    if (!db) { clearTimeout(timer); gotData = true; local(); return; }
    try {
      const q = db.collection(name).orderBy('at', 'desc').limit(limit);
      unsub = q.onSnapshot(
        (snap) => {
          clearTimeout(timer); gotData = true;
          const items = (snap.docs || []).map((d) => clean(d.data() || {}, d.id));
          cb({ items, shared: true });
        },
        () => { clearTimeout(timer); gotData = true; cb({ items: lsRead(name), shared: false, error: true }); }
      );
    } catch {
      clearTimeout(timer); gotData = true; local();
    }
  });
  return () => { done = true; clearTimeout(timer); try { unsub && unsub(); } catch {} };
}

export async function fetchList(name, limit = 100) {
  const db = await getDb();
  if (!db) return { items: lsRead(name), shared: false };
  try {
    const snap = await Promise.race([
      db.collection(name).orderBy('at', 'desc').limit(limit).get(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000)),
    ]);
    return { items: (snap.docs || []).map((d) => clean(d.data() || {}, d.id)), shared: true };
  } catch {
    return { items: lsRead(name), shared: false, error: true };
  }
}

// Add an entry. Returns { ok, shared, id }.
export async function add(name, entry) {
  const id = rid();
  const doc = { text: String(entry.text).slice(0, 300), name: String(entry.name || '').slice(0, 40), at: Date.now() };
  const db = await getDb();
  if (db) {
    try {
      await Promise.race([
        db.collection(name).doc(id).set(doc),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000)),
      ]);
      return { ok: true, shared: true, id };
    } catch {}
  }
  const arr = lsRead(name);
  arr.unshift({ id, ...doc });
  lsWrite(name, arr);
  return { ok: true, shared: false, id };
}

export function mine(name) {
  try { return new Set(JSON.parse(localStorage.getItem(`ns-${name}-mine`) || '[]')); } catch { return new Set(); }
}
export function remember(name, id) {
  try {
    const s = [...mine(name), id].slice(-100);
    localStorage.setItem(`ns-${name}-mine`, JSON.stringify(s));
  } catch {}
}
