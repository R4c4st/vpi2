/* Stockage local IndexedDB.
   Pour faire évoluer le schéma : incrémenter VERSION et ajouter un bloc dans upgrade(). */
const NAME = 'snapnote', VERSION = 1;
let db = null;

function upgrade(d, oldVersion) {
  if (oldVersion < 1) {
    d.createObjectStore('projects', { keyPath: 'id' });
    d.createObjectStore('photos', { keyPath: 'id' }).createIndex('project', 'projectId');
    d.createObjectStore('audio', { keyPath: 'id' }).createIndex('project', 'projectId');
    d.createObjectStore('icons', { keyPath: 'id' });
  }
  // if (oldVersion < 2) { … prochaine évolution … }
}

const p = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const st = (s, m = 'readonly') => db.transaction(s, m).objectStore(s);

export const DB = {
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = e => upgrade(r.result, e.oldVersion);
      r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); res(); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('base verrouillée par un autre onglet'));
    });
  },
  all: s => p(st(s).getAll()),
  get: (s, id) => p(st(s).get(id)),
  put: (s, v) => p(st(s, 'readwrite').put(v)),
  del: (s, id) => p(st(s, 'readwrite').delete(id)),
  count: s => p(st(s).count()),
  ofProject: (s, pid) => p(st(s).index('project').getAll(pid)),
  async photosOf(pid) {
    const a = await this.ofProject('photos', pid);
    return a.sort((x, y) => (x.order ?? x.created) - (y.order ?? y.created));
  },
  async audioOf(pid) { return (await this.ofProject('audio', pid)).sort((x, y) => x.created - y.created); },
  async deleteProject(pid) {
    const tx = db.transaction(['projects', 'photos', 'audio'], 'readwrite');
    for (const s of ['photos', 'audio']) {
      const keys = await p(tx.objectStore(s).index('project').getAllKeys(pid));
      keys.forEach(k => tx.objectStore(s).delete(k));
    }
    tx.objectStore('projects').delete(pid);
    return new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  },
};

/** Copie unique des données de SnapNote 3 (base « snapnote3 »), laissée intacte. */
export async function importFromV3() {
  if (localStorage.getItem('snapnote-v3-imported')) return 0;
  let n = 0;
  try {
    if (!indexedDB.databases) return 0;
    const list = await indexedDB.databases();
    if (!list.some(d => d.name === 'snapnote3')) { localStorage.setItem('snapnote-v3-imported', '1'); return 0; }
    const old = await new Promise((res, rej) => { const r = indexedDB.open('snapnote3'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const names = [...old.objectStoreNames];
    for (const s of ['projects', 'photos', 'icons']) {
      if (!names.includes(s)) continue;
      const rows = await p(old.transaction(s).objectStore(s).getAll());
      for (const row of rows) { if (!(await DB.get(s, row.id))) { await DB.put(s, row); if (s === 'projects') n++; } }
    }
    old.close();
    localStorage.setItem('snapnote-v3-imported', '1');
  } catch (e) { console.warn('Reprise v3 impossible', e); }
  return n;
}
