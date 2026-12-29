/* Interface de CPGefiles. */
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const { icone, dossier, fichier, ext, type, stock, esc } = CF;
  const bureau = window.cpgeBureau || null;
  const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem('cpge-' + k); localStorage.setItem('cpge-' + k, v); } catch (e) { return null; } };

  const etat = { vue: 'dossier', dossier: 'racine', q: '', filtre: '', choix: new Set(), ancre: null, affichage: memo('affichage') || 'liste', tri: 'perso', sens: 1 };
  const VUES = {
    dossier: ['Mes fichiers', 'dossier'], recents: ['Récents', 'recent'], favoris: ['Favoris', 'etoile'],
    horsligne: ['Hors ligne', 'horsligne'], corbeille: ['Corbeille', 'corbeille'], lourds: ['Espace utilisé', ''],
  };
  const vraies = () => memo('vignettes') !== 'non';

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
    if (etat.q) return stock.chercher(etat.q).filter(x => (!etat.filtre || (!x.dossier && type(x.nom)[0] === etat.filtre)) && (!etat.ou || stock.estDans(x.id, etat.ou)) && (!etat.age || Date.now() - x.date < etat.age * 864e5));
    return etat.vue === 'dossier' ? stock.enfants(etat.dossier) : stock[etat.vue]();
  }
  function trier(l) {
    if (/recents|lourds/.test(etat.vue) && !etat.q) return l;
    const c = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
    const tri = triVu(); if (tri === 'perso') return l.slice().sort((a, b) => rang(a) - rang(b) || (b.dossier - a.dossier) || c.compare(a.nom, b.nom));
    const val = { nom: (a, b) => c.compare(a.nom, b.nom), date: (a, b) => a.date - b.date, taille: (a, b) => a.taille - b.taille }[tri];
    return l.slice().sort((a, b) => (b.dossier - a.dossier) || etat.sens * val(a, b) || c.compare(a.nom, b.nom));
  }
  const rang = x => x.ordre ?? 1e6;
  // « Mon ordre » n'a de sens que dans un dossier ; l'accueil le suit toujours
  const triVu = () => etat.q || etat.vue !== 'dossier' ? (etat.tri === 'perso' ? 'nom' : etat.tri) : etat.dossier === 'racine' ? 'perso' : etat.tri;
  const matieres = () => stock.enfants('racine').filter(x => x.dossier).sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, 'fr'));
  const icoDe = x => x.dossier ? dossier(x.couleur, x.signe) : fichier(x.nom);
  const ou = x => { const c = stock.chemin(x.id).slice(0, -1); return c.length ? c.map(y => y.nom).join(' / ') : 'Mes fichiers'; };

  /* ---------- Rendu ---------- */
  function rendre() {
    const vus = trier(elements()), racine = etat.vue === 'dossier' && etat.dossier === 'racine' && !etat.q;
    etat.ordre = vus.map(x => x.id);
    etat.choix.forEach(id => { if (!etat.ordre.includes(id)) etat.choix.delete(id); });
    rendreCote(); rendreBarre(vus); verifierOnglets(); dessinerOnglets();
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
    peindreChoix(); CF.vignettes.suivre($$('#contenu [data-vig]'));
  }
  const boutonPlus = x => `<button class="ico plus" data-plus="${x.id}" aria-label="Actions pour ${esc(x.nom)}">${icone('points')}</button>`;
  const marques = x => (x.favori ? `<span class="m fav" title="Favori">${icone('etoile', 15)}</span>` : '') + (x.horsligne ? `<span class="m" title="Disponible hors ligne">${icone('horsligne', 15)}</span>` : '') + (x.partage ? `<span class="m" title="Partagé par lien">${icone('lien', 15)}</span>` : '');
  function vignette(x) {
    const e = type(x.nom)[0], c = type(x.nom)[1];
    const vraie = vraies() && CF.vignettes.html(x), m = vraies() ? CF.vignettes.marque(x) : '';
    if (vraie) return vraie;
    if (x.dossier) return `<span class="vig vd">${dossier(x.couleur, x.signe)}</span>`;
    if (e === 'PY') return `<span class="vig vc"${m}><i style="width:44%"></i><i style="width:62%;margin-left:10%"></i><i style="width:36%;margin-left:10%"></i><i style="width:52%;margin-left:20%"></i><i style="width:30%"></i>${fichier(x.nom)}</span>`;
    if (['PDF', 'LHE', 'DOC', 'TXT', 'TEX'].includes(e)) return `<span class="vig vp"${m}><span class="mini" style="--c:${c}"><em>${esc(nomSimple(x.nom))}</em><i></i><i></i><i style="width:60%"></i><i class="fx"></i><i></i><i style="width:78%"></i></span>${fichier(x.nom)}</span>`;
    return `<span class="vig vf"${m}>${fichier(x.nom)}</span>`;
  }
  function corps(l, avecOu) {
    if (etat.affichage === 'grille') return `<div class="grille">${l.map(x => `<div class="tuile el" tabindex="0" role="button" data-id="${x.id}" draggable="true">${vignette(x)}<div class="t-bas"><b title="${esc(x.nom)}">${esc(x.nom)}</b>${boutonPlus(x)}<small>${x.dossier ? pl(stock.compte(x.id), 'fichier') : quand(x.date)} ${marques(x)}</small></div></div>`).join('')}</div>`;
    const tri = triVu(), tete = (k, t) => `<button data-tri="${k}" class="${tri === k ? 'actif' : ''}">${t}${tri === k ? `<span>${etat.sens > 0 ? '↑' : '↓'}</span>` : ''}</button>`;
    return `<div class="liste${avecOu ? ' avec-ou' : ''}"><div class="ligne tete">${tete('nom', 'Nom')}${avecOu ? '<span class="ou">Emplacement</span>' : ''}${tete('date', 'Modifié')}${tete('taille', 'Taille')}<span></span></div>
      ${l.map(x => `<div class="ligne el" tabindex="0" role="button" data-id="${x.id}" draggable="true"><span class="nom"><span class="coche">${icone('check', 14)}</span>${icoDe(x)}<b title="${esc(x.nom)}">${esc(x.nom)}</b>${marques(x)}</span>${avecOu ? `<span class="ou">${esc(ou(x))}</span>` : ''}<span class="date">${quand(x.date)}</span><span class="taille">${x.dossier ? pl(stock.compte(x.id), 'fichier') : taille(x.taille)}</span>${boutonPlus(x)}</div>`).join('')}</div>`;
  }
  function rienIci() {
    const t = etat.q ? ['recherche', 'Aucun résultat', `Rien ne correspond à « ${esc(etat.q)} »${etat.filtre ? ' avec ce filtre' : ''}.`]
      : { dossier: ['importer', 'Ce dossier est vide', 'Glisse tes fichiers ici, ou utilise le bouton « Nouveau ».'], favoris: ['etoile', 'Aucun favori', 'Marque d\'une étoile ce que tu ouvres souvent.'], horsligne: ['horsligne', 'Rien hors ligne', 'Garde un fichier hors ligne pour le lire sans internet.'], corbeille: ['corbeille', 'La corbeille est vide', 'Les éléments supprimés arrivent ici. Google Drive les efface au bout de 30 jours.'], recents: ['recent', 'Rien de récent', ''], lourds: ['dossier', 'Aucun fichier', ''] }[etat.vue];
    return `<div class="vide"><span>${icone(t[0], 40)}</span><h2>${t[1]}</h2><p>${t[2]}</p></div>`;
  }
  function rendreCote() {
    $('#nav').innerHTML = Object.entries(VUES).filter(v => v[1][1]).map(([k, [n, i]]) => `<button data-vue="${k}"${!etat.q && etat.vue === k && (k !== 'dossier' || etat.dossier === 'racine') ? ' aria-current="page"' : ''}>${icone(i)}<span>${n}</span></button>`).join('')
      + `<h3>Matières</h3>` + matieres().map(x => `<button data-aller="${x.id}"${!etat.q && etat.vue === 'dossier' && stock.estDans(etat.dossier, x.id) ? ' aria-current="page"' : ''}>${dossier(x.couleur, x.signe)}<span>${esc(x.nom)}</span></button>`).join('');
    $('#mnemo').hidden = !!etat.q || etat.vue !== 'dossier' || !CF.avecMnemo(stock.chemin(etat.dossier));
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
      if (!(etat.vue === 'dossier' && etat.dossier === 'racine' && !etat.q)) d += (/recents|lourds/.test(etat.vue) && !etat.q ? '' : `<button class="ico" id="trier" aria-label="Trier" title="Trier">${icone('tri', 18)}</button>`) + `<div class="bascule" role="group" aria-label="Affichage"><button data-aff="liste" aria-pressed="${etat.affichage === 'liste'}" aria-label="Liste" title="Liste">${icone('liste', 18)}</button><button data-aff="grille" aria-pressed="${etat.affichage === 'grille'}" aria-label="Grille" title="Grille">${icone('grille', 18)}</button></div>`;
    }
    const filtres = etat.q ? `<div class="filtres">${[['', 'Tout'], ['PDF', 'PDF'], ['LHE', 'LaTeX'], ['IMG', 'Images'], ['PY', 'Python'], ['XLS', 'Tableurs']].map(([k, t]) => `<button data-filtre="${k}" aria-pressed="${etat.filtre === k}">${t}</button>`).join('')}<select id="f-ou" aria-label="Matière"><option value="">Toutes les matières</option>${matieres().map(m => `<option value="${m.id}"${etat.ou === m.id ? ' selected' : ''}>${esc(m.nom)}</option>`).join('')}</select><select id="f-age" aria-label="Date">${[['', 'N\'importe quand'], [1, 'Depuis hier'], [7, '7 derniers jours'], [30, '30 derniers jours'], [365, '12 derniers mois']].map(([v, t]) => `<option value="${v}"${String(etat.age || '') === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : '';
    $('#barre').innerHTML = `<div class="b1">${g}<div class="b-act">${d}</div></div>${filtres}`;
  }
  function peindreChoix() { $$('.el').forEach(e => { const s = etat.choix.has(e.dataset.id); e.classList.toggle('choisi', s); e.setAttribute('aria-pressed', s); }); }
  function choisir(ids, ancre) { etat.choix = new Set(ids); if (ancre !== undefined) etat.ancre = ancre; peindreChoix(); rendreBarre(trier(elements())); }

  /* ---------- Navigation ---------- */
  function aller(id) { Object.assign(etat, { vue: 'dossier', dossier: id, q: '', filtre: '', ou: '', age: 0 }); $('#q').value = ''; etat.choix.clear(); fermerCote(); rendre(); entree(); }
  function vue(v) { if (v === 'dossier') return aller('racine'); Object.assign(etat, { vue: v, q: '', filtre: '', ou: '', age: 0 }); $('#q').value = ''; etat.choix.clear(); fermerCote(); rendre(); entree(); }
  let te; const entree = () => { const z = $('#contenu'); z.scrollTop = 0; z.classList.remove('entre'); void z.offsetWidth; z.classList.add('entre'); clearTimeout(te); te = setTimeout(() => z.classList.remove('entre'), 650); };
  const fermerCote = () => { document.body.classList.remove('cote-ouvert'); $('#voile').hidden = true; };
  function ouvrir(id) {
    const x = stock.get(id);
    if (stock.chemin(id).some(y => y.corbeille)) return toast('Restaure cet élément pour l\'ouvrir.');
    x.dossier ? aller(id) : apercu(id);
  }

  /* ---------- Onglets ----------
     « etat », « vu », « suite » et « avant » décrivent l'onglet affiché ; les autres gardent les leurs. */
  const CHAMPS = ['vue', 'dossier', 'q', 'filtre', 'ou', 'age', 'tri', 'sens', 'choix', 'ancre'];
  let numero = 0, onglets = [], actif = null, fermes = [];
  const neuf = o => ({ id: ++numero, vue: 'dossier', dossier: 'racine', q: '', filtre: '', ou: '', age: 0, tri: 'perso', sens: 1, choix: new Set(), ancre: null, haut: 0, vu: null, suite: [], avant: null, volet: null, ...o });
  const barre = CF.onglets($('#onglets'), { activer: id => activer(parId(id)), fermer: id => fermerOnglet(parId(id)), ranger: ids => { onglets = ids.map(parId).filter(Boolean); dessinerOnglets(); } });
  const parId = id => onglets.find(o => o.id === id);
  // mnemo occupe un onglet comme un fichier ouvert ; un seul à la fois, car il garde ses cartes en mémoire
  const MNEMO = 'mnemo', ongletMnemo = () => onglets.find(o => (o === actif ? vu : o.vu) === MNEMO);
  const perdu = id => id !== MNEMO && (!stock.get(id) || stock.chemin(id).some(y => y.corbeille));
  function dessinerOnglets() {
    barre.dessiner(onglets.map(o => {
      const s = o === actif ? { ...etat, vu } : o;
      if (s.vu === MNEMO) return { id: o.id, fichier: true, ico: icone('cartes', 18), nom: 'mnemo', titre: 'mnemo, cartes de révision' };
      const x = s.vu ? stock.get(s.vu) : !s.q && s.vue === 'dossier' && s.dossier !== 'racine' && stock.get(s.dossier);
      const r = { id: o.id, fichier: !!s.vu, fixe: onglets.length < 2 && !s.vu && !s.q && s.vue === 'dossier' && s.dossier === 'racine' };
      if (x) return { ...r, ico: icoDe(x), nom: x.nom, titre: (ou(x) === 'Mes fichiers' ? '' : ou(x) + ' / ') + x.nom };
      const [nom, i] = s.q ? [`« ${s.q} »`, 'recherche'] : [VUES[s.vue][0], VUES[s.vue][1] || 'dossier'];
      return { ...r, ico: icone(i, 18), nom, titre: nom };
    }), actif.id);
  }
  // Dossier ou fichier supprimé pendant qu'un onglet en arrière-plan le montrait
  function verifierOnglets() {
    onglets.forEach(o => {
      if (o === actif) return;
      if (o.vu && perdu(o.vu)) { o.vu = null; if (o.volet) { const v = o.volet; o.volet = null; retirer(v); } }
      if (o.vue === 'dossier' && o.dossier !== 'racine' && perdu(o.dossier)) { const c = stock.get(o.dossier) && stock.chemin(o.dossier).find(y => y.corbeille); o.dossier = c && (c.parent === 'racine' || stock.get(c.parent)) ? c.parent : 'racine'; }
    });
  }
  function garderOnglet() { CHAMPS.forEach(k => { actif[k] = etat[k]; }); Object.assign(actif, { haut: $('#contenu').scrollTop, vu, suite, avant }); }
  function lireOnglet(o) {
    actif = o; CHAMPS.forEach(k => { etat[k] = o[k]; }); ({ vu, suite, avant } = o); $('#q').value = o.q; fermerMenu(); fermerCote(); prof = 0; depot.fermer();
    rendre(); $('#contenu').scrollTop = o.haut; montrerVolets();
    if (vu === MNEMO) return montrerMnemo();
    if (vu && !o.volet) { const id = vu; vu = null; point = null; return apercu(id); }
    (o.volet ? o.volet.querySelector('[data-act=fermer]') : $('#principal')).focus({ preventScroll: true });
  }
  function activer(o) { if (!o || o === actif) return; garderOnglet(); lireOnglet(o); }
  function ajouterOnglet(o, devant, i = onglets.length) { onglets.splice(i, 0, o); devant ? activer(o) : dessinerOnglets(); return o; }
  const nouvelOnglet = () => ajouterOnglet(neuf(), true);
  // En arrière-plan au clic de la molette, devant depuis le menu
  function ouvrirOnglets(ids, devant) {
    if (ids.some(perdu)) return toast('Restaure cet élément pour l\'ouvrir.');
    const l = ids.map(id => ajouterOnglet(neuf(stock.get(id).dossier ? { dossier: id } : { dossier: stock.get(id).parent, vu: id })));
    if (devant) activer(l[0]);
  }
  // mnemo peut avoir un ensemble pas encore enregistré : on lui demande avant de fermer son onglet
  let fermeture = null;
  addEventListener('message', e => {
    const o = fermeture; if (!o || !o.volet || e.source !== o.volet.firstChild.contentWindow || !/^mnemo-(oui|non)$/.test(e.data)) return;
    fermeture = null; if (e.data === 'mnemo-oui' && onglets.includes(o)) fermerOnglet(o, true);
  });
  function fermerOnglet(o, sur) {
    if (!o) return;
    if (sur !== true && o === ongletMnemo() && o.volet) { fermeture = o; return o.volet.firstChild.contentWindow.postMessage('mnemo-fermer', '*'); }
    if (o === actif) garderOnglet();
    const i = onglets.indexOf(o), v = o.volet; o.volet = null;
    if (o.vu || o.q || o.vue !== 'dossier' || o.dossier !== 'racine') { fermes.push([o, i]); fermes = fermes.slice(-20); }
    onglets.splice(i, 1); if (!onglets.length) onglets.push(neuf());
    if (v) retirer(v);
    o === actif ? lireOnglet(onglets[Math.min(i, onglets.length - 1)]) : dessinerOnglets();
  }
  function montrerMnemo() {
    if (!actif.volet) { const v = actif.volet = document.createElement('div'); v.className = 'volet'; v.innerHTML = `<iframe title="mnemo" src="${CF.MNEMO}"></iframe>`; $('#apercu').append(v); montrerVolets(); }
    actif.volet.firstChild.focus();
  }
  function ouvrirMnemo() { const o = ongletMnemo(); o ? activer(o) : ajouterOnglet(neuf({ dossier: etat.dossier, vu: MNEMO }), true, onglets.indexOf(actif) + 1); }
  function rouvrirOnglet() { const f = fermes.pop(); if (!f) return toast('Aucun onglet à rouvrir.'); if (f[0].vu === MNEMO && ongletMnemo()) return ouvrirMnemo(); const o = neuf({ ...f[0], id: ++numero, avant: null }); if (o.vu && perdu(o.vu)) o.vu = null; ajouterOnglet(o, false, Math.min(f[1], onglets.length)); verifierOnglets(); activer(o); }
  function dupliquerOnglet(o) { if (o === actif) garderOnglet(); ajouterOnglet(neuf({ ...o, id: ++numero, choix: new Set(), volet: null, avant: null }), true, onglets.indexOf(o) + 1); }
  function viderOnglets() { $$('#apercu > .volet').forEach(v => { v._id = null; liberer(v); v.remove(); }); vu = null; fermes = []; onglets = [neuf()]; actif = onglets[0]; CHAMPS.forEach(k => { etat[k] = actif[k]; }); suite = []; avant = null; $('#q').value = ''; $('#apercu').hidden = true; }
  function menuOnglet(o, x, y) {
    menu(x, y, [['onglet', 'Nouvel onglet', nouvelOnglet], o !== ongletMnemo() && ['copier', 'Dupliquer l\'onglet', () => dupliquerOnglet(o)], fermes.length && ['restaurer', 'Rouvrir l\'onglet fermé', rouvrirOnglet], null,
      ['fermer', 'Fermer l\'onglet', () => fermerOnglet(o)], onglets.length > 1 && ['fermer', 'Fermer les autres onglets', () => { activer(o); onglets.filter(p => p !== o).forEach(fermerOnglet); }]].filter(e => e !== false && e !== 0));
  }
  // Ctrl T, Ctrl W, Ctrl Tab, Ctrl 1 à 9. Dans l'application, electron/main.js les transmet, même quand un PDF a le clavier.
  function toucheOnglet({ k, maj, repete }) {
    if ($('#app').hidden || dlg.open) return;
    if (/^[tw]$/.test(k) && repete) return;
    if (k === 't') return maj ? rouvrirOnglet() : nouvelOnglet();
    if (k === 'w') return fermerOnglet(actif);
    const n = onglets.length;
    activer(k === 'tab' ? onglets[(onglets.indexOf(actif) + (maj ? n - 1 : 1)) % n] : onglets[k === '9' ? n - 1 : k - 1]);
  }
  CF.touche = e => { const c = /^Digit([1-9])$/.exec(e.code), k = c ? c[1] : e.key.toLowerCase(); return (e.ctrlKey || e.metaKey) && !e.altKey && /^(t|w|tab|[1-9])$/.test(k) ? { k, maj: e.shiftKey, repete: e.repeat } : null; };

  /* ---------- Aperçu ---------- */
  /* Un volet par onglet : en changeant d'onglet, un PDF garde sa page et son zoom */
  let vu = null, suite = [], avant = null, point = null;
  addEventListener('pointerdown', e => { point = [e.clientX, e.clientY]; }, true);
  addEventListener('keydown', () => { point = null; }, true);
  const liberer = v => { if (v._url) URL.revokeObjectURL(v._url); v._url = null; };
  const retirer = v => { v._id = null; liberer(v); v.remove(); montrerVolets(); };
  function montrerVolets() { const l = $$('#apercu > .volet'); l.forEach(v => { v.hidden = v !== actif.volet && !v.classList.contains('sort'); }); $('#apercu').hidden = l.every(v => v.hidden); }
  // Vidéo lue sur Drive au fur et à mesure (application seulement) ; une copie hors ligne se lit directement
  CF.flux = async (x, neuf) => {
    if (!bureau || CF.MODE_DEMO || stock.lecture || x.horsligne || x.fichier || !CF.VIDEOS.includes(ext(x.nom))) return null;
    await bureau.jetonVideo(await CF.compte.jeton(neuf)); return CF.drive.adresse(x.id);
  };
  // L'accès à Drive dure une heure : on le garde à jour pendant une longue vidéo
  setInterval(() => { if (bureau && $('.volet video')) CF.compte.jeton().then(bureau.jetonVideo).catch(() => {}); }, 3e4);
  async function apercu(id, sens) {
    if (!vu) { avant = document.activeElement; suite = (etat.ordre || []).filter(i => !stock.get(i).dossier); if (!suite.includes(id)) suite = stock.recents().map(x => x.id); }
    vu = id;
    let v = actif.volet; if (!v) { v = actif.volet = document.createElement('div'); v.className = 'volet'; $('#apercu').append(v); }
    const [ox, oy] = point || [innerWidth / 2, innerHeight / 2]; v.style.setProperty('--ox', ox + 'px'); v.style.setProperty('--oy', Math.max(0, oy - 102) + 'px');
    const x = stock.get(id), i = suite.indexOf(id);
    liberer(v); v._id = id;
    const ouvrable = CF.OUVRABLES.includes(ext(x.nom)) && (bureau || CF.MODE_DEMO), charge = !CF.MODE_DEMO || x.fichier;
    v.innerHTML = `<header>${fichier(x.nom)}<div class="a-nom"><b>${esc(x.nom)}</b><small>${esc(ou(x))} · ${taille(x.taille)} · ${quand(x.date)}</small></div>
      <div class="a-act">${ouvrable ? `<button class="btn plein" data-act="logiciel">${icone('lhe', 18)}<span>${ext(x.nom) === 'lhe' ? 'Ouvrir dans LaTeX Home Edition' : 'Ouvrir'}</span></button>` : ''}
      <button class="ico" data-act="favori" aria-label="Favori" title="Favori" aria-pressed="${x.favori}">${icone('etoile')}</button><button class="ico" data-act="infos" aria-label="Informations" title="Informations">${icone('info')}</button><button class="ico" data-act="exporter" aria-label="Exporter" title="Exporter">${icone('exporter')}</button><button class="ico" data-act="fermer" aria-label="Fermer" title="Fermer (Échap)">${icone('fermer')}</button></div></header>
      <div class="a-corps${sens ? sens > 0 ? ' vers-droite' : ' vers-gauche' : ' zoom'}"><div class="squelette" role="status" aria-label="Chargement">${'<i></i>'.repeat(9)}</div></div>${i > 0 ? `<button class="ico a-prec" data-saut="${suite[i - 1]}" aria-label="Fichier précédent">${icone('gauche')}</button>` : ''}${i < suite.length - 1 ? `<button class="ico a-suiv" data-saut="${suite[i + 1]}" aria-label="Fichier suivant">${icone('chevron')}</button>` : ''}`;
    montrerVolets(); dessinerOnglets();
    v.querySelector('[data-act=fermer]').focus();
    let h;
    try { const flux = await CF.flux(x); h = await CF.corpsApercu(x, !flux && charge && CF.affichable(x) ? await stock.contenu(x) : null, u => { if (v._id === id) { liberer(v); v._url = u; } else URL.revokeObjectURL(u); }, flux); } catch (e) { h = `<p class="a-info">${esc(CF.compte.traduire(e).message)}</p>`; }
    if (v._id !== id) return;
    v.querySelector('.a-corps').innerHTML = h; CF.suivreVideo(v.querySelector('.a-corps'), x, x.horsligne || x.fichier ? null : () => CF.flux(x, true));
  }
  function fermerApercu() { const v = actif.volet; vu = null; actif.volet = null; v._id = null; v.classList.add('sort'); setTimeout(() => retirer(v), 170); dessinerOnglets(); if (avant && avant.isConnected) avant.focus(); }
  $('#apercu').addEventListener('click', e => {
    const s = e.target.closest('[data-saut]'), a = e.target.closest('[data-act]');
    if (s) return apercu(s.dataset.saut, s.classList.contains('a-suiv') ? 1 : -1);
    if (!a) { if (e.target.classList.contains('a-corps')) fermerApercu(); return; }
    if (a.dataset.act === 'fermer') return fermerApercu();
    if (a.dataset.act === 'logiciel') return dansLogiciel(vu);
    agir(a.dataset.act, [vu]);
    if (a.dataset.act === 'favori') a.setAttribute('aria-pressed', stock.get(vu).favori);
  });

  /* ---------- Actions ---------- */
  async function agir(act, ids) {
    const l = ids.map(stock.get), x = l[0];
    if (stock.lecture && !/^(aucun|ouvrir|onglet|exporter|drive|infos)$/.test(act)) return toast('Hors connexion : tu peux seulement consulter tes fichiers.');
    if (act === 'aucun') return choisir([]);
    if (act === 'vider') { ids = stock.corbeille().map(y => y.id); act = 'effacer'; }
    if (act === 'ouvrir') return ouvrir(ids[0]);
    if (act === 'onglet') return ouvrirOnglets(ids, true);
    if (act === 'favori') { const v = !l.every(y => y.favori); stock.favori(ids, v); rendre(); return toast(v ? 'Ajouté aux favoris' : 'Retiré des favoris'); }
    if (act === 'horsligne') {
      const v = !l.every(y => y.horsligne);
      if (v) toast('Copie sur cet appareil…');
      try { const n = await stock.garderHorsLigne(ids, v); rendre(); toast(!n ? 'Ce dossier est vide.' : v ? pl(n, 'fichier disponible', 'fichiers disponibles') + ' hors ligne' : 'Retiré du mode hors ligne'); } catch (e) { rendre(); toast(CF.compte.traduire(e).message); }
      return;
    }
    if (act === 'exporter') return exporter(l);
    if (act === 'copie') return copier(ids, x.parent);
    if (act === 'copier' || act === 'couper') { presse = { ids, coupe: act === 'couper' }; return toast(`${pl(ids.length, 'élément')} ${act === 'couper' ? 'à déplacer' : ids.length > 1 ? 'copiés' : 'copié'} : ouvre un dossier, puis Ctrl + V`); }
    if (act === 'drive') { const u = CF.drive.lien(x.id, x.dossier); if (CF.MODE_DEMO) return toast('En mode démo, rien n\'est sur Google Drive.'); return bureau ? bureau.ouvrirDrive(u) : void open(u, '_blank', 'noopener'); }
    if (act === 'partager') return partager(x);
    if (act === 'versions') return versions(x);
    if (act === 'infos') return infos(x);
    if (act === 'personnaliser') { const v = await apparence(x); if (v) { stock.personnaliser(x.id, v); rendre(); } return; }
    if (act === 'jeter') { stock.jeter(ids); etat.choix.clear(); if (etat.vue === 'dossier' && ids.some(i => stock.estDans(etat.dossier, i))) aller(x.parent); else rendre(); return toast(ids.length > 1 ? `${ids.length} éléments mis à la corbeille` : `« ${x.nom} » mis à la corbeille`, () => { stock.restaurer(ids); rendre(); }); }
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
    const origine = ids.map(id => [id, stock.get(id).parent, stock.get(id).ordre]), faits = stock.deplacer(ids, vers);
    etat.choix.clear(); rendre();
    if (!faits.length) return toast('Déjà à cet endroit.');
    toast(`${pl(faits.length, 'élément déplacé', 'éléments déplacés')} vers « ${vers === 'racine' ? 'Mes fichiers' : stock.get(vers).nom} »`, () => { origine.filter(o => faits.includes(o[0])).forEach(([id, p, o]) => { stock.deplacer([id], p); stock.fixer([[id, o]]); }); rendre(); });
  }
  /* Copier, couper, coller */
  let presse = null;
  async function copier(ids, vers) {
    const poids = i => { const y = stock.get(i); return y.dossier ? stock.enfants(i).reduce((s, z) => s + poids(z.id), 0) : y.taille; };
    if (!await tient(ids.reduce((s, i) => s + poids(i), 0), 'Cette copie')) return;
    try { const n = await stock.copier(ids, vers); rendre(); choisir(n.filter(i => etat.ordre.includes(i)), n[0]); toast(ids.length > 1 ? `${ids.length} copies créées` : 'Copie créée', () => { stock.jeter(n); rendre(); }); } catch (e) { toast(CF.compte.traduire(e).message); }
  }
  function coller() {
    if (!presse || etat.q || etat.vue !== 'dossier') return;
    if (stock.lecture) return toast('Hors connexion : tu peux seulement consulter tes fichiers.');
    const ids = presse.ids.filter(i => stock.get(i) && !stock.chemin(i).some(y => y.corbeille)), coupe = presse.coupe;
    if (!ids.length) { presse = null; return toast('Ces éléments n\'existent plus.'); }
    if (coupe) { presse = null; return deplacer(ids, etat.dossier); }
    return copier(ids, etat.dossier);
  }
  function ecrirePresse(t) { const z = document.createElement('textarea'); z.value = t; (dlg.open ? dlg : document.body).append(z); z.select(); const ok = document.execCommand('copy'); z.remove(); return ok; }

  /* Partage par lien, informations, anciennes versions */
  async function partager(x) {
    if (CF.MODE_DEMO) return toast('En mode démo, le partage n\'est pas disponible.');
    const quoi = x.dossier ? 'ce dossier et tout son contenu' : 'ce fichier', u = CF.drive.lien(x.id, x.dossier);
    try {
      if (!x.partage) {
        if (!await dialogue({ titre: `Partager « ${x.nom} » ?`, texte: `Toute personne qui a le lien pourra voir et télécharger ${quoi}, sans se connecter. Tu peux arrêter le partage à tout moment.`, ok: 'Créer le lien' })) return;
        await stock.partager(x.id, true); rendre();
      }
      const v = await dialogue({ titre: 'Partagé par lien', texte: `Toute personne qui a ce lien peut voir ${quoi}.`, html: `<input class="lien-p" readonly value="${esc(u)}" aria-label="Lien"><button type="button" class="lien">Arrêter le partage</button>`, ok: 'Copier le lien', brut: true, apres() { dlg.querySelector('button.lien').onclick = () => dlg.close('stop'); } });
      if (v === 'ok') toast(ecrirePresse(u) ? 'Lien copié' : 'Copie impossible : sélectionne le lien à la main.');
      if (v === 'stop') { await stock.partager(x.id, false); rendre(); toast('Le lien ne fonctionne plus'); }
    } catch (e) { toast(CF.compte.traduire(e).message); }
  }
  async function infos(x) {
    const poids = i => { const y = stock.get(i); return y.dossier ? stock.enfants(i).reduce((s, z) => s + poids(z.id), 0) : y.taille; };
    const l = [['Type', x.dossier ? 'Dossier' : type(x.nom)[0] === '···' ? 'Fichier' : 'Fichier ' + (ext(x.nom) || '').toUpperCase()], ['Emplacement', ou(x)], ['Taille', taille(poids(x.id))], x.dossier && ['Contenu', pl(stock.compte(x.id), 'fichier')], x.ajoute && ['Ajouté', quand(x.ajoute)], ['Modifié', quand(x.date)], ['Partage', x.partage ? 'Par lien' : 'Privé'], ['Hors ligne', x.horsligne ? 'Oui' : 'Non']].filter(Boolean);
    const v = await dialogue({ titre: x.nom, ok: 'Enregistrer', html: `<dl class="infos">${l.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><label class="note-l" for="dlg-note">Note</label><textarea id="dlg-note" maxlength="2000" rows="3" placeholder="À revoir avant le DS…">${esc(x.note || '')}</textarea>`, valeur: () => ({ note: $('#dlg-note').value.trim() }) });
    if (v && v.note !== (x.note || '')) { if (stock.lecture) return toast('Hors connexion : la note n\'a pas été enregistrée.'); stock.noter(x.id, v.note); toast('Note enregistrée'); }
  }
  async function versions(x) {
    if (CF.MODE_DEMO) return toast('En mode démo, il n\'y a pas d\'anciennes versions.');
    let l; toast('Recherche des versions…');
    try { l = (await stock.versions(x.id)).reverse(); } catch (e) { return toast(CF.compte.traduire(e).message); }
    $('#toast').hidden = true;
    let choix = null;
    const v = await dialogue({ titre: `Versions de « ${x.nom} »`, texte: l.length > 1 ? 'Google Drive garde les anciennes versions environ 30 jours.' : 'Il n\'y a qu\'une seule version de ce fichier.', brut: true, seul: true, ok: 'Fermer',
      html: `<div class="versions">${l.map((r, i) => `<div><span><b>${i ? quand(Date.parse(r.modifiedTime)) : 'Version actuelle'}</b><small>${i ? '' : quand(Date.parse(r.modifiedTime)) + ' · '}${taille(Number(r.size) || 0)}</small></span><button type="button" class="ico" data-v="${i}" data-fait="exporter" title="Exporter" aria-label="Exporter cette version">${icone('exporter', 18)}</button>${i ? `<button type="button" class="btn" data-v="${i}" data-fait="remettre">Remettre</button>` : ''}</div>`).join('')}</div>`,
      apres() { dlg.querySelector('.versions').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { choix = [b.dataset.fait, l[b.dataset.v]]; dlg.close('choix'); } }; } });
    if (v !== 'choix') return;
    try {
      const [fait, r] = choix; toast('Téléchargement de la version…'); const b = await stock.contenuVersion(x.id, r.id);
      if (fait === 'exporter') return exporter([Object.assign({}, x, { fichier: b })]);
      if (!await tient(Math.max(0, b.size - x.taille), 'Cette version')) return;
      await stock.nouvelleVersion(x.id, b); rendre(); toast('Ancienne version remise en place. La plus récente reste dans la liste des versions.');
    } catch (e) { toast(CF.compte.traduire(e).message); }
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
  const envois = CF.file($('#transferts'), () => {
    // Import annulé : le dossier affiché a pu partir à la corbeille
    const x = etat.vue === 'dossier' && !etat.q && stock.chemin(etat.dossier).find(y => y.corbeille);
    if (x) aller(x.parent); else rendre();
  });
  const ici = () => etat.vue === 'dossier' && !etat.q ? etat.dossier : 'racine';
  async function importer(liste, dossiers = [], p = ici()) {
    if (!liste.length && !dossiers.length) return;
    if (stock.lecture) return toast('Hors connexion : l\'import reprendra avec internet.');
    await stock.actualiser(3e4);
    // Tout ou rien : un dossier n'est jamais importé à moitié. Les imports en cours comptent.
    const poids = liste.reduce((s, x) => s + x.f.size, 0);
    if (!await tient(poids, 'Cet import')) return;
    try { await envois.importer(liste, dossiers, p); } catch (er) { toast(CF.compte.traduire(er).message); }
  }
  // Reste-t-il assez de place ? Sinon, on explique et rien n'est ajouté.
  async function tient(poids, quoi) {
    const e = stock.espace(), reste = Math.max(0, e.total - e.utilise - envois.poids());
    if (poids <= reste && reste) return true;
    await dialogue({ titre: 'Espace insuffisant', ok: 'Compris', seul: true, texte: `${quoi} pèse ${taille(poids)} et il reste ${taille(reste)} sur les ${taille(e.total)} de CPGefiles. Rien n'a été ajouté. ${e.corbeille ? 'Vide la corbeille pour libérer ' + taille(e.corbeille) + '.' : 'Supprime des fichiers, puis vide la corbeille.'}` });
    return false;
  }
  const deChoix = l => [...l].map(f => ({ f, chemin: (f.webkitRelativePath || '').split('/').slice(0, -1) }));
  ['#choix-fichiers', '#choix-dossier'].forEach(s => $(s).addEventListener('change', e => { importer(deChoix(e.target.files)); e.target.value = ''; }));

  /* ---------- Glisser-déposer ---------- */
  let glisse = null, prof = 0; const depot = CF.depot($('#depot'));
  const cible = e => {
    const c = e.target.closest('[data-id],[data-aller],.onglet');
    // Élément venu d'un autre onglet : tout le dossier affiché l'accueille
    if (!c) return glisse && e.target.closest('#contenu') && !vu && etat.vue === 'dossier' && !etat.q && glisse.every(id => stock.get(id).parent !== etat.dossier) ? { c: $('#principal'), id: etat.dossier } : null;
    const o = c.classList.contains('onglet') && parId(Number(c.dataset.onglet)), s = o === actif ? { ...etat, vu } : o; if (o && (s.vu || s.q || s.vue !== 'dossier')) return null;
    const id = o ? s.dossier : c.dataset.id || c.dataset.aller; return id === 'racine' || (stock.get(id) || {}).dossier ? { c, id } : null;
  };
  // Rester sur un onglet en glissant l'affiche
  let attenteO = null, surO = null;
  const survolOnglet = n => { if (n === surO) return; clearTimeout(attenteO); surO = n; if (n && !dlg.open) attenteO = setTimeout(() => activer(parId(Number(n.dataset.onglet))), 600); };
  const finGlisse = () => { glisse = null; survolOnglet(null); nettoyer(); $$('.part').forEach(y => y.classList.remove('part')); };
  const nettoyer = () => { $$('.survol').forEach(x => x.classList.remove('survol')); $('#place').hidden = true; };
  // Ranger à la main : lâcher entre deux éléments. Le milieu d'un dossier sert à y entrer, ses bords à se placer à côté.
  const enLigne = el => el.classList.contains('ligne');
  function place(e) {
    if (etat.q || etat.vue !== 'dossier' || triVu() !== 'perso' || !e.target.closest('#contenu') || e.target.closest('.carte-r')) return null;
    const x = e.clientX, y = e.clientY, accueil = etat.dossier === 'racine';
    let el = null, r, d = 24;
    // Le plus proche, pour que l'espace entre deux éléments compte aussi
    $$('#contenu .el').forEach(c => { const q = c.getBoundingClientRect(), v = Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom)); if (v < d) { d = v; el = c; r = q; } });
    if (!el || glisse.includes(el.dataset.id)) return null;
    const n = stock.get(el.dataset.id); if (accueil && glisse.some(id => !!stock.get(id).dossier !== !!n.dossier)) return null;   // l'accueil sépare dossiers et fichiers
    const f = enLigne(el) ? (y - r.top) / r.height : (x - r.left) / r.width;
    if (n.dossier && f > .25 && f < .75) return null;
    const apres = f >= .5, l = etat.ordre.filter(id => !glisse.includes(id)), i = l.indexOf(n.id) + apres, t = etat.ordre.indexOf(glisse[0]);
    const fixe = l.slice(0, i).concat(etat.ordre.filter(id => glisse.includes(id)), l.slice(i)).every((id, k) => id === etat.ordre[k]);
    return t < 0 ? null : { el, r, id: n.id, apres, fixe };
  }
  function montrer({ el, r, apres, fixe }) {
    const b = $('#place'), h = enLigne(el), e = h ? 0 : parseFloat(getComputedStyle(el.parentNode).columnGap) / 2 || 8, v = h ? (apres ? r.bottom : r.top) : (apres ? r.right + e : r.left - e);
    if (fixe) return;   // déjà à cet endroit
    b.className = h ? 'h' : 'v'; b.style.cssText = h ? `left:${r.left}px;top:${v - 2}px;width:${r.width}px` : `left:${v - 2}px;top:${r.top}px;height:${r.height}px`; b.hidden = false;
  }
  function placer(ids, voisin, apres) {
    const bouges = etat.ordre.filter(id => ids.includes(id)), l = etat.ordre.filter(id => !bouges.includes(id)); l.splice(l.indexOf(voisin) + apres, 0, ...bouges);
    if (l.every((id, i) => id === etat.ordre[i])) return;
    const anciens = stock.placer(l, bouges); etat.choix.clear(); glisser(rendre); toast('Ordre enregistré', () => { stock.fixer(anciens); glisser(rendre); });
  }
  // Chaque élément rejoint sa nouvelle place en glissant
  function glisser(f) {
    const ou = () => new Map($$('#contenu .el').map(c => [c.dataset.id, c])), avant = new Map([...ou()].map(([id, c]) => [id, c.getBoundingClientRect()])); f();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ou().forEach((c, id) => { const a = avant.get(id), b = c.getBoundingClientRect(); if (a && (a.left !== b.left || a.top !== b.top)) c.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' }); });
  }
  // Même chose sans la souris : un cran avant ou après
  function decaler(id, d) {
    const voisin = etat.ordre[etat.ordre.indexOf(id) + d];
    if (stock.lecture) return agir('ranger', [id]);
    placer([id], voisin, d > 0);
  }
  const voisinDe = (id, d) => { if (etat.q || etat.vue !== 'dossier' || triVu() !== 'perso') return false; const v = stock.get(etat.ordre[etat.ordre.indexOf(id) + d]); return !!v && (etat.dossier !== 'racine' || !!v.dossier === !!stock.get(id).dossier); };
  document.addEventListener('dragstart', e => {
    const el = e.target.closest && e.target.closest('.el'); if (!el) return;
    const id = el.dataset.id; if (!etat.choix.has(id)) choisir([id], id);
    if (stock.lecture || etat.vue === 'corbeille') return e.preventDefault();
    glisse = [...etat.choix]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', glisse.map(i => stock.get(i).nom).join('\n'));
    const f = document.createElement('div'); f.className = 'fantome'; const x = stock.get(id), n = glisse.length;
    f.innerHTML = `${x.dossier ? dossier(x.couleur, x.signe) : fichier(x.nom)}<b>${esc(x.nom)}</b>${n > 1 ? `<i>${n}</i>` : ''}`; if (n > 1) f.classList.add('pile');
    document.body.append(f); e.dataTransfer.setDragImage(f, 20, 20);
    setTimeout(() => { f.remove(); if (glisse) $$('.el').forEach(y => y.classList.toggle('part', glisse.includes(y.dataset.id))); });
  });
  document.addEventListener('dragend', finGlisse);
  // Si l'onglet a changé en route, l'élément de départ n'existe plus et « dragend » ne vient pas
  document.addEventListener('pointermove', () => { if (glisse) finGlisse(); });
  const externe = e => !glisse && e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragenter', e => { if (externe(e) && !$('#app').hidden && !vu && !$('#dlg').open) { prof++; const c = etat.vue === 'dossier' && etat.dossier !== 'racine' ? stock.get(etat.dossier).nom : 'Mes fichiers'; depot.ouvrir(c, e.dataTransfer.items.length); } });
  document.addEventListener('dragleave', e => { if (externe(e) && --prof <= 0) { prof = 0; depot.fermer(); } });
  document.addEventListener('dragover', e => { e.preventDefault(); depot.bouger(e); nettoyer(); survolOnglet(glisse || externe(e) ? e.target.closest('.onglet') : null); if (!glisse) return; const p = place(e); if (p) { e.dataTransfer.dropEffect = 'move'; return montrer(p); } const t = cible(e); const ok = t && !glisse.some(id => stock.estDans(t.id, id)); e.dataTransfer.dropEffect = ok ? 'move' : 'none'; if (ok) t.c.classList.add('survol'); });
  document.addEventListener('drop', async e => {
    e.preventDefault(); prof = 0; depot.lacher(); nettoyer(); survolOnglet(null);
    if (glisse) { const p = place(e), t = !p && cible(e), g = glisse; glisse = null; if (p) return placer(g, p.id, p.apres); if (t && !g.some(id => stock.estDans(t.id, id))) deplacer(g, t.id); return; }
    if (externe(e) && !$('#app').hidden && !vu && !$('#dlg').open) {
      const p = ici();
      try { const d = await CF.deposes(e.dataTransfer); await importer(d.liste, d.dossiers, p); } catch (er) { toast(CF.compte.traduire(er).message); }
    }
  });

  // Cadre de sélection. Dans la liste, il part aussi du vide d'une ligne : le nom et l'icône servent à déplacer.
  CF.cadre({ zone: $('#contenu'), base: () => etat.choix,
    permis: e => !vu && !dlg.open && !e.target.closest('button, a, input, select, .tete, .coche') && (e.target.closest('.ligne.el:not(.choisi)') ? !e.target.closest('.nom > b, .nom > svg, .nom > .dos, .nom > .fic') : !e.target.closest('.el, .carte-r')),
    change: ids => choisir(ids, [...ids].pop()) });

  /* ---------- Menus ---------- */
  function menu(x, y, items) {
    const m = $('#menu-contexte');
    m.innerHTML = items.map((i, k) => i ? `<button role="menuitem" data-k="${k}" class="${i[3] ? 'danger' : ''}">${icone(i[0], 18)}<span>${i[1]}</span></button>` : '<hr>').join('');
    m.hidden = false; m._i = items;
    // offsetWidth : la vraie taille, même pendant l'animation d'ouverture
    m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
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
      un && ['oeil', 'Ouvrir', a('ouvrir')], l.length < 13 && ['onglet', un ? 'Ouvrir dans un nouvel onglet' : `Ouvrir dans ${l.length} onglets`, a('onglet')], un && (bureau || CF.MODE_DEMO) && CF.OUVRABLES.includes(ext(un.nom)) && ['lhe', ext(un.nom) === 'lhe' ? 'Ouvrir dans LaTeX Home Edition' : 'Ouvrir dans son logiciel', () => dansLogiciel(un.id)],
      ['exporter', 'Exporter', a('exporter')], un && ['lien', un.partage ? 'Lien de partage…' : 'Partager par lien…', a('partager')], un && ['drive', 'Voir sur Google Drive', a('drive')], null,
      ['etoile', l.every(y => y.favori) ? 'Retirer des favoris' : 'Ajouter aux favoris', a('favori')], ['horsligne', l.every(y => y.horsligne) ? 'Ne plus garder hors ligne' : 'Garder hors ligne', a('horsligne')], null,
      un && un.dossier && ['palette', 'Personnaliser…', a('personnaliser')], un && ['crayon', 'Renommer', a('renommer')], ['deplacer', 'Déplacer…', a('deplacer')], ['copier', 'Créer une copie', a('copie')], un && voisinDe(un.id, -1) && ['haut', 'Placer avant', () => decaler(un.id, -1)], un && voisinDe(un.id, 1) && ['bas', 'Placer après', () => decaler(un.id, 1)], null,
      un && !un.dossier && ['recent', 'Anciennes versions…', a('versions')], un && ['info', 'Informations', a('infos')], ['corbeille', 'Supprimer', a('jeter'), 1],
    ].filter(i => i !== false));
  }
  // Clic droit sur une matière, dans la colonne de gauche
  function menuMatiere(id, x, y) {
    const l = matieres().map(m => m.id), i = l.indexOf(id), a = k => () => agir(k, [id]);
    const bouger = d => () => { if (stock.lecture) return agir('ranger', [id]); l.splice(i, 1); l.splice(i + d, 0, id); stock.ranger(l); rendre(); };
    menu(x, y, [['oeil', 'Ouvrir', a('ouvrir')], ['onglet', 'Ouvrir dans un nouvel onglet', a('onglet')], ['palette', 'Personnaliser…', a('personnaliser')], ['crayon', 'Renommer', a('renommer')], null,
      i > 0 && ['haut', 'Monter', bouger(-1)], i < l.length - 1 && ['bas', 'Descendre', bouger(1)], ['dossierPlus', 'Nouvelle matière', nouvelleMatiere], null,
      ['exporter', 'Exporter', a('exporter')], ['corbeille', 'Supprimer', a('jeter'), 1]].filter(e => e !== false));
  }
  async function nouvelleMatiere() {
    if (stock.lecture) return toast('Hors connexion : tu peux seulement consulter tes fichiers.');
    const v = await apparence(null); if (!v || !v.nom) return;
    try { await stock.preparer(1); } catch (e) { return toast(CF.compte.traduire(e).message); }
    stock.creerDossier(v.nom, 'racine', Object.assign(v, { ordre: Math.max(-1, ...matieres().map(m => m.ordre ?? -1)) + 1 })); rendre();
  }
  const menuNouveau = (x, y) => menu(x, y, [['importer', 'Importer des fichiers', () => $('#choix-fichiers').click()], ['dossier', 'Importer un dossier', () => $('#choix-dossier').click()], null, ['dossierPlus', 'Nouveau dossier', nouveauDossier], ['palette', 'Nouvelle matière', nouvelleMatiere], ...(presse && etat.vue === 'dossier' ? [null, ['coller', 'Coller ici', coller]] : [])]);

  /* ---------- Dialogues ---------- */
  const dlg = $('#dlg');
  function dialogue(o) {
    return new Promise(fin => {
      dlg.className = '';
      dlg.innerHTML = `<form method="dialog"><h2>${esc(o.titre)}</h2>${o.texte ? `<p>${esc(o.texte)}</p>` : ''}${o.champ !== undefined ? `<input id="dlg-champ" aria-label="${esc(o.indice || o.titre)}" maxlength="200" value="${esc(o.champ)}" placeholder="${esc(o.indice || '')}" autocomplete="off">` : ''}${o.html || ''}<div class="d-act">${o.seul ? '' : '<button class="btn" type="button" data-non>Annuler</button>'}<button class="btn plein${o.danger ? ' rouge' : ''}" value="ok">${esc(o.ok)}</button></div></form>`;
      const c = $('#dlg-champ');
      dlg.returnValue = '';
      if (!o.seul) dlg.querySelector('[data-non]').onclick = () => dlg.close('');
      dlg.onclose = () => fin(o.brut ? dlg.returnValue : dlg.returnValue !== 'ok' ? null : o.valeur ? o.valeur(c && c.value.trim()) : c ? c.value.trim() : true);
      dlg.showModal();
      if (c) { c.focus(); c.setSelectionRange(0, o.sel === undefined ? c.value.length : o.sel); }
      if (o.apres) o.apres();
    });
  }
  // Nom, couleur et icône d'un dossier (x vide : nouvelle matière)
  function apparence(x) {
    let couleur = (x && x.couleur) || (x ? 'gris' : 'violet'), signe = (x && x.signe) || (x ? '' : 'livre');
    const grille = () => {
      dlg.querySelector('.p-vue').innerHTML = dossier(couleur, signe);
      dlg.querySelector('.p-couleurs').innerHTML = CF.COULEURS.map(([k, n]) => `<button type="button" class="c-${k}" data-couleur="${k}" title="${n}" aria-label="${n}" aria-pressed="${k === couleur}"></button>`).join('');
      dlg.querySelector('.p-signes').innerHTML = CF.SIGNES.map(([k, n]) => `<button type="button" data-signe="${k}" title="${n}" aria-label="${n}" aria-pressed="${k === signe}">${dossier(couleur, k)}</button>`).join('');
    };
    return dialogue({
      titre: x ? 'Personnaliser' : 'Nouvelle matière', champ: x ? x.nom : '', indice: 'Nom', ok: x ? 'Enregistrer' : 'Créer', valeur: nom => ({ nom, couleur, signe }),
      html: '<div class="p-vue"></div><h3>Couleur</h3><div class="p-couleurs"></div><h3>Icône</h3><div class="p-signes"></div>',
      apres() {
        dlg.className = 'perso'; grille();
        dlg.querySelector('form').addEventListener('click', e => {
          const b = e.target.closest('[data-couleur],[data-signe]'); if (!b) return;
          const s = b.dataset.couleur ? `[data-couleur="${couleur = b.dataset.couleur}"]` : `[data-signe="${signe = b.dataset.signe}"]`;
          grille(); dlg.querySelector(s).focus();
        });
      },
    });
  }
  function choisirDossier(ids) {
    let v = null;
    const br = (p, n) => stock.enfants(p).filter(x => x.dossier && !ids.includes(x.id)).sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, 'fr')).map(x => `<button type="button" data-d="${x.id}" style="padding-left:${12 + n * 22}px">${dossier(x.couleur, x.signe)}<span>${esc(x.nom)}</span></button>${br(x.id, n + 1)}`).join('');
    return dialogue({
      titre: ids.length > 1 ? `Déplacer ${ids.length} éléments` : `Déplacer « ${stock.get(ids[0]).nom} »`, ok: 'Déplacer ici', valeur: () => v,
      html: `<div class="arbre"><button type="button" data-d="racine">${dossier('violet')}<span>Mes fichiers</span></button>${br('racine', 1)}</div>`,
      apres() { const ok = dlg.querySelector('[value=ok]'); ok.disabled = true; dlg.querySelector('.arbre').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; v = b.dataset.d; ok.disabled = false; dlg.querySelectorAll('[data-d]').forEach(y => y.setAttribute('aria-pressed', y === b)); }; },
    });
  }
  let tt, defaire = null;
  function toast(t, annuler) {
    const z = $('#toast'); z.innerHTML = `<span>${esc(t)}</span>${annuler ? '<button>Annuler</button>' : ''}`; z.hidden = false;
    defaire = annuler ? () => { z.hidden = true; defaire = null; annuler(); } : null;
    if (annuler) z.querySelector('button').onclick = defaire;
    clearTimeout(tt); tt = setTimeout(() => { z.hidden = true; defaire = null; }, annuler ? 7000 : 3500);
  }

  /* ---------- Souris et clavier ---------- */
  // Molette, ou Ctrl + clic dans la colonne : ouvrir dans un nouvel onglet, sans quitter celui-ci
  function versOnglet(e, s) {
    const b = e.target.closest(s); if (!b || e.target.closest('.onglet')) return false;
    if (b.dataset.vue || b.dataset.aller === 'racine') ajouterOnglet(neuf({ vue: b.dataset.vue || 'dossier' })); else ouvrirOnglets([b.dataset.id || b.dataset.aller || b.dataset.voir]);
    return true;
  }
  document.addEventListener('mousedown', e => { if (e.button === 1 && e.target.closest('#app')) e.preventDefault(); });
  document.addEventListener('auxclick', e => { if (e.button === 1) versOnglet(e, '.el,[data-voir],[data-aller],[data-vue]'); });
  $('#o-plus').onclick = nouvelOnglet;
  document.addEventListener('click', e => {
    const d = s => e.target.closest(s); let b;
    if ((e.ctrlKey || e.metaKey) && versOnglet(e, '[data-voir],[data-aller],[data-vue]')) return;
    if ((b = d('[data-vue]'))) return vue(b.dataset.vue);
    if ((b = d('[data-aller]'))) return aller(b.dataset.aller);
    if (d('#stockage')) return vue('lourds');
    if ((b = d('#trier'))) { const r = b.getBoundingClientRect(), t = (k, n) => [triVu() === k ? 'check' : 'rien', n, () => { etat.tri = k; etat.sens = /nom|perso/.test(k) ? 1 : -1; rendre(); }], perso = triVu() === 'perso', places = perso && stock.enfants(etat.dossier).filter(x => x.ordre !== undefined), o = (v, n) => [etat.sens === v ? 'check' : 'rien', n, () => { etat.sens = v; rendre(); }]; return menu(r.right - 270, r.bottom + 4, [...(etat.q || etat.vue !== 'dossier' ? [] : [t('perso', 'Mon ordre')]), t('nom', 'Nom'), t('date', 'Date de modification'), t('taille', 'Taille'),
      ...(!perso ? [null, o(1, 'Croissant'), o(-1, 'Décroissant')] : places.length && !stock.lecture ? [null, ['restaurer', 'Remettre par nom', () => { const l = places.map(x => [x.id, x.ordre]); stock.fixer(l.map(x => [x[0], undefined])); glisser(rendre); toast('Rangé par nom', () => { stock.fixer(l); glisser(rendre); }); }]] : [])]); }
    if (d('[data-importer]')) return $('#choix-fichiers').click();
    if ((b = d('[data-voir]'))) return apercu(b.dataset.voir);
    if ((b = d('[data-plus]'))) { const r = b.getBoundingClientRect(); return menuElement(b.dataset.plus, r.right - 230, r.bottom + 4); }
    if ((b = d('[data-tri]'))) { if (triVu() === b.dataset.tri) { etat.tri = b.dataset.tri; etat.sens *= -1; } else { etat.tri = b.dataset.tri; etat.sens = b.dataset.tri === 'nom' ? 1 : -1; } return rendre(); }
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
    const ong = e.target.closest('.onglet'); if (ong) { e.preventDefault(); const r = ong.getBoundingClientRect(); return menuOnglet(parId(Number(ong.dataset.onglet)), e.clientX || r.left, e.clientY || r.bottom); }
    if ($('#app').hidden || vu || e.target.closest('input')) return;
    const m = e.target.closest('#nav [data-aller]');
    if (m || e.target.closest('#nav h3')) {
      e.preventDefault(); const r = e.target.getBoundingClientRect(), x = e.clientX || r.left + 30, y = e.clientY || r.bottom;
      return m ? menuMatiere(m.dataset.aller, x, y) : menu(x, y, [['dossierPlus', 'Nouvelle matière', nouvelleMatiere]]);
    }
    const b = e.target.closest('.el'); if (!b && !e.target.closest('#contenu')) return;
    e.preventDefault();
    if (b) menuElement(b.dataset.id, e.clientX, e.clientY); else if (etat.vue === 'dossier') menuNouveau(e.clientX, e.clientY);
  });
  document.addEventListener('keydown', e => {
    if ($('#app').hidden || dlg.open) return;
    const to = CF.touche(e); if (to) { e.preventDefault(); return toucheOnglet(to); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (vu === MNEMO) nouvelOnglet(); else if (vu) fermerApercu(); return $('#q').select(); }
    if (vu === MNEMO) { if (e.key === 'Escape') fermerMenu(); return; }
    if (vu && document.fullscreenElement) return;   // Échap ne fait que quitter le plein écran
    if (vu) { const s = { ArrowLeft: '.a-prec', ArrowRight: '.a-suiv' }[e.key], b = s && actif.volet.querySelector(s); if (b) b.click(); if (e.key === 'Escape') { if (!$('#menu-contexte').hidden) return fermerMenu(); fermerApercu(); } return; }
    if (e.key === 'Escape') { if (!$('#menu-contexte').hidden) return fermerMenu(); if (document.activeElement === $('#q') && etat.q) { $('#q').value = ''; etat.q = ''; return rendre(); } if (etat.choix.size) return choisir([]); return; }
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !$('#menu-contexte').hidden) return;
    const el = e.target.closest('.el'), ids = etat.choix.size ? [...etat.choix] : el ? [el.dataset.id] : [];
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); return choisir(etat.ordre); }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !String(getSelection())) {
      const k = e.key.toLowerCase(), bon = etat.vue !== 'corbeille' || etat.q;
      if (k === 'c' && ids.length && bon) { e.preventDefault(); return agir('copier', ids); }
      if (k === 'x' && ids.length && bon) { e.preventDefault(); return agir('couper', ids); }
      if (k === 'v' && presse) { e.preventDefault(); return coller(); }
      if (k === 'z' && defaire) { e.preventDefault(); return defaire(); }
    }
    if (e.key === 'Enter' && el) { e.preventDefault(); return e.ctrlKey || e.metaKey ? ouvrirOnglets([el.dataset.id]) : ouvrir(el.dataset.id); }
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
  $('#q').addEventListener('input', e => { etat.q = e.target.value.trim(); if (!etat.q) Object.assign(etat, { filtre: '', ou: '', age: 0 }); etat.choix.clear(); rendre(); });
  $('#barre').addEventListener('change', e => { if (e.target.id === 'f-ou') etat.ou = e.target.value; else if (e.target.id === 'f-age') etat.age = Number(e.target.value) || 0; else return; rendre(); });
  $('#nouveau').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menuNouveau(r.left, r.bottom + 6); };
  $('#menu').onclick = () => { document.body.classList.add('cote-ouvert'); $('#voile').hidden = false; };
  $('#voile').onclick = fermerCote;

  /* ---------- Thème, connexion ---------- */
  const sombre = () => document.documentElement.dataset.theme === 'dark';
  function theme(t) { document.documentElement.dataset.theme = t; $('#theme').innerHTML = icone(t === 'dark' ? 'soleil' : 'lune'); if (bureau) bureau.theme(t); }
  $('#theme').onclick = () => { const t = sombre() ? 'light' : 'dark'; memo('theme', t); theme(t); };
  $('#compte').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.right - 230, r.bottom + 6, [!CF.MODE_DEMO && !stock.lecture && ['restaurer', 'Actualiser', async () => { await stock.actualiser(0); toast('À jour avec Google Drive'); }], ['reglages', 'Paramètres', reglages], ['clavier', 'Raccourcis clavier', raccourcis], maj && ['importer', 'Redémarrer pour mettre à jour', installerMaj], ['sortir', 'Se déconnecter', sortir], version && ['oeil', 'Version ' + version, () => toast(maj ? `La version ${maj} s'installera à la fermeture.` : 'Les mises à jour s\'installent toutes seules.')]].filter(Boolean)); };
  let version = '', maj = null;
  /* ---------- Paramètres ---------- */
  function appliquer() { document.body.classList.toggle('compact', memo('densite') === 'compact'); theme(['light', 'dark'].includes(memo('theme')) ? memo('theme') : auto.matches ? 'dark' : 'light'); }
  function reglages() {
    const choix = (nom, titre, texte, options, actuel) => `<fieldset><legend>${titre}</legend>${texte ? `<small>${texte}</small>` : ''}<div class="seg">${options.map(([v, t]) => `<button type="button" data-r="${nom}" data-v="${v}" aria-pressed="${v === actuel}">${t}</button>`).join('')}</div></fieldset>`;
    return dialogue({ titre: 'Paramètres', ok: 'Fermer', seul: true,
      html: `<div class="reglages">${choix('vignettes', 'Aperçu des fichiers', 'La vraie première page des PDF, les images, une image des vidéos et le début des textes. Chaque fichier est téléchargé une fois (40 Mo au plus) ; une vidéo, seulement en partie.', [['oui', 'Vraie image'], ['non', 'Illustration']], vraies() ? 'oui' : 'non')}${choix('theme', 'Thème', '', [['light', 'Clair'], ['dark', 'Sombre'], ['auto', 'Automatique']], memo('theme') || 'auto')}${choix('densite', 'Listes', '', [['', 'Confortables'], ['compact', 'Compactes']], memo('densite') || '')}${choix('affichage', 'Affichage', '', [['liste', 'Liste'], ['grille', 'Grande icône']], etat.affichage)}</div>`,
      apres() {
        dlg.querySelector('.reglages').onclick = e => {
          const b = e.target.closest('[data-r]'); if (!b) return;
          memo(b.dataset.r, b.dataset.v); if (b.dataset.r === 'affichage') etat.affichage = b.dataset.v;
          b.parentNode.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === b)); appliquer(); rendre();
        };
      } });
  }
  const raccourcis = () => dialogue({ titre: 'Raccourcis clavier', ok: 'Fermer', seul: true, html: `<dl class="infos touches">${[['Ctrl K', 'Rechercher'], ['Entrée', 'Ouvrir'], ['Ctrl T', 'Nouvel onglet'], ['Ctrl W', 'Fermer l\'onglet'], ['Ctrl Tab', 'Onglet suivant (avec Maj, précédent)'], ['Ctrl Maj T', 'Rouvrir le dernier onglet fermé'], ['Molette', 'Cliquer avec la molette : ouvrir dans un nouvel onglet'], ['F2', 'Renommer'], ['Suppr', 'Mettre à la corbeille'], ['Ctrl A', 'Tout sélectionner'], ['Glisser', 'Depuis un espace vide : encadrer des fichiers. Avec Ctrl, compléter la sélection'], ['Ctrl C', 'Copier'], ['Ctrl X', 'Couper'], ['Ctrl V', 'Coller'], ['Ctrl Z', 'Annuler la dernière action'], ['Retour arrière', 'Dossier parent'], ['← →', 'Fichier précédent ou suivant, dans l\'aperçu ; reculer ou avancer dans une vidéo'], ['Espace', 'Lire ou mettre en pause une vidéo'], ['Échap', 'Fermer']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl>` });
  const auto = matchMedia('(prefers-color-scheme: dark)');

  /* Mise à jour prête : compte à rebours, en pause tant que quelque chose est en cours */
  let compteur = null;
  const libre = () => !envois.actif() && !stock.occupe() && !exports;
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
      reste = libre() && calme() && onglets.length < 2 && !saisie ? reste - 1 : 10;
      if (reste < 1) installerMaj(); else dire();
    }, 1000);
  }
  const ecran = z => { ['#connexion', '#attente', '#app'].forEach(s => { $(s).hidden = s !== z; }); if (z === '#connexion') viderOnglets(); };
  const reprendre = () => { if (etat.dossier !== 'racine' && !stock.get(etat.dossier)) etat.dossier = 'racine'; ecran('#app'); rendre(); entree(); };
  function attendre(t, erreur) { $('#attente-txt').textContent = t; $('#attente-act').hidden = !erreur; $('#attente').classList.toggle('charge', !erreur); ecran('#attente'); }
  const refuser = t => { const z = $('#err-connexion'); z.className = 'erreur'; z.textContent = t; z.hidden = false; };
  async function sortir() {
    if (envois.actif() || stock.occupe()) return toast('Attends la fin des envois avant de te déconnecter.');
    if (!CF.MODE_DEMO) { await CF.compte.deconnecter(); await stock.oublier(); if (bureau) { await bureau.jetonVideo(null); await bureau.oublierCopies(); } }
    envois.vider(); CF.vignettes.oublier(); ecran('#connexion');
  }
  async function entrer() {
    if (CF.MODE_DEMO) return reprendre();
    attendre('Ouverture de tes fichiers…');
    try {
      await CF.compte.jeton(); await stock.charger(); stock.lecture = false;
      reprendre();
      if (bureau) for (const id of await bureau.copiesModifiees()) await reprendreCopie(id);
    } catch (er) {
      const e = CF.compte.traduire(er);
      if (e.code === 'CPGE_REFUS' || e.code === 'CPGE_SESSION') { await CF.compte.deconnecter(); if (e.code === 'CPGE_REFUS') await stock.oublier(); ecran('#connexion'); return refuser(e.message); }
      if (e.code === 'RESEAU' && await stock.ouvrirHorsLigne()) { reprendre(); return toast('Hors connexion : tes fichiers gardés hors ligne restent lisibles.'); }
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
  const calme = () => !vu && !dlg.open && $('#menu-contexte').hidden && !etat.choix.size;
  stock.surMaj(() => { if (etat.vue === 'dossier' && etat.dossier !== 'racine' && !stock.get(etat.dossier)) etat.dossier = 'racine'; if (vu && vu !== MNEMO && !stock.get(vu)) fermerApercu(); if (!$('#app').hidden) rendre(); });
  addEventListener('focus', () => { if (!$('#app').hidden && calme() && !envois.actif()) stock.actualiser(6e4); });
  addEventListener('online', () => { if (stock.lecture && !$('#app').hidden) { if (vu && vu !== MNEMO) fermerApercu(); entrer(); } });
  addEventListener('beforeunload', e => { if (!CF.MODE_DEMO && (envois.actif() || stock.occupe())) e.preventDefault(); });
  if (bureau) {
    bureau.surCopie(reprendreCopie);
    bureau.version().then(v => { version = v; });
    bureau.surMaj(majRecue);
    bureau.surTouche(toucheOnglet);
  }

  $('#mnemo').innerHTML = icone('cartes', 16) + '<span>mnemo</span>'; $('#mnemo').onclick = ouvrirMnemo;
  viderOnglets(); $('#o-plus').innerHTML = icone('plus', 17);
  // Un clic dans un PDF ne parvient pas à la page : il ferme quand même le menu
  addEventListener('blur', () => { if (document.activeElement && document.activeElement.tagName === 'IFRAME') fermerMenu(); });
  if (bureau) document.body.classList.add('bureau', bureau.plateforme);
  $('#menu').innerHTML = icone('menu'); $('#ico-recherche').innerHTML = icone('recherche', 18); $('#nouveau').innerHTML = icone('plus') + '<span>Nouveau</span>';
  appliquer(); auto.onchange = appliquer;
  if (CF.MODE_DEMO) { $('#mail').placeholder = 'Mode démo : clique sur « Se connecter »'; } else if (CF.compte.memorise()) entrer();
})();
