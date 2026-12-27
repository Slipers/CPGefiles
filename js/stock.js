/* Les fichiers, vus par l'interface. L'arborescence est gardée en mémoire : l'affichage
   répond tout de suite, et chaque changement part ensuite vers Google Drive, dans l'ordre.
   Si Drive refuse, on prévient et on recharge l'état réel. En mode démo, rien ne part. */
(function () {
  const JOUR = 864e5, noeuds = new Map(), demo = CF.MODE_DEMO;
  let n = 0, racine = null, pool = [], file = Promise.resolve(), attente = 0, dernier = 0, horsLigne = new Set();
  const reserves = new Set();       // noms retenus par les envois en cours
  const contenus = new Map();       // derniers fichiers ouverts
  const surErreur = [], surMaj = [];

  /* ---------- Lecture ---------- */
  const poser = o => { const x = Object.assign({ parent: 'racine', dossier: false, taille: 0, date: Date.now(), favori: false, horsligne: false, corbeille: false, cree: 0 }, o); noeuds.set(x.id, x); return x; };
  const get = id => noeuds.get(id);
  const tous = () => [...noeuds.values()];
  const chemin = id => { const r = []; for (let x = get(id); x && r.length < 60; x = get(x.parent)) r.unshift(x); return r; };
  const dansCorbeille = x => chemin(x.id).some(y => y.corbeille);
  const vivants = () => tous().filter(x => !dansCorbeille(x));
  const enfants = id => tous().filter(x => x.parent === id && !x.corbeille);
  const estDans = (id, anc) => chemin(id).some(x => x.id === anc);
  // Un nouveau fichier ne remplace jamais un fichier du même nom : « nom (2).pdf »
  function nomLibre(nom, parent, sauf) {
    const pris = new Set(enfants(parent).filter(x => x.id !== sauf).map(x => x.nom.toLowerCase()));
    reserves.forEach(r => { if (r.parent === parent) pris.add(r.nom.toLowerCase()); });
    if (!pris.has(nom.toLowerCase())) return nom;
    const m = /^(.*?)(\.[a-z0-9]{1,8})?$/i.exec(nom);
    for (let i = 2; ; i++) { const t = `${m[1]} (${i})${m[2] || ''}`; if (!pris.has(t.toLowerCase())) return t; }
  }
  const compte = id => enfants(id).reduce((s, x) => s + (x.dossier ? compte(x.id) : 1), 0);
  const sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---------- Vers Google Drive ---------- */
  const vrai = id => id === 'racine' ? racine : id;
  function distant(f) {
    if (demo) return;
    attente++;
    file = file.then(f).catch(async e => { surErreur.forEach(g => g(e)); try { await charger(); } catch (_) { /* déjà signalé */ } }).finally(() => { attente--; if (!attente) photo(); });
  }
  async function preparer(nb) { if (!demo) while (pool.length < nb) pool.push(...await CF.drive.ids(Math.max(100, nb - pool.length))); }
  const nouvelId = () => { if (demo) return 'n' + (++n); if (!pool.length) throw new CF.Erreur('RESEAU', 'Google Drive ne répond pas : réessaie dans un instant.'); return pool.pop(); };

  const depuisDrive = f => { const p = f.appProperties || {}; return { id: f.id, nom: f.name, dossier: f.mimeType === CF.drive.DOSSIER, taille: Number(f.size) || 0, date: Date.parse(f.modifiedTime), favori: !!f.starred, corbeille: !!f.explicitlyTrashed, signe: p.signe, couleur: p.couleur, ordre: p.ordre === undefined ? undefined : Number(p.ordre), version: f.md5Checksum || f.modifiedTime, horsligne: horsLigne.has(f.id), ajoute: Date.parse(f.createdTime) || 0, note: f.description || '', partage: !!f.shared, reel: (f.parents || [])[0] }; };

  async function charger() {
    const l = await CF.drive.lister(), r = l.filter(f => (f.appProperties || {}).cpge);
    let tete = r.find(f => !f.trashed);
    if (!tete && r.length) throw new CF.Erreur('RACINE', 'Le dossier « CPGefiles » est dans la corbeille de Google Drive. Restaure-le sur drive.google.com, puis rouvre l\'application.');
    let incomplet = false;
    if (!tete) { await preparer(60); tete = { id: pool.pop(), appProperties: { cpge: 'preparation' } }; await CF.drive.creerDossier(tete.id, 'CPGefiles', null, tete.appProperties); }
    racine = tete.id; incomplet = tete.appProperties.cpge !== 'racine';
    horsLigne = new Set(await CF.local.cles('fichiers').catch(() => []));
    const recents = tous().filter(x => Date.now() - x.cree < 12e4);
    noeuds.clear();
    l.filter(f => f.id !== racine).forEach(f => poser(depuisDrive(f)));
    // La liste de Drive peut avoir quelques secondes de retard sur ce qu'on vient d'ajouter
    recents.forEach(x => { if (!get(x.id)) noeuds.set(x.id, x); });
    noeuds.forEach(x => { if (x.reel === racine || !get(x.reel)) x.parent = 'racine'; else x.parent = x.reel; });
    if (incomplet) await creerModele();
    horsLigne.forEach(id => { if (!get(id)) CF.local.oter('fichiers', id).catch(() => {}); });
    CF.local.cles('divers').then(l => l.forEach(k => { if (String(k).startsWith('vignette:') && !get(k.slice(9))) CF.local.oter('divers', k); })).catch(() => {});
    dernier = Date.now(); photo();
  }
  // Dossiers de départ ; reprend là où elle en était si la première fois a été interrompue
  async function creerModele() {
    const parNom = (p, nom) => enfants(p).find(x => x.dossier && x.nom === nom);
    for (let i = 0; i < CF.MODELE.length; i++) {
      const [nom, signe, couleur, sous] = CF.MODELE[i];
      await preparer(sous.length + 1);
      const props = { signe, couleur, ordre: String(i) };
      let m = parNom('racine', nom);
      if (!m) { const id = pool.pop(); await CF.drive.creerDossier(id, nom, racine, props); m = poser({ id, nom, signe, couleur, ordre: i, dossier: true, reel: racine, cree: Date.now() }); }
      await Promise.all(sous.filter(s => !parNom(m.id, s)).map(async s => { const id = pool.pop(); await CF.drive.creerDossier(id, s, m.id, { couleur }); poser({ id, nom: s, couleur, dossier: true, parent: m.id, reel: m.id, cree: Date.now() }); }));
    }
    await CF.drive.modifier(racine, { appProperties: { cpge: 'racine' } });
  }
  // Dernière liste connue, pour consulter sans internet
  const photo = () => { if (!demo) CF.local.ecrire('divers', 'liste', tous()).catch(() => {}); };

  /* ---------- Contenu des fichiers ---------- */
  async function contenu(x, signal) {
    if (x.fichier) return x.fichier;
    if (!x.version && attente) await file;   // copie encore en cours sur Drive
    const c = contenus.get(x.id); if (c && c.version === x.version) return c.blob;
    const l = await CF.local.lire('fichiers', x.id).catch(() => null);
    if (l && (l.version === x.version || CF.stock.lecture)) return l.blob;
    if (CF.stock.lecture) throw new CF.Erreur('HORSLIGNE', 'Ce fichier n\'est pas gardé hors ligne.');
    const blob = await (await CF.drive.telecharger(x.id, signal)).blob();
    retenir(x, blob);
    return blob;
  }
  function retenir(x, blob) { if (blob.size < 6e7) { contenus.set(x.id, { version: x.version, blob }); if (contenus.size > 6) contenus.delete(contenus.keys().next().value); } }
  async function garder(id) { const x = get(id), blob = await contenu(x); await CF.local.ecrire('fichiers', id, { version: x.version, blob }); horsLigne.add(id); }

  function majFichier(x, f) { Object.assign(x, { taille: Number(f.size) || 0, date: Date.parse(f.modifiedTime) || Date.now(), version: f.md5Checksum || f.modifiedTime }); if (x.horsligne) garder(x.id).catch(() => {}); }

  CF.stock = {
    lecture: false, get, chemin, enfants, estDans, compte, vivants, preparer, contenu, nomLibre, charger,
    surErreur: f => surErreur.push(f), surMaj: f => surMaj.push(f), occupe: () => attente > 0,
    // Recharge l'état de Drive si rien n'est en cours (changements faits depuis un autre appareil)
    async actualiser(age) { if (demo || CF.stock.lecture || attente || Date.now() - dernier < age) return; dernier = Date.now(); distant(async () => { if (attente > 1) return; await charger(); surMaj.forEach(f => f()); }); await file; },
    async ouvrirHorsLigne() { const l = await CF.local.lire('divers', 'liste').catch(() => null); if (!l) return false; noeuds.clear(); l.forEach(x => noeuds.set(x.id, x)); CF.stock.lecture = true; return true; },
    async oublier() { noeuds.clear(); contenus.clear(); reserves.clear(); pool = []; racine = null; dernier = 0; horsLigne = new Set(); CF.stock.lecture = false; await CF.local.vider().catch(() => {}); },
    lourds: () => vivants().filter(x => !x.dossier).sort((a, b) => b.taille - a.taille).slice(0, 100),
    recents: () => vivants().filter(x => !x.dossier).sort((a, b) => b.date - a.date).slice(0, 20),
    favoris: () => vivants().filter(x => x.favori), horsligne: () => vivants().filter(x => x.horsligne),
    corbeille: () => tous().filter(x => x.corbeille),
    chercher(q) {
      const mots = sansAccent(q).split(/\s+/).filter(Boolean);
      return vivants().filter(x => { const t = sansAccent(chemin(x.id).map(y => y.nom).join(' ')), nom = sansAccent(x.nom); return mots.every(m => t.includes(m)) && mots.some(m => nom.includes(m)); });
    },
    creerDossier(nom, parent, o = {}) {
      const x = poser({ id: nouvelId(), nom: nomLibre(nom, parent), parent, dossier: true, couleur: o.couleur || (get(parent) || {}).couleur, signe: o.signe || undefined, ordre: o.ordre, cree: Date.now() });
      const props = {}; if (x.couleur) props.couleur = x.couleur; if (x.signe) props.signe = x.signe; if (x.ordre !== undefined) props.ordre = String(x.ordre);
      distant(() => CF.drive.creerDossier(x.id, x.nom, vrai(x.parent), props));
      return x;
    },
    // Envoie un fichier de l'ordinateur ; il n'apparaît qu'une fois reçu en entier
    async envoyer(f, parent, avance, signal) {
      const stop = () => { if (signal && signal.aborted) throw new DOMException('Envoi annulé', 'AbortError'); };
      await preparer(1); stop();
      const r = { parent, nom: nomLibre(f.name, parent) }; reserves.add(r);
      try {
        const id = nouvelId();
        if (demo) { for (let p = 0; p < 1; p += .12 + Math.random() * .12) { stop(); avance(p); await new Promise(o => setTimeout(o, 110)); } return poser({ id, nom: r.nom, parent, taille: f.size, fichier: f }); }
        await file; stop();   // le dossier d'arrivée doit exister sur Drive
        const d = await CF.drive.envoyer({ id, meta: { name: r.nom, parents: [vrai(parent)] }, blob: f, avance, signal }).catch(e => {
          // Annulé juste au moment où Drive finissait de le recevoir : on retire le fichier
          if (e.name === 'AbortError') distant(() => CF.drive.supprimer(id));
          throw e;
        });
        const x = poser({ id, nom: r.nom, parent: parent === 'racine' || get(parent) ? parent : 'racine', cree: Date.now() });
        majFichier(x, d); retenir(x, f); photo(); return x;
      } finally { reserves.delete(r); }
    },
    async nouvelleVersion(id, blob) { const x = get(id); if (!x) throw new CF.Erreur('notFound', 'Ce fichier n\'existe plus.'); majFichier(x, await CF.drive.envoyer({ id, blob, existe: true })); contenus.delete(id); photo(); return x; },
    // Nom, icône et couleur d'un dossier. Ses sous-dossiers de la même couleur suivent.
    personnaliser(id, { nom, signe, couleur }) {
      const x = get(id), de = x.couleur, corps = {};
      if (nom && nom !== x.nom) { x.nom = nomLibre(nom, x.parent, id); corps.name = x.nom; }
      if ((signe || undefined) !== x.signe || couleur !== de) { x.signe = signe || undefined; x.couleur = couleur; corps.appProperties = { signe: signe || null, couleur }; }
      if (Object.keys(corps).length) distant(() => CF.drive.modifier(id, corps));
      if (couleur !== de) tous().filter(y => y.dossier && y.id !== id && y.couleur === de && estDans(y.id, id)).forEach(y => { y.couleur = couleur; distant(() => CF.drive.modifier(y.id, { appProperties: { couleur } })); });
      return x;
    },
    // Copie de fichiers ou de dossiers entiers, faite par Google sans rien télécharger
    async copier(ids, parent) {
      const compter = id => 1 + tous().filter(y => y.parent === id && !y.corbeille).reduce((s, y) => s + compter(y.id), 0);
      const un = (id, p, nom) => {
        const x = get(id), dedans = enfants(id);
        if (x.dossier) { const d = CF.stock.creerDossier(nom || x.nom, p, { couleur: x.couleur, signe: x.signe }); dedans.forEach(y => un(y.id, d.id)); return d; }
        const c = poser({ id: nouvelId(), nom: nomLibre(nom || x.nom, p), parent: p, taille: x.taille, fichier: x.fichier, cree: Date.now() });
        distant(async () => { majFichier(c, await CF.drive.copier(id, c.id, c.nom, vrai(p))); surMaj.forEach(f => f()); });
        return c;
      };
      await preparer(ids.reduce((s, id) => s + compter(id), 0));
      return ids.map(id => { const x = get(id), m = /^(.*?)(\.[a-z0-9]{1,8})?$/i.exec(x.nom); return un(id, parent, x.parent === parent ? (x.dossier ? x.nom + ' - copie' : `${m[1]} - copie${m[2] || ''}`) : x.nom).id; });
    },
    noter(id, note) { const x = get(id); x.note = note; distant(() => CF.drive.modifier(id, { description: note })); },
    versions: id => (demo ? Promise.resolve([]) : CF.drive.versions(id)),
    async contenuVersion(id, v) { return (await CF.drive.telechargerVersion(id, v)).blob(); },
    async partager(id, v) { if (!demo) await (v ? CF.drive.partager(id) : CF.drive.neplusPartager(id)); get(id).partage = v; photo(); },
    ranger(ids) { ids.forEach((id, i) => { const x = get(id); if (x.ordre === i) return; x.ordre = i; distant(() => CF.drive.modifier(id, { appProperties: { ordre: String(i) } })); }); },
    // Place les éléments « bouges » là où ils sont dans « ids », la liste voulue du dossier. Ne modifie que
    // le nécessaire : un rang entre ceux des deux voisins. Ce qui n'a pas de rang reste à la suite, par nom.
    placer(ids, bouges) {
      const rang = id => id && get(id).ordre, i = ids.findIndex(id => bouges.includes(id)), n = bouges.length, avant = ids[i - 1], b = rang(ids[i + n]);
      let a = rang(avant), l;
      if (!avant) a = b === undefined ? -1 : b - n - 1;
      if (a !== undefined && (b === undefined || (b - a) / (n + 1) > 1e-6)) { const pas = b === undefined ? 1 : (b - a) / (n + 1); l = ids.slice(i, i + n).map((id, k) => [id, a + pas * (k + 1)]); }
      else { let fin = i + n; while (rang(ids[fin]) !== undefined) fin++; l = ids.slice(0, fin).map((id, k) => [id, k]); }
      const anciens = l.map(([id]) => [id, get(id).ordre]); CF.stock.fixer(l); return anciens;
    },
    fixer(l) { l.forEach(([id, o]) => { const x = get(id); if (!x || x.ordre === o) return; x.ordre = o; distant(() => CF.drive.modifier(id, { appProperties: { ordre: o === undefined ? null : String(o) } })); }); },
    renommer(id, nom) { const x = get(id); x.nom = nomLibre(nom, x.parent, id); const v = x.nom; distant(() => CF.drive.modifier(id, { name: v })); return x; },
    deplacer(ids, parent) {
      return ids.filter(id => {
        const x = get(id); if (x.parent === parent || estDans(parent, id)) return false;
        x.nom = nomLibre(x.nom, parent, id); const de = x.reel || vrai(x.parent), v = x.nom; x.parent = parent; x.reel = vrai(parent);
        const corps = { name: v }; if (x.ordre !== undefined) { x.ordre = undefined; corps.appProperties = { ordre: null }; }   // sa place valait pour l'ancien dossier
        distant(() => CF.drive.modifier(id, corps, { addParents: vrai(parent), removeParents: de })); return true;
      });
    },
    favori(ids, v) { ids.forEach(id => { get(id).favori = v; distant(() => CF.drive.modifier(id, { starred: v })); }); },
    // Hors ligne : une copie sur cet appareil (les dossiers gardent tous leurs fichiers)
    async garderHorsLigne(ids, v) {
      const l = new Set(); const voir = id => { const x = get(id); if (x.dossier) enfants(id).forEach(y => voir(y.id)); else l.add(id); }; ids.forEach(voir);
      for (const id of l) { if (!demo) { if (v) await garder(id); else { await CF.local.oter('fichiers', id); horsLigne.delete(id); } } const x = get(id); if (x) x.horsligne = v; }
      photo(); return l.size;
    },
    jeter(ids) { ids.forEach(id => { get(id).corbeille = true; distant(() => CF.drive.modifier(id, { trashed: true })); }); },
    restaurer(ids) {
      ids.forEach(id => {
        const x = get(id), p = get(x.parent), de = x.reel || vrai(x.parent), bouge = x.parent !== 'racine' && (!p || dansCorbeille(p));
        if (bouge) { x.parent = 'racine'; x.reel = racine; }
        x.nom = nomLibre(x.nom, x.parent, id); x.corbeille = false; const v = x.nom;
        distant(() => CF.drive.modifier(id, { trashed: false, name: v }, bouge ? { addParents: racine, removeParents: de } : undefined));
      });
    },
    effacer(ids) {
      const oter = id => { tous().filter(x => x.parent === id).forEach(x => oter(x.id)); noeuds.delete(id); if (horsLigne.delete(id)) CF.local.oter('fichiers', id).catch(() => {}); };
      ids.forEach(id => { oter(id); distant(() => CF.drive.supprimer(id)); });
    },
    // La corbeille compte aussi : ses fichiers occupent toujours le Drive
    espace() {
      const f = tous().filter(x => !x.dossier), s = l => l.reduce((t, x) => t + x.taille, 0);
      return { utilise: s(f), corbeille: s(f.filter(dansCorbeille)), total: CF.QUOTA };
    },
  };

  if (demo) CF.DEMO.forEach(([nom, signe, couleur, sous], i) => {
    const m = poser({ id: nouvelId(), nom, signe, couleur, dossier: true, date: Date.now() - (i + 1) * JOUR, ordre: i });
    Object.entries(sous).forEach(([s, fics]) => {
      const d = poser({ id: nouvelId(), nom: s, couleur, dossier: true, parent: m.id, date: Date.now() - Math.min(...fics.map(f => f[2])) * JOUR });
      fics.forEach(([f, mo, jours, o = '']) => poser({ id: nouvelId(), nom: f, parent: d.id, taille: Math.round(mo * 1e6), date: Date.now() - jours * JOUR - (f.length * 137e4) % 3e7, favori: o.includes('e'), horsligne: o.includes('h') }));
    });
  });
})();
