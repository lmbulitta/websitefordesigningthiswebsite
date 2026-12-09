/* Gallery storage (IndexedDB), shared by index.html and gallery.html */
const shotDB = () => new Promise((res, rej) => {
  const r = indexedDB.open('editing-tool', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('shots', { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const shotTx = async (mode, fn) => {
  const db = await shotDB();
  return new Promise((res, rej) => {
    const t = db.transaction('shots', mode), rq = fn(t.objectStore('shots'));
    t.oncomplete = () => res(rq.result); t.onerror = () => rej(t.error);
  });
};
const shotAdd = o => shotTx('readwrite', st => st.add(o));
const shotAll = () => shotTx('readonly', st => st.getAll());
const shotDel = id => shotTx('readwrite', st => st.delete(id));
