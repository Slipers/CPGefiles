/* Accès aux fichiers. La maquette garde tout en mémoire ; à l'étape 3, un autre
   objet avec les mêmes méthodes parlera à Google Drive, sans changer l'interface. */
CF.QUOTA = 50e9;   // limite que je me fixe : 50 Go pour tout CPGefiles
(function () {
  const JOUR = 864e5, noeuds = new Map();
  let n = 0;
  const ajouter = o => { const x = Object.assign({ id: 'n' + (++n), parent: 'racine', dossier: false, taille: 0, date: Date.now(), favori: false, horsligne: false, corbeille: false }, o); noeuds.set(x.id, x); return x; };
  CF.DEMO.forEach(([nom, signe, couleur, sous], i) => {
    const m = ajouter({ nom, signe, couleur, dossier: true, date: Date.now() - (i + 1) * JOUR, ordre: i });
    Object.entries(sous).forEach(([s, fics]) => {
      const d = ajouter({ nom: s, couleur, dossier: true, parent: m.id, date: Date.now() - Math.min(...fics.map(f => f[2])) * JOUR });
      fics.forEach(([f, mo, jours, o = '']) => ajouter({ nom: f, parent: d.id, taille: Math.round(mo * 1e6), date: Date.now() - jours * JOUR - (f.length * 137e4) % 3e7, favori: o.includes('e'), horsligne: o.includes('h') }));
    });
  });

  const get = id => noeuds.get(id);
  const tous = () => [...noeuds.values()];
  const chemin = id => { const r = []; for (let x = get(id); x; x = get(x.parent)) r.unshift(x); return r; };
  const dansCorbeille = x => chemin(x.id).some(y => y.corbeille);
  const vivants = () => tous().filter(x => !dansCorbeille(x));
  const enfants = id => tous().filter(x => x.parent === id && !x.corbeille);
  const estDans = (id, anc) => chemin(id).some(x => x.id === anc);
  // Un nouveau fichier ne remplace jamais un fichier du même nom : « nom (2).pdf »
  function nomLibre(nom, parent, sauf) {
    const pris = new Set(enfants(parent).filter(x => x.id !== sauf).map(x => x.nom.toLowerCase()));
    if (!pris.has(nom.toLowerCase())) return nom;
    const m = /^(.*?)(\.[a-z0-9]{1,8})?$/i.exec(nom);
    for (let i = 2; ; i++) { const t = `${m[1]} (${i})${m[2] || ''}`; if (!pris.has(t.toLowerCase())) return t; }
  }
  const compte = id => enfants(id).reduce((s, x) => s + (x.dossier ? compte(x.id) : 1), 0);
  const sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  CF.stock = {
    get, chemin, enfants, estDans, compte, vivants,
    recents: () => vivants().filter(x => !x.dossier).sort((a, b) => b.date - a.date).slice(0, 20),
    favoris: () => vivants().filter(x => x.favori), horsligne: () => vivants().filter(x => x.horsligne),
    corbeille: () => tous().filter(x => x.corbeille),
    chercher(q) {
      const mots = sansAccent(q).split(/\s+/).filter(Boolean);
      return vivants().filter(x => { const t = sansAccent(chemin(x.id).map(y => y.nom).join(' ')), nom = sansAccent(x.nom); return mots.every(m => t.includes(m)) && mots.some(m => nom.includes(m)); });
    },
    creerDossier: (nom, parent) => ajouter({ nom: nomLibre(nom, parent), parent, dossier: true, couleur: (get(parent) || {}).couleur }),
    importer: (f, parent) => ajouter({ nom: nomLibre(f.name, parent), parent, taille: f.size, fichier: f }),
    renommer(id, nom) { const x = get(id); x.nom = nomLibre(nom, x.parent, id); return x; },
    deplacer(ids, parent) { return ids.filter(id => { const x = get(id); if (x.parent === parent || estDans(parent, id)) return false; x.nom = nomLibre(x.nom, parent, id); x.parent = parent; return true; }); },
    marquer(ids, cle, v) { ids.forEach(id => { get(id)[cle] = v; }); },
    jeter(ids) { ids.forEach(id => { get(id).corbeille = true; get(id).jete = Date.now(); }); },
    restaurer(ids) { ids.forEach(id => { const x = get(id); if (x.parent !== 'racine' && (!get(x.parent) || dansCorbeille(get(x.parent)))) x.parent = 'racine'; x.nom = nomLibre(x.nom, x.parent, id); x.corbeille = false; }); },
    effacer(ids) { ids.forEach(id => { tous().filter(x => x.parent === id).forEach(x => CF.stock.effacer([x.id])); noeuds.delete(id); }); },
    // La corbeille compte aussi : ses fichiers occupent toujours le Drive
    espace() {
      const f = tous().filter(x => !x.dossier), s = l => l.reduce((t, x) => t + x.taille, 0);
      return { utilise: s(f), corbeille: s(f.filter(dansCorbeille)), total: CF.QUOTA };
    },
  };
})();
