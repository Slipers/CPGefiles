/* Petit créateur de .zip, sans compression (les PDF et les images sont déjà compressés).
   CF.zip([{ nom: 'Cours/a.pdf', date, blob }]) → Blob */
(function () {
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xEDB88320 : n >>> 1; return n; });
  const crc = o => { let c = 0xFFFFFFFF; for (let i = 0; i < o.length; i++) c = T[(c ^ o[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function bloc(taille, champs) { const v = new DataView(new ArrayBuffer(taille)); let p = 0; champs.forEach(([n, x]) => { n === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += n; }); return v.buffer; }
  CF.zip = async fichiers => {
    const corps = [], table = []; let place = 0, long = 0;
    for (const f of fichiers) {
      const nom = new TextEncoder().encode(f.nom), o = new Uint8Array(await f.blob.arrayBuffer()), d = new Date(f.date);
      // Signalement 0x800 : le nom est en UTF-8 (accents)
      const commun = [[2, 20], [2, 0x800], [2, 0], [2, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1], [2, Math.max(0, d.getFullYear() - 1980) << 9 | d.getMonth() + 1 << 5 | d.getDate()], [4, crc(o)], [4, o.length], [4, o.length], [2, nom.length], [2, 0]];
      corps.push(bloc(30, [[4, 0x04034b50], ...commun]), nom, f.blob);
      table.push(bloc(46, [[4, 0x02014b50], [2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, place]]), nom);
      place += 30 + nom.length + o.length; long += 46 + nom.length;
    }
    return new Blob([...corps, ...table, bloc(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, fichiers.length], [2, fichiers.length], [4, long], [4, place], [2, 0]])], { type: 'application/zip' });
  };
})();
