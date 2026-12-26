/* Zone de dépôt animée : un dossier s'ouvre quand on glisse des fichiers, puis les avale au dépôt.
   CF.depot(zone) → { ouvrir(lieu, n), bouger(e), fermer(), lacher() }
   CF.deposes(dataTransfer) → { liste: [{ f, chemin }], dossiers: [chemin] } : fichiers et dossiers déposés */
window.CF = window.CF || {};
CF.depot = z => {
  let t = 0;
  const page = (n, couleur) => `<g class="d-page p${n}"><rect x="52" y="30" width="56" height="74" rx="6" fill="#fff"/><path d="M62 46h36M62 57h36M62 68h22" stroke="#cfc6ea" stroke-width="4" stroke-linecap="round"/><rect x="62" y="80" width="22" height="11" rx="3" fill="${couleur}"/></g>`;
  z.innerHTML = `<svg class="d-bord" aria-hidden="true"><rect x="1.500" y="1.500" rx="16"/></svg><i class="d-halo"></i>
    <div class="d-corps"><svg class="d-dossier" viewBox="0 0 160 150" width="190" height="178" aria-hidden="true">
      <path d="M22 52a10 10 0 0 1 10-10h28l12 13h56a10 10 0 0 1 10 10v58a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10z" fill="#4c2fd0"/>
      ${page(1, '#f26d6d')}${page(2, '#35c2a5')}${page(3, '#7c5cff')}
      <path class="d-rabat" d="M18 78a9 9 0 0 1 9-10h106a9 9 0 0 1 9 10l-5 46a10 10 0 0 1-10 9H33a10 10 0 0 1-10-9z" fill="#7c5cff"/>
    </svg><b></b><span></span></div>`;
  const titre = z.querySelector('b'), lieu = z.querySelector('span');
  const cacher = (classe, ms) => {
    if (z.hidden) return;
    clearTimeout(t); z.classList.remove('lache', 'sort'); z.classList.add(classe);
    t = setTimeout(() => { z.hidden = true; z.classList.remove(classe); }, ms);
  };
  // Pendant un glissement, le navigateur donne signe de vie sans arrêt. Plus rien : on referme.
  const veiller = () => { clearTimeout(t); t = setTimeout(() => cacher('sort', 180), 1000); };
  return {
    ouvrir(ou, n) {
      veiller(); z.classList.remove('lache', 'sort'); z.hidden = false;
      titre.textContent = n > 1 ? `Dépose tes ${n} éléments` : 'Dépose ton fichier'; lieu.textContent = `Import dans « ${ou} »`;
    },
    // Le halo et le dossier suivent un peu la souris
    bouger(e) {
      if (z.hidden || z.className) return;
      veiller();
      const r = z.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      z.style.setProperty('--x', x + 'px'); z.style.setProperty('--y', y + 'px');
      z.style.setProperty('--px', ((x / r.width - .5) * 26).toFixed(1) + 'px'); z.style.setProperty('--py', ((y / r.height - .5) * 18).toFixed(1) + 'px');
    },
    fermer() { cacher('sort', 180); },
    lacher() { cacher('lache', 620); },
  };
};
CF.deposes = async dt => {
  // À lire tout de suite : après une attente, le navigateur vide la liste. Un fichier seul n'a pas besoin de l'exploration.
  const liste = [], dossiers = [], entrees = [];
  for (const i of dt.items) { const e = i.webkitGetAsEntry && i.webkitGetAsEntry(), f = i.getAsFile(); if (e && e.isDirectory) entrees.push(e); else if (f) liste.push({ f, chemin: [] }); }
  const lire = async (e, c) => {
    if (e.isFile) return liste.push({ f: await new Promise((o, n) => e.file(o, n)), chemin: c });
    const ici = c.concat(e.name), l = e.createReader(); let lot;
    dossiers.push(ici);
    do { lot = await new Promise((o, n) => l.readEntries(o, n)); for (const y of lot) await lire(y, ici); } while (lot.length);
  };
  try { for (const e of entrees) await lire(e, []); } catch (_) { throw new CF.Erreur('LECTURE', 'Un des dossiers n\'a pas pu être lu : rien n\'a été ajouté. S\'il vient d\'un zip, extrais-le d\'abord.'); }
  return { liste, dossiers };
};
