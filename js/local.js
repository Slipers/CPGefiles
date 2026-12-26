/* Copies gardées sur cet appareil : fichiers « hors ligne » et dernière liste connue. */
(function () {
  let base = null;
  const ouvrir = () => base || (base = new Promise((ok, non) => { const r = indexedDB.open('cpgefiles', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fichiers'); r.result.createObjectStore('divers'); }; r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); }));
  const op = async (m, mode, f) => { const b = await ouvrir(); return new Promise((ok, non) => { const t = b.transaction(m, mode), r = f(t.objectStore(m)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => non(t.error); }); };
  CF.local = {
    lire: (m, k) => op(m, 'readonly', s => s.get(k)), ecrire: (m, k, v) => op(m, 'readwrite', s => s.put(v, k)),
    oter: (m, k) => op(m, 'readwrite', s => s.delete(k)), cles: m => op(m, 'readonly', s => s.getAllKeys()),
    async vider() { await op('fichiers', 'readwrite', s => s.clear()); await op('divers', 'readwrite', s => s.clear()); },
  };
})();
