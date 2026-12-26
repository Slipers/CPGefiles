/* Interface de CPGefiles. */
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const { icone, dossier, fichier, ext, type, stock, esc } = CF;
  const bureau = window.cpgeBureau || null;
  const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem('cpge-' + k); localStorage.setItem('cpge-' + k, v); } catch (e) { return null; } };

  const etat = { vue: 'dossier', dossier: 'racine', q: '', filtre: '', choix: new Set(), ancre: null, affichage: memo('affichage') || 'liste', tri: 'nom', sens: 1 };
  const VUES = {
    dossier: ['Mes fichiers', 'dossier'], recents: ['Récents', 'recent'], favoris: ['Favoris', 'etoile'],
    horsligne: ['Hors ligne', 'horsligne'], corbeille: ['Corbeille', 'corbeille'],
  };

  /* ---------- Formats ---------- */
  const taille = o => { if (!o) return '0 o'; const u = ['o', 'Ko', 'Mo', 'Go', 'To'], i = Math.min(4, Math.floor(Math.log10(o) / 3)); const v = o / 1000 ** i; return v.toLocaleString('fr-FR', { maximumFractionDigits: v < 10 && i ? 1 : 0 }) + ' ' + u[i]; };
  const jour = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  function quand(d) {
    const e = Math.round((jour(Date.now()) - jour(d)) / 864e5), h = new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (e <= 0) return 'Aujourd\'hui, ' + h;
    if (e === 1) return 'Hier, ' + h;
    return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const pl = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);
  const nomSimple = n => n.replace(/\.[a-z0-9]{1,8}$/i, '');

  /* ---------- Liste affichée ---------- */
  function elements() {
    if (etat.q) return stock.chercher(etat.q).filter(x => !etat.filtre || (!x.dossier && type(x.nom)[0] === etat.filtre));
    return etat.vue === 'dossier' ? stock.enfants(etat.dossier) : stock[etat.vue]();
  }
  function trier(l) {
    if (etat.vue === 'recents' && !etat.q) return l;
    const c = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
    const val = { nom: (a, b) => (a.ordre !== undefined && b.ordre !== undefined && etat.sens > 0 ? a.ordre - b.ordre : c.compare(a.nom, b.nom)), date: (a, b) => a.date - b.date, taille: (a, b) => a.taille - b.taille }[etat.tri];
    return l.slice().sort((a, b) => (b.dossier - a.dossier) || etat.sens * val(a, b) || c.compare(a.nom, b.nom));
  }
  const icoDe = x => x.dossier ? dossier(x.couleur, x.signe) : fichier(x.nom);
  const ou = x => { const c = stock.chemin(x.id).slice(0, -1); return c.length ? c.map(y => y.nom).join(' / ') : 'Mes fichiers'; };

  /* ---------- Rendu ---------- */
  function rendre() {
    const vus = trier(elements()), racine = etat.vue === 'dossier' && etat.dossier === 'racine' && !etat.q;
    etat.ordre = vus.map(x => x.id);
    etat.choix.forEach(id => { if (!etat.ordre.includes(id)) etat.choix.delete(id); });
    rendreCote(); rendreBarre(vus);
    const ouVu = etat.q || etat.vue !== 'dossier';
    let h = '';
    if (racine) {
      const mat = vus.filter(x => x.dossier), reste = vus.filter(x => !x.dossier);
      const rec = stock.recents().slice(0, 4);
      h += rec.length ? `<section><h2>Reprendre</h2><div class="reprendre">${rec.map(x => `<button class="carte-r" data-voir="${x.id}">${vignette(x)}<span><b>${esc(nomSimple(x.nom))}</b><small>${esc(ou(x))}</small></span></button>`).join('')}</div></section>`
        : `<section class="debut">${icone('importer', 30)}<div><b>Ajoute tes premiers fichiers</b><small>Ouvre une matière et glisse-les dedans depuis ton PC, ou importe-les ici.</small></div><button class="btn plein" data-importer>Importer des fichiers</button></section>`;
      h += `<section><h2>Mes dossiers</h2><div class="matieres">${mat.map(x => `<div class="matiere el" tabindex="0" role="button" data-id="${x.id}" draggable="true">${dossier(x.couleur, x.signe)}<b>${esc(x.nom)}</b><small>${pl(stock.compte(x.id), 'fichier')}</small>${boutonPlus(x)}</div>`).join('')}</div></section>`;
      if (reste.length) h += `<section><h2>Autres fichiers</h2>${corps(reste, false)}</section>`;
    } else if (!vus.length) h = rienIci();
    else h = corps(vus, ouVu);
    $('#contenu').innerHTML = h;
    peindreChoix();
  }
  const boutonPlus = x => `<button class="ico plus" data-plus="${x.id}" aria-label="Actions pour ${esc(x.nom)}">${icone('points')}</button>`;
  const marques = x => (x.favori ? `<span class="m fav" title="Favori">${icone('etoile', 15)}</span>` : '') + (x.horsligne ? `<span class="m" title="Disponible hors ligne">${icone('horsligne', 15)}</span>` : '');
  function vignette(x) {
    const e = type(x.nom)[0], c = type(x.nom)[1];
    if (x.dossier) return `<span class="vig vd">${dossier(x.couleur, x.signe)}</span>`;
    if (e === 'PY') return `<span class="vig vc"><i style="width:44%"></i><i style="width:62%;margin-left:10%"></i><i style="width:36%;margin-left:10%"></i><i style="width:52%;margin-left:20%"></i><i style="width:30%"></i>${fichier(x.nom)}</span>`;
    if (['PDF', 'LHE', 'DOC', 'TXT', 'TEX'].includes(e)) return `<span class="vig vp"><span class="mini" style="--c:${c}"><em>${esc(nomSimple(x.nom))}</em><i></i><i></i><i style="width:60%"></i><i class="fx"></i><i></i><i style="width:78%"></i></span>${fichier(x.nom)}</span>`;
    return `<span class="vig vf">${fichier(x.nom)}</span>`;
  }
  function corps(l, avecOu) {
    if (etat.affichage === 'grille') return `<div class="grille">${l.map(x => `<div class="tuile el" tabindex="0" role="button" data-id="${x.id}" draggable="true">${vignette(x)}<div class="t-bas"><b title="${esc(x.nom)}">${esc(x.nom)}</b>${boutonPlus(x)}<small>${x.dossier ? pl(stock.compte(x.id), 'fichier') : quand(x.date)} ${marques(x)}</small></div></div>`).join('')}</div>`;
    const tete = (k, t) => `<button data-tri="${k}" class="${etat.tri === k ? 'actif' : ''}">${t}${etat.tri === k ? `<span>${etat.sens > 0 ? '↑' : '↓'}</span>` : ''}</button>`;
    return `<div class="liste${avecOu ? ' avec-ou' : ''}"><div class="ligne tete">${tete('nom', 'Nom')}${avecOu ? '<span class="ou">Emplacement</span>' : ''}${tete('date', 'Modifié')}${tete('taille', 'Taille')}<span></span></div>
      ${l.map(x => `<div class="ligne el" tabindex="0" role="button" data-id="${x.id}" draggable="true"><span class="nom"><span class="coche">${icone('check', 14)}</span>${icoDe(x)}<b title="${esc(x.nom)}">${esc(x.nom)}</b>${marques(x)}</span>${avecOu ? `<span class="ou">${esc(ou(x))}</span>` : ''}<span class="date">${quand(x.date)}</span><span class="taille">${x.dossier ? pl(stock.compte(x.id), 'fichier') : taille(x.taille)}</span>${boutonPlus(x)}</div>`).join('')}</div>`;
  }
  function rienIci() {
    const t = etat.q ? ['recherche', 'Aucun résultat', `Rien ne correspond à « ${esc(etat.q)} »${etat.filtre ? ' avec ce filtre' : ''}.`]
      : { dossier: ['importer', 'Ce dossier est vide', 'Glisse tes fichiers ici, ou utilise le bouton « Nouveau ».'], favoris: ['etoile', 'Aucun favori', 'Marque d\'une étoile ce que tu ouvres souvent.'], horsligne: ['horsligne', 'Rien hors ligne', 'Garde un fichier hors ligne pour le lire sans internet.'], corbeille: ['corbeille', 'La corbeille est vide', 'Les éléments supprimés arrivent ici. Google Drive les efface au bout de 30 jours.'], recents: ['recent', 'Rien de récent', ''] }[etat.vue];
    return `<div class="vide"><span>${icone(t[0], 40)}</span><h2>${t[1]}</h2><p>${t[2]}</p></div>`;
  }
  function rendreCote() {
    $('#nav').innerHTML = Object.entries(VUES).map(([k, [n, i]]) => `<button data-vue="${k}"${!etat.q && etat.vue === k && (k !== 'dossier' || etat.dossier === 'racine') ? ' aria-current="page"' : ''}>${icone(i)}<span>${n}</span></button>`).join('')
      + `<h3>Matières</h3>` + stock.enfants('racine').filter(x => x.dossier).sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99)).map(x => `<button data-aller="${x.id}"${!etat.q && etat.vue === 'dossier' && stock.estDans(etat.dossier, x.id) ? ' aria-current="page"' : ''}>${dossier(x.couleur, x.signe)}<span>${esc(x.nom)}</span></button>`).join('');
    const e = stock.espace(), p = Math.min(100, e.utilise / e.total * 100), plein = e.utilise >= e.total;
    const note = plein ? 'Espace plein : import bloqué' : e.corbeille ? `dont ${taille(e.corbeille)} dans la corbeille` : stock.lecture ? 'Hors connexion : consultation seule' : CF.MODE_DEMO ? 'Démo, fichiers d\'exemple' : `reste ${taille(e.total - e.utilise)}`;
    $('#stockage').className = 'stockage' + (plein ? ' plein' : p >= 90 ? ' presque' : '');
    $('#stockage').innerHTML = `<div class="jauge" role="meter" aria-label="Espace utilisé" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}"><i style="width:${p}%"></i></div><p><b>${taille(e.utilise)}</b> sur ${taille(e.total)}</p><small>${note}</small>`;
  }
  function rendreBarre(vus) {
    const n = etat.choix.size;
    let g;
    if (etat.q) g = `<h1>Résultats <small>${vus.length}</small></h1>`;
    else if (etat.vue !== 'dossier') g = `<h1>${VUES[etat.vue][0]}</h1>`;
    else { const c = stock.chemin(etat.dossier); g = c.length ? `<nav class="fil" aria-label="Emplacement"><button data-aller="racine">Mes fichiers</button>${c.map((x, i) => `${icone('chevron', 16)}<button data-aller="${x.id}"${i === c.length - 1 ? ' aria-current="page"' : ''}>${esc(x.nom)}</button>`).join('')}</nav>` : '<h1>Mes fichiers</h1>'; }
    let d = '';
    if (n) {
      const un = n === 1 && stock.get([...etat.choix][0]);
      const b = (a, i, t) => `<button class="btn act" data-act="${a}" title="${t}">${icone(i, 18)}<span>${t}</span></button>`;
      g = `<div class="selection"><button class="ico" data-act="aucun" aria-label="Annuler la sélection">${icone('fermer')}</button><b>${pl(n, 'sélectionné')}</b></div>`;
      d = etat.vue === 'corbeille' && !etat.q ? b('restaurer', 'restaurer', 'Restaurer') + b('effacer', 'corbeille', 'Effacer définitivement')
        : (un ? b('ouvrir', 'oeil', 'Ouvrir') : '') + b('exporter', 'exporter', 'Exporter') + b('deplacer', 'deplacer', 'Déplacer') + (un ? b('renommer', 'crayon', 'Renommer') : '') + b('jeter', 'corbeille', 'Supprimer');
    } else {
      if (etat.vue === 'corbeille' && !etat.q && vus.length) d += `<button class="btn" data-act="vider">Vider la corbeille</button>`;
      if (!(etat.vue === 'dossier' && etat.dossier === 'racine' && !etat.q)) d += `<div class="bascule" role="group" aria-label="Affichage"><button data-aff="liste" aria-pressed="${etat.affichage === 'liste'}" aria-label="Liste" title="Liste">${icone('liste', 18)}</button><button data-aff="grille" aria-pressed="${etat.affichage === 'grille'}" aria-label="Grille" title="Grille">${icone('grille', 18)}</button></div>`;
    }
    const filtres = etat.q ? `<div class="filtres">${[['', 'Tout'], ['PDF', 'PDF'], ['LHE', 'LaTeX'], ['IMG', 'Images'], ['PY', 'Python'], ['XLS', 'Tableurs']].map(([k, t]) => `<button data-filtre="${k}" aria-pressed="${etat.filtre === k}">${t}</button>`).join('')}</div>` : '';
    $('#barre').innerHTML = `<div class="b1">${g}<div class="b-act">${d}</div></div>${filtres}`;
  }
  function peindreChoix() { $$('.el').forEach(e => { const s = etat.choix.has(e.dataset.id); e.classList.toggle('choisi', s); e.setAttribute('aria-pressed', s); }); }
  function choisir(ids, ancre) { etat.choix = new Set(ids); if (ancre !== undefined) etat.ancre = ancre; peindreChoix(); rendreBarre(trier(elements())); }

  /* ---------- Navigation ---------- */
  function aller(id) { Object.assign(etat, { vue: 'dossier', dossier: id, q: '', filtre: '' }); $('#q').value = ''; etat.choix.clear(); fermerCote(); rendre(); $('#contenu').scrollTop = 0; }
  function vue(v) { if (v === 'dossier') return aller('racine'); Object.assign(etat, { vue: v, q: '', filtre: '' }); $('#q').value = ''; etat.choix.clear(); fermerCote(); rendre(); $('#contenu').scrollTop = 0; }
  const fermerCote = () => { document.body.classList.remove('cote-ouvert'); $('#voile').hidden = true; };
  function ouvrir(id) {
    const x = stock.get(id);
    if (stock.chemin(id).some(y => y.corbeille)) return toast('Restaure cet élément pour l\'ouvrir.');
    x.dossier ? aller(id) : apercu(id);
  }

  /* ---------- Aperçu ---------- */
  let vu = null, suite = [], avant = null;
  async function apercu(id) {
    if (!vu) { avant = document.activeElement; suite = (etat.ordre || []).filter(i => !stock.get(i).dossier); if (!suite.includes(id)) suite = stock.recents().map(x => x.id); }
    vu = id;
    const x = stock.get(id), i = suite.indexOf(id), z = $('#apercu');
    CF.liberer();
    const ouvrable = CF.OUVRABLES.includes(ext(x.nom)) && (bureau || CF.MODE_DEMO), charge = !CF.MODE_DEMO || x.fichier;
    z.innerHTML = `<header>${fichier(x.nom)}<div class="a-nom"><b>${esc(x.nom)}</b><small>${esc(ou(x))} · ${taille(x.taille)} · ${quand(x.date)}</small></div>
      <div class="a-act">${ouvrable ? `<button class="btn plein" data-act="logiciel">${icone('lhe', 18)}<span>${ext(x.nom) === 'lhe' ? 'Ouvrir dans LaTeX Home Edition' : 'Ouvrir'}</span></button>` : ''}
      <button class="ico" data-act="favori" aria-label="Favori" title="Favori" aria-pressed="${x.favori}">${icone('etoile')}</button><button class="ico" data-act="exporter" aria-label="Exporter" title="Exporter">${icone('exporter')}</button><button class="ico" data-act="fermer" aria-label="Fermer" title="Fermer (Échap)">${icone('fermer')}</button></div></header>
      <div class="a-corps"><p class="a-info">Chargement…</p></div>${i > 0 ? `<button class="ico a-prec" data-saut="${suite[i - 1]}" aria-label="Fichier précédent">${icone('gauche')}</button>` : ''}${i < suite.length - 1 ? `<button class="ico a-suiv" data-saut="${suite[i + 1]}" aria-label="Fichier suivant">${icone('chevron')}</button>` : ''}`;
    z.hidden = false;
    $('#apercu [data-act=fermer]').focus();
    let h;
    try { h = await CF.corpsApercu(x, charge && CF.affichable(x) ? await stock.contenu(x) : null); } catch (e) { h = `<p class="a-info">${esc(CF.compte.traduire(e).message)}</p>`; }
    if (vu === id) $('#apercu .a-corps').innerHTML = h;
  }
  function fermerApercu() { vu = null; $('#apercu').hidden = true; $('#apercu').innerHTML = ''; CF.liberer(); if (avant && avant.isConnected) avant.focus(); }
  $('#apercu').addEventListener('click', e => {
    const s = e.target.closest('[data-saut]'), a = e.target.closest('[data-act]');
    if (s) return apercu(s.dataset.saut);
    if (!a) { if (e.target.classList.contains('a-corps')) fermerApercu(); return; }
    if (a.dataset.act === 'fermer') return fermerApercu();
    if (a.dataset.act === 'logiciel') return dansLogiciel(vu);
    agir(a.dataset.act, [vu]);
    if (a.dataset.act === 'favori') a.setAttribute('aria-pressed', stock.get(vu).favori);
  });

  /* ---------- Actions ---------- */
  async function agir(act, ids) {
    const l = ids.map(stock.get), x = l[0];
    if (stock.lecture && !/^(aucun|ouvrir|exporter)$/.test(act)) return toast('Hors connexion : tu peux seulement consulter tes fichiers.');
    if (act === 'aucun') return choisir([]);
    if (act === 'vider') { ids = stock.corbeille().map(y => y.id); act = 'effacer'; }
    if (act === 'ouvrir') return ouvrir(ids[0]);
    if (act === 'favori') { const v = !l.every(y => y.favori); stock.favori(ids, v); rendre(); return toast(v ? 'Ajouté aux favoris' : 'Retiré des favoris'); }
    if (act === 'horsligne') {
      const v = !l.every(y => y.horsligne);
      if (v) toast('Copie sur cet appareil…');
      try { const n = await stock.garderHorsLigne(ids, v); rendre(); toast(!n ? 'Ce dossier est vide.' : v ? pl(n, 'fichier disponible', 'fichiers disponibles') + ' hors ligne' : 'Retiré du mode hors ligne'); } catch (e) { rendre(); toast(CF.compte.traduire(e).message); }
      return;
    }
    if (act === 'exporter') return exporter(l);
    if (act === 'jeter') { stock.jeter(ids); etat.choix.clear(); rendre(); return toast(ids.length > 1 ? `${ids.length} éléments mis à la corbeille` : `« ${x.nom} » mis à la corbeille`, () => { stock.restaurer(ids); rendre(); }); }
    if (act === 'restaurer') { stock.restaurer(ids); etat.choix.clear(); rendre(); return toast(pl(ids.length, 'élément restauré', 'éléments restaurés')); }
    if (act === 'effacer') {
      if (await dialogue({ titre: 'Effacer définitivement ?', texte: `${pl(ids.length, 'élément sera effacé', 'éléments seront effacés')}. Cette action est irréversible.`, ok: 'Effacer', danger: true })) { stock.effacer(ids); etat.choix.clear(); rendre(); toast('Effacé définitivement'); }
      return;
    }
    if (act === 'renommer') {
      const e = x.dossier ? '' : (/\.[a-z0-9]{1,8}$/i.exec(x.nom) || [''])[0];
      const v = await dialogue({ titre: 'Renommer', champ: x.nom, sel: x.nom.length - e.length, ok: 'Renommer' });
      if (v && v !== x.nom) { stock.renommer(x.id, /\.[a-z0-9]{1,8}$/i.test(v) || !e ? v : v + e); rendre(); }
      return;
    }
    if (act === 'deplacer') {
      const v = await choisirDossier(ids);
      if (v) deplacer(ids, v);
    }
  }
  function deplacer(ids, vers) {
    const origine = ids.map(id => [id, stock.get(id).parent]), faits = stock.deplacer(ids, vers);
    etat.choix.clear(); rendre();
    if (!faits.length) return toast('Déjà à cet endroit.');
    toast(`${pl(faits.length, 'élément déplacé', 'éléments déplacés')} vers « ${vers === 'racine' ? 'Mes fichiers' : stock.get(vers).nom} »`, () => { origine.filter(o => faits.includes(o[0])).forEach(([id, p]) => stock.deplacer([id], p)); rendre(); });
  }
  /* Export : vers l'emplacement choisi (application), ou en téléchargement (navigateur) */
  let exports = 0;
  async function exporter(l) { exports++; try { await exporterTout(l); } finally { exports--; } }
  async function exporterTout(l) {
    const f = [];
    const voir = (x, c) => { if (x.dossier) stock.enfants(x.id).forEach(y => voir(y, c.concat(x.nom))); else f.push({ x, c: c.concat(x.nom) }); };
    l.forEach(x => voir(x, []));
    if (!f.length) return toast('Ce dossier est vide.');
    if (CF.MODE_DEMO && !f.every(y => y.x.fichier)) return toast('Fichier d\'exemple : rien à exporter en mode démo.');
    const seul = f.length === 1 && !l[0].dossier;
    if (bureau && !await bureau.exportOu(seul ? l[0].nom : null)) return;
    let n = 0;
    for (const { x, c } of f) {
      toast(`Export ${n + 1} sur ${f.length} : ${x.nom}`);
      try {
        if (!bureau) { const u = URL.createObjectURL(await stock.contenu(x)), a = document.createElement('a'); a.href = u; a.download = x.nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); } else {
          const h = await bureau.ecrireOuvrir(seul ? null : c);
          let bon = false;
          try { const lecteur = (x.fichier || x.horsligne || stock.lecture ? await stock.contenu(x) : await CF.drive.telecharger(x.id).then(r => ({ stream: () => r.body }))).stream().getReader(); for (;;) { const { done, value } = await lecteur.read(); if (done) break; await bureau.ecrire(h, value); } bon = true; } finally { await bureau.ecrireFermer(h, bon); }
        }
        n++;
      } catch (e) { return toast(`« ${x.nom} » : ${CF.compte.traduire(e).message}${n ? ` ${pl(n, 'fichier exporté', 'fichiers exportés')} avant l'arrêt.` : ''}`); }
    }
    toast(n > 1 ? n + ' fichiers exportés' : `« ${f[0].x.nom} » exporté`);
  }

  /* Ouvrir dans le logiciel associé : ce qui y est enregistré revient dans CPGefiles */
  async function dansLogiciel(id) {
    const x = stock.get(id);
    if (CF.MODE_DEMO) return toast('En mode démo, le fichier ne s\'ouvre pas dans son logiciel.');
    toast(`Ouverture de « ${x.nom} »…`);
    try { const r = await bureau.ouvrirCopie(id, x.nom, await (await stock.contenu(x)).arrayBuffer()); if (r) toast(r); } catch (e) { toast(CF.compte.traduire(e).message); }
  }
  async function reprendreCopie(id) {
    if (stock.lecture || !stock.get(id)) return;
    try {
      const o = await bureau.lireCopie(id); if (!o) return;
      const x = stock.get(id), e = stock.espace();
      if (e.utilise - x.taille + o.byteLength > e.total) return toast(`« ${x.nom} » n'est pas enregistré : l'espace de ${taille(e.total)} est plein. Ta version reste sur ce PC.`);
      await stock.nouvelleVersion(id, new Blob([o])); await bureau.copieEnvoyee(id); rendre(); toast(`« ${x.nom} » enregistré dans CPGefiles`);
    } catch (e) { toast('Enregistrement impossible : ' + CF.compte.traduire(e).message); }
  }

  async function nouveauDossier() {
    if (stock.lecture) return toast('Hors connexion : tu peux seulement consulter tes fichiers.');
    const p = etat.vue === 'dossier' ? etat.dossier : 'racine';
    const v = await dialogue({ titre: 'Nouveau dossier', champ: '', indice: 'Nom du dossier', ok: 'Créer' });
    if (!v) return;
    try { await stock.preparer(1); } catch (e) { return toast(CF.compte.traduire(e).message); }
    { const d = stock.creerDossier(v, p); if (etat.vue !== 'dossier' || etat.q) aller(p); else rendre(); choisir([d.id], d.id); }
  }

  /* ---------- Import ---------- */
  const envois = [];
  const actif = e => e.etat === 'attente' || e.etat === 'cours';
  async function importer(liste, parent) {
    const p = parent || (etat.vue === 'dossier' && !etat.q ? etat.dossier : 'racine');
    if (!liste.length) return;
    if (stock.lecture) return toast('Hors connexion : l\'import reprendra avec internet.');
    await stock.actualiser(3e4);
    // Tout ou rien : un dossier n'est jamais importé à moitié. Les imports en cours comptent.
    const e = stock.espace(), poids = liste.reduce((s, x) => s + x.f.size, 0);
    const reste = Math.max(0, e.total - e.utilise - envois.filter(actif).reduce((s, x) => s + x.f.size, 0));
    if (poids > reste || !reste) return dialogue({ titre: 'Espace insuffisant', ok: 'Compris', seul: true, texte: `Cet import pèse ${taille(poids)} et il reste ${taille(reste)} sur les ${taille(e.total)} de CPGefiles. Rien n'a été ajouté. ${e.corbeille ? 'Vide la corbeille pour libérer ' + taille(e.corbeille) + '.' : 'Supprime des fichiers, puis vide la corbeille.'}` });
    const crees = new Map(), chemins = new Set(liste.flatMap(({ chemin: c }) => c.map((_, i) => c.slice(0, i + 1).join('/'))));
    try { await stock.preparer(chemins.size); } catch (er) { return toast(CF.compte.traduire(er).message); }
    liste.forEach(({ f, chemin }) => {
      let d = p, c = '';
      chemin.forEach(s => { c += '/' + s; if (!crees.has(c)) crees.set(c, stock.creerDossier(s, d).id); d = crees.get(c); });
      envois.unshift({ f, d, p: 0, etat: 'attente' });
    });
    rendre(); $('#transferts').classList.remove('replie'); dessinerEnvois(); avancer();
  }
  // Trois envois à la fois, dans l'ordre d'arrivée
  function avancer() {
    while (envois.filter(e => e.etat === 'cours').length < 3) {
      const e = envois.filter(x => x.etat === 'attente').pop(); if (!e) break;
      e.etat = 'cours';
      stock.envoyer(e.f, e.d, p => { e.p = p * 100; bientot(); }).then(() => { e.etat = 'ok'; e.p = 100; }, er => { e.etat = 'erreur'; e.msg = CF.compte.traduire(er).message; }).then(() => { rendre(); dessinerEnvois(); avancer(); });
    }
  }
  let prevu = 0;
  const bientot = () => { if (!prevu) prevu = setTimeout(() => { prevu = 0; dessinerEnvois(); }, 120); };
  function dessinerEnvois() {
    const z = $('#transferts'), r = envois.filter(actif).length, rate = envois.filter(e => e.etat === 'erreur').length, ok = envois.length - rate, haut = (z.querySelector('.t-liste') || {}).scrollTop || 0;
    z.hidden = !envois.length;
    z.innerHTML = `<header><b>${r ? `Import de ${pl(r, 'fichier')}…` : rate ? `${pl(rate, 'échec')}, ${pl(ok, 'fichier importé', 'fichiers importés')}` : pl(ok, 'fichier importé', 'fichiers importés')}</b>${rate && !r ? '<button class="lien" data-t="relancer">Relancer</button>' : ''}<button class="ico" data-t="replier" aria-label="Réduire">${icone('chevron')}</button><button class="ico" data-t="fermer" aria-label="Fermer"${r ? ' disabled' : ''}>${icone('fermer')}</button></header>
      <div class="t-liste">${envois.slice(0, 60).map(e => `<div>${fichier(e.f.name)}<span><b>${esc(e.f.name)}</b>${e.etat === 'erreur' ? `<em>${esc(e.msg)}</em>` : `<span class="jauge"><i style="width:${e.p}%"></i></span>`}</span><small>${e.etat === 'ok' ? icone('check', 18) : e.etat === 'erreur' ? '' : Math.min(99, Math.round(e.p)) + ' %'}</small></div>`).join('')}</div>`;
    z.querySelector('.t-liste').scrollTop = haut;
  }
  $('#transferts').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'replier') $('#transferts').classList.toggle('replie'); else if (b.dataset.t === 'relancer') { envois.forEach(x => { if (x.etat === 'erreur') Object.assign(x, { etat: 'attente', p: 0 }); }); avancer(); dessinerEnvois(); } else { envois.length = 0; dessinerEnvois(); } });
  const deChoix = l => [...l].map(f => ({ f, chemin: (f.webkitRelativePath || '').split('/').slice(0, -1) }));
  ['#choix-fichiers', '#choix-dossier'].forEach(s => $(s).addEventListener('change', e => { importer(deChoix(e.target.files)); e.target.value = ''; }));
  // Dossiers déposés depuis l'explorateur : on parcourt leur arborescence
  async function deDepot(dt) {
    const entrees = [...dt.items].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean), r = [];
    const lire = async (e, c) => {
      if (e.isFile) return r.push({ f: await new Promise((o, n) => e.file(o, n)), chemin: c });
      const l = e.createReader(); let lot;
      do { lot = await new Promise((o, n) => l.readEntries(o, n)); for (const y of lot) await lire(y, c.concat(e.name)); } while (lot.length);
    };
    if (!entrees.length) return [...dt.files].map(f => ({ f, chemin: [] }));
    for (const e of entrees) await lire(e, []);
    return r;
  }

  /* ---------- Glisser-déposer ---------- */
  let glisse = null, prof = 0;
  const cible = e => { const c = e.target.closest('[data-id],[data-aller]'); if (!c) return null; const id = c.dataset.id || c.dataset.aller; return id === 'racine' || (stock.get(id) || {}).dossier ? { c, id } : null; };
  const nettoyer = () => { $$('.survol').forEach(x => x.classList.remove('survol')); };
  document.addEventListener('dragstart', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    const id = el.dataset.id; if (!etat.choix.has(id)) choisir([id], id);
    if (stock.lecture || etat.vue === 'corbeille') return e.preventDefault();
    glisse = [...etat.choix]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', glisse.map(i => stock.get(i).nom).join('\n'));
    const f = document.createElement('div'); f.className = 'fantome'; f.textContent = glisse.length > 1 ? pl(glisse.length, 'élément') : stock.get(id).nom; document.body.append(f); e.dataTransfer.setDragImage(f, 12, 12); setTimeout(() => f.remove());
  });
  document.addEventListener('dragend', () => { glisse = null; nettoyer(); });
  const externe = e => !glisse && e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragenter', e => { if (externe(e) && !$('#app').hidden && $('#apercu').hidden && !$('#dlg').open) { prof++; const c = etat.vue === 'dossier' && etat.dossier !== 'racine' ? stock.get(etat.dossier).nom : 'Mes fichiers'; $('#depot-ou').textContent = 'Import dans « ' + c + ' »'; $('#depot').hidden = false; } });
  document.addEventListener('dragleave', e => { if (externe(e) && --prof <= 0) { prof = 0; $('#depot').hidden = true; } });
  document.addEventListener('dragover', e => { e.preventDefault(); nettoyer(); if (!glisse) return; const t = cible(e); const ok = t && !glisse.some(id => stock.estDans(t.id, id)); e.dataTransfer.dropEffect = ok ? 'move' : 'none'; if (ok) t.c.classList.add('survol'); });
  document.addEventListener('drop', async e => {
    e.preventDefault(); prof = 0; $('#depot').hidden = true; nettoyer();
    if (glisse) { const t = cible(e), g = glisse; glisse = null; if (t && !g.some(id => stock.estDans(t.id, id))) deplacer(g, t.id); return; }
    if (externe(e) && !$('#app').hidden && $('#apercu').hidden && !$('#dlg').open) importer(await deDepot(e.dataTransfer));
  });

  /* ---------- Menus ---------- */
  function menu(x, y, items) {
    const m = $('#menu-contexte');
    m.innerHTML = items.map((i, k) => i ? `<button role="menuitem" data-k="${k}" class="${i[3] ? 'danger' : ''}">${icone(i[0], 18)}<span>${i[1]}</span></button>` : '<hr>').join('');
    m.hidden = false; m._i = items;
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    m.querySelector('button').focus({ preventScroll: true });
  }
  const fermerMenu = () => { $('#menu-contexte').hidden = true; };
  $('#menu-contexte').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const f = $('#menu-contexte')._i[b.dataset.k][2]; fermerMenu(); f(); });
  $('#menu-contexte').addEventListener('keydown', e => { if (!/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const l = $$('#menu-contexte button'), i = l.indexOf(document.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#menu-contexte')) fermerMenu(); });
  function menuElement(id, x, y) {
    if (!etat.choix.has(id)) choisir([id], id);
    const ids = [...etat.choix], l = ids.map(stock.get), un = l.length === 1 && l[0], a = k => () => agir(k, ids);
    if (l[0].corbeille) return menu(x, y, [['restaurer', 'Restaurer', a('restaurer')], null, ['corbeille', 'Effacer définitivement', a('effacer'), 1]]);
    menu(x, y, [
      un && ['oeil', 'Ouvrir', a('ouvrir')], un && (bureau || CF.MODE_DEMO) && CF.OUVRABLES.includes(ext(un.nom)) && ['lhe', ext(un.nom) === 'lhe' ? 'Ouvrir dans LaTeX Home Edition' : 'Ouvrir dans son logiciel', () => dansLogiciel(un.id)],
      ['exporter', 'Exporter', a('exporter')], null,
      ['etoile', l.every(y => y.favori) ? 'Retirer des favoris' : 'Ajouter aux favoris', a('favori')], ['horsligne', l.every(y => y.horsligne) ? 'Ne plus garder hors ligne' : 'Garder hors ligne', a('horsligne')], null,
      un && ['crayon', 'Renommer', a('renommer')], ['deplacer', 'Déplacer…', a('deplacer')], null, ['corbeille', 'Supprimer', a('jeter'), 1],
    ].filter(i => i !== false));
  }
  const menuNouveau = (x, y) => menu(x, y, [['importer', 'Importer des fichiers', () => $('#choix-fichiers').click()], ['dossier', 'Importer un dossier', () => $('#choix-dossier').click()], null, ['dossierPlus', 'Nouveau dossier', nouveauDossier]]);

  /* ---------- Dialogues ---------- */
  const dlg = $('#dlg');
  function dialogue(o) {
    return new Promise(fin => {
      dlg.className = '';
      dlg.innerHTML = `<form method="dialog"><h2>${esc(o.titre)}</h2>${o.texte ? `<p>${esc(o.texte)}</p>` : ''}${o.champ !== undefined ? `<input id="dlg-champ" aria-label="${esc(o.indice || o.titre)}" maxlength="200" value="${esc(o.champ)}" placeholder="${esc(o.indice || '')}" autocomplete="off">` : ''}${o.html || ''}<div class="d-act">${o.seul ? '' : '<button class="btn" type="button" data-non>Annuler</button>'}<button class="btn plein${o.danger ? ' rouge' : ''}" value="ok">${esc(o.ok)}</button></div></form>`;
      const c = $('#dlg-champ');
      dlg.returnValue = '';
      if (!o.seul) dlg.querySelector('[data-non]').onclick = () => dlg.close('');
      dlg.onclose = () => fin(dlg.returnValue !== 'ok' ? null : c ? c.value.trim() : o.valeur ? o.valeur() : true);
      dlg.showModal();
      if (c) { c.focus(); c.setSelectionRange(0, o.sel === undefined ? c.value.length : o.sel); }
      if (o.apres) o.apres();
    });
  }
  function choisirDossier(ids) {
    let v = null;
    const br = (p, n) => stock.enfants(p).filter(x => x.dossier && !ids.includes(x.id)).sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99) || a.nom.localeCompare(b.nom, 'fr')).map(x => `<button type="button" data-d="${x.id}" style="padding-left:${12 + n * 22}px">${dossier(x.couleur, x.signe)}<span>${esc(x.nom)}</span></button>${br(x.id, n + 1)}`).join('');
    return dialogue({
      titre: ids.length > 1 ? `Déplacer ${ids.length} éléments` : `Déplacer « ${stock.get(ids[0]).nom} »`, ok: 'Déplacer ici', valeur: () => v,
      html: `<div class="arbre"><button type="button" data-d="racine">${dossier('violet')}<span>Mes fichiers</span></button>${br('racine', 1)}</div>`,
      apres() { const ok = dlg.querySelector('[value=ok]'); ok.disabled = true; dlg.querySelector('.arbre').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; v = b.dataset.d; ok.disabled = false; dlg.querySelectorAll('[data-d]').forEach(y => y.setAttribute('aria-pressed', y === b)); }; },
    });
  }
  let tt;
  function toast(t, annuler) {
    const z = $('#toast'); z.innerHTML = `<span>${esc(t)}</span>${annuler ? '<button>Annuler</button>' : ''}`; z.hidden = false;
    if (annuler) z.querySelector('button').onclick = () => { z.hidden = true; annuler(); };
    clearTimeout(tt); tt = setTimeout(() => { z.hidden = true; }, annuler ? 7000 : 3500);
  }

  /* ---------- Souris et clavier ---------- */
  document.addEventListener('click', e => {
    const d = s => e.target.closest(s); let b;
    if ((b = d('[data-vue]'))) return vue(b.dataset.vue);
    if ((b = d('[data-aller]'))) return aller(b.dataset.aller);
    if (d('[data-importer]')) return $('#choix-fichiers').click();
    if ((b = d('[data-voir]'))) return apercu(b.dataset.voir);
    if ((b = d('[data-plus]'))) { const r = b.getBoundingClientRect(); return menuElement(b.dataset.plus, r.right - 230, r.bottom + 4); }
    if ((b = d('[data-tri]'))) { if (etat.tri === b.dataset.tri) etat.sens *= -1; else { etat.tri = b.dataset.tri; etat.sens = b.dataset.tri === 'nom' ? 1 : -1; } return rendre(); }
    if ((b = d('[data-aff]'))) { etat.affichage = b.dataset.aff; memo('affichage', etat.affichage); return rendre(); }
    if ((b = d('[data-filtre]'))) { etat.filtre = b.dataset.filtre; return rendre(); }
    if ((b = d('#barre [data-act]'))) return agir(b.dataset.act, [...etat.choix]);
    if ((b = d('.el'))) {
      const id = b.dataset.id;
      if (e.pointerType === 'touch') return ouvrir(id);
      if (e.shiftKey && etat.ancre) { const i = etat.ordre.indexOf(etat.ancre), j = etat.ordre.indexOf(id); return choisir(etat.ordre.slice(Math.min(i, j), Math.max(i, j) + 1)); }
      if (e.ctrlKey || e.metaKey || d('.coche')) { const s = new Set(etat.choix); s.has(id) ? s.delete(id) : s.add(id); return choisir(s, id); }
      return choisir([id], id);
    }
    if (d('#contenu') && etat.choix.size) choisir([]);
  });
  document.addEventListener('dblclick', e => { const b = e.target.closest('.el'); if (b && !e.target.closest('button,.coche')) ouvrir(b.dataset.id); });
  document.addEventListener('contextmenu', e => {
    if ($('#app').hidden || !$('#apercu').hidden || e.target.closest('input')) return;
    const b = e.target.closest('.el'); if (!b && !e.target.closest('#contenu')) return;
    e.preventDefault();
    if (b) menuElement(b.dataset.id, e.clientX, e.clientY); else if (etat.vue === 'dossier') menuNouveau(e.clientX, e.clientY);
  });
  document.addEventListener('keydown', e => {
    if ($('#app').hidden || dlg.open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (vu) fermerApercu(); return $('#q').select(); }
    if (vu) { if (e.key === 'Escape') fermerApercu(); if (e.key === 'ArrowLeft') { const b = $('.a-prec'); b && b.click(); } if (e.key === 'ArrowRight') { const b = $('.a-suiv'); b && b.click(); } return; }
    if (e.key === 'Escape') { if (!$('#menu-contexte').hidden) return fermerMenu(); if (document.activeElement === $('#q') && etat.q) { $('#q').value = ''; etat.q = ''; return rendre(); } if (etat.choix.size) return choisir([]); return; }
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !$('#menu-contexte').hidden) return;
    const el = e.target.closest('.el'), ids = etat.choix.size ? [...etat.choix] : el ? [el.dataset.id] : [];
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); return choisir(etat.ordre); }
    if (e.key === 'Enter' && el) { e.preventDefault(); return ouvrir(el.dataset.id); }
    if (e.key === ' ' && el) { e.preventDefault(); const s = new Set(etat.choix); s.has(el.dataset.id) ? s.delete(el.dataset.id) : s.add(el.dataset.id); return choisir(s, el.dataset.id); }
    if (e.key === 'Delete' && ids.length) return agir(etat.vue === 'corbeille' && !etat.q ? 'effacer' : 'jeter', ids);
    if (e.key === 'F2' && ids.length === 1 && etat.vue !== 'corbeille') return agir('renommer', ids);
    if (e.key === 'Backspace' && etat.vue === 'dossier' && etat.dossier !== 'racine') return aller(stock.get(etat.dossier).parent);
    if (/^Arrow/.test(e.key)) {
      const l = $$('.el'); if (!l.length) return; e.preventDefault();
      const i = l.indexOf(el), y = i >= 0 && l[i].offsetTop, parLigne = Math.max(1, l.filter(x => x.offsetTop === l[0].offsetTop).length);
      const j = i < 0 ? 0 : i + ({ ArrowDown: parLigne, ArrowUp: -parLigne, ArrowRight: 1, ArrowLeft: -1 }[e.key]);
      if (l[j]) { l[j].focus(); choisir([l[j].dataset.id], l[j].dataset.id); }
    }
  });
  $('#q').addEventListener('input', e => { etat.q = e.target.value.trim(); if (!etat.q) etat.filtre = ''; etat.choix.clear(); rendre(); });
  $('#nouveau').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menuNouveau(r.left, r.bottom + 6); };
  $('#menu').onclick = () => { document.body.classList.add('cote-ouvert'); $('#voile').hidden = false; };
  $('#voile').onclick = fermerCote;

  /* ---------- Thème, connexion ---------- */
  const sombre = () => document.documentElement.dataset.theme === 'dark';
  function theme(t) { document.documentElement.dataset.theme = t; $('#theme').innerHTML = icone(t === 'dark' ? 'soleil' : 'lune'); if (bureau) bureau.theme(t); }
  $('#theme').onclick = () => { const t = sombre() ? 'light' : 'dark'; memo('theme', t); theme(t); };
  $('#compte').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.right - 230, r.bottom + 6, [!CF.MODE_DEMO && !stock.lecture && ['restaurer', 'Actualiser', async () => { await stock.actualiser(0); toast('À jour avec Google Drive'); }], maj && ['importer', 'Redémarrer pour mettre à jour', installerMaj], ['sortir', 'Se déconnecter', sortir], version && ['oeil', 'Version ' + version, () => toast(maj ? `La version ${maj} s'installera à la fermeture.` : 'Les mises à jour s\'installent toutes seules.')]].filter(Boolean)); };
  let version = '', maj = null;
  /* Mise à jour prête : compte à rebours, en pause tant que quelque chose est en cours */
  let compteur = null;
  const libre = () => !envois.some(actif) && !stock.occupe() && !exports;
  function installerMaj() { if (!libre()) return toast('Attends la fin des envois et des exports. La mise à jour s\'installera aussi à la fermeture.'); clearInterval(compteur); $('#maj').innerHTML = '<span>Installation…</span>'; bureau.installerMaj(); }
  function majRecue(m) {
    const z = $('#maj');
    if (m.etat === 'rien') { z.hidden = true; return; }
    z.hidden = false;
    if (m.etat === 'cours') { z.innerHTML = `<span>Mise à jour ${esc(m.version)} : ${m.p} %</span>`; return; }
    maj = m.version; let reste = 10;
    z.innerHTML = '<span></span><button>Redémarrer</button><button>Plus tard</button>';
    const [oui, non] = z.querySelectorAll('button'), dire = () => { z.firstChild.textContent = `CPGefiles ${maj} est prête` + (reste < 10 ? ` : redémarrage dans ${reste} s` : ''); };
    oui.onclick = installerMaj; non.onclick = () => { clearInterval(compteur); z.hidden = true; };
    dire(); clearInterval(compteur);
    compteur = setInterval(() => {
      const saisie = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.value;
      reste = libre() && calme() && !saisie ? reste - 1 : 10;
      if (reste < 1) installerMaj(); else dire();
    }, 1000);
  }
  const ecran = z => ['#connexion', '#attente', '#app'].forEach(s => { $(s).hidden = s !== z; });
  function attendre(t, erreur) { $('#attente-txt').textContent = t; $('#attente-act').hidden = !erreur; $('#attente').classList.toggle('charge', !erreur); ecran('#attente'); }
  const refuser = t => { const z = $('#err-connexion'); z.className = 'erreur'; z.textContent = t; z.hidden = false; };
  async function sortir() {
    if (envois.some(actif) || stock.occupe()) return toast('Attends la fin des envois avant de te déconnecter.');
    if (!CF.MODE_DEMO) { await CF.compte.deconnecter(); await stock.oublier(); if (bureau) await bureau.oublierCopies(); }
    envois.length = 0; dessinerEnvois(); ecran('#connexion');
  }
  async function entrer() {
    if (CF.MODE_DEMO) { ecran('#app'); return aller('racine'); }
    attendre('Ouverture de tes fichiers…');
    try {
      await CF.compte.jeton(); await stock.charger(); stock.lecture = false;
      ecran('#app'); aller('racine');
      if (bureau) for (const id of await bureau.copiesModifiees()) await reprendreCopie(id);
    } catch (er) {
      const e = CF.compte.traduire(er);
      if (e.code === 'CPGE_REFUS' || e.code === 'CPGE_SESSION') { await CF.compte.deconnecter(); if (e.code === 'CPGE_REFUS') await stock.oublier(); ecran('#connexion'); return refuser(e.message); }
      if (e.code === 'RESEAU' && await stock.ouvrirHorsLigne()) { ecran('#app'); aller('racine'); return toast('Hors connexion : tes fichiers gardés hors ligne restent lisibles.'); }
      attendre(e.message, true);
    }
  }
  $('#form-connexion').onsubmit = async e => {
    e.preventDefault(); $('#err-connexion').hidden = true;
    if (CF.MODE_DEMO) return entrer();
    const b = e.target.querySelector('[type=submit]'), mdp = $('#mdp').value;
    if (!$('#mail').value.trim() || !mdp) return refuser('Écris ton adresse e-mail et ton mot de passe.');
    b.disabled = true;
    try { await CF.compte.connecter($('#mail').value, mdp); $('#mdp').value = ''; await entrer(); } catch (er) { refuser(er.message); } finally { b.disabled = false; }
  };
  $('#oublie').onclick = async () => {
    const m = $('#mail').value; if (!m.trim()) return refuser('Écris d\'abord ton adresse e-mail.');
    try { await CF.compte.oublie(m); refuser('Si un compte existe, un e-mail vient de partir. Le lien ouvre la page des comptes LaTeX Home Edition : le mot de passe est le même.'); $('#err-connexion').className = 'erreur info'; } catch (er) { refuser(er.message); }
  };
  $('#reessayer').onclick = entrer; $('#changer').onclick = sortir;

  stock.surErreur(e => { rendre(); toast('Changement non enregistré : ' + CF.compte.traduire(e).message); setTimeout(rendre, 1500); });
  const calme = () => $('#apercu').hidden && !dlg.open && $('#menu-contexte').hidden && !etat.choix.size;
  stock.surMaj(() => { if (etat.vue === 'dossier' && etat.dossier !== 'racine' && !stock.get(etat.dossier)) etat.dossier = 'racine'; if (!$('#app').hidden) rendre(); });
  addEventListener('focus', () => { if (!$('#app').hidden && calme() && !envois.some(actif)) stock.actualiser(6e4); });
  addEventListener('online', () => { if (stock.lecture && !$('#app').hidden) { if (vu) fermerApercu(); entrer(); } });
  addEventListener('beforeunload', e => { if (!CF.MODE_DEMO && (envois.some(actif) || stock.occupe())) e.preventDefault(); });
  if (bureau) {
    bureau.surCopie(reprendreCopie);
    bureau.version().then(v => { version = v; });
    bureau.surMaj(majRecue);
  }

  if (bureau) document.body.classList.add('bureau', bureau.plateforme);
  $('#menu').innerHTML = icone('menu'); $('#ico-recherche').innerHTML = icone('recherche', 18); $('#ico-depot').innerHTML = icone('importer', 44); $('#nouveau').innerHTML = icone('plus') + '<span>Nouveau</span>';
  theme(memo('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  if (CF.MODE_DEMO) { $('#mail').placeholder = 'Mode démo : clique sur « Se connecter »'; } else if (CF.compte.memorise()) entrer();
})();
