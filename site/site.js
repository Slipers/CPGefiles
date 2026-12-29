/* Site de CPGefiles : consulter, importer, exporter. Le rangement se fait dans l'application.
   L'adresse contient l'identifiant affiché (#id) : le bouton « Précédent » fonctionne. */
(function () {
  const $ = s => document.querySelector(s);
  if (self !== top) { document.body.textContent = ''; return; }   // jamais dans la page d'un autre site
  const { icone, dossier, fichier, stock, esc } = CF;
  const ZIP_MAX = 1e9;
  let ouvert = false, q = '', vu = null, exports = 0;

  const taille = o => { if (!o) return '0 o'; const u = ['o', 'Ko', 'Mo', 'Go', 'To'], i = Math.min(4, Math.floor(Math.log10(o) / 3)), v = o / 1000 ** i; return v.toLocaleString('fr-FR', { maximumFractionDigits: v < 10 && i ? 1 : 0 }) + ' ' + u[i]; };
  const quand = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const pl = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);
  const rang = x => x.ordre ?? 1e6, ordre = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
  // L'ordre choisi dans l'application ; une recherche mélange plusieurs dossiers, il n'y compte pas
  const trier = l => l.slice().sort((a, b) => (!q && rang(a) - rang(b)) || (b.dossier - a.dossier) || ordre.compare(a.nom, b.nom));
  const ou = x => stock.chemin(x.id).slice(0, -1).map(y => y.nom).join(' / ') || 'Mes fichiers';
  let tt; const toast = t => { const z = $('#toast'); z.textContent = t; z.hidden = false; clearTimeout(tt); tt = setTimeout(() => { z.hidden = true; }, 4500); };

  /* ---------- Affichage ---------- */
  const cible = () => stock.get(decodeURIComponent(location.hash.slice(1)));
  const ici = () => { const x = cible(); return !x ? 'racine' : x.dossier ? x.id : x.parent; };
  function rendre() {
    const id = ici(), c = stock.chemin(id), l = q ? stock.chercher(q) : stock.enfants(id), e = stock.espace(), vus = trier(l);
    const fil = q ? `<h1>Résultats <small>${vus.length}</small></h1>` : c.length ? `<nav class="fil" aria-label="Emplacement"><a href="#">Mes fichiers</a>${c.map((x, i) => `${icone('chevron', 16)}<a href="#${x.id}"${i === c.length - 1 ? ' aria-current="page"' : ''}>${esc(x.nom)}</a>`).join('')}</nav>` : '<h1>Mes fichiers</h1>';
    $('#barre').innerHTML = `<div class="b1">${fil}<div class="b-act">${!q && c.length && l.length ? `<button class="btn" data-exporter="${id}" title="Exporter ce dossier">${icone('exporter', 18)}<span>Exporter le dossier</span></button>` : ''}${q ? '' : `<button class="btn plein" id="importer">${icone('importer', 18)}<span>Importer</span></button>`}</div></div>`;
    const cartes = !q && !c.length ? vus.filter(x => x.dossier) : [], lignes = vus.filter(x => !cartes.includes(x));
    $('#contenu').innerHTML = (cartes.length ? `<div class="matieres">${cartes.map(x => `<a class="matiere" href="#${x.id}">${dossier(x.couleur, x.signe)}<b>${esc(x.nom)}</b><small>${pl(stock.compte(x.id), 'fichier')}</small></a>`).join('')}</div>` : '')
      + (lignes.length ? `<div class="liste">${lignes.map(x => `<div class="ligne"><a class="nom" href="#${x.id}">${x.dossier ? dossier(x.couleur, x.signe) : fichier(x.nom)}<span><b>${esc(x.nom)}</b>${q ? `<small>${esc(ou(x))}</small>` : ''}</span></a><span class="date">${quand(x.date)}</span><span class="taille">${x.dossier ? pl(stock.compte(x.id), 'fichier') : taille(x.taille)}</span><button class="ico" data-exporter="${x.id}" aria-label="Exporter ${esc(x.nom)}" title="Exporter">${icone('exporter', 18)}</button></div>`).join('')}</div>` : '')
      + (vus.length ? '' : `<div class="vide"><span>${icone(q ? 'recherche' : 'importer', 40)}</span><h2>${q ? 'Aucun résultat' : 'Ce dossier est vide'}</h2><p>${q ? `Rien ne correspond à « ${esc(q)} ».` : 'Glisse tes fichiers ici, ou utilise le bouton « Importer ».'}</p></div>`)
      + `<p class="espace">${taille(e.utilise)} sur ${taille(e.total)}</p>${q || !CF.avecMnemo(c) ? '' : `<a class="mnemo" href="mnemo/" target="_blank" rel="noopener" title="Réviser avec mnemo">${icone('cartes', 16)}<span>mnemo</span></a>`}`;
  }
  function suivre() {
    if (!ouvert) return;
    const x = cible();
    if (x && !x.dossier) { if (vu !== x.id) { rendre(); apercu(x); } return; }
    fermer(); if (q) { q = ''; $('#q').value = ''; } rendre(); $('#contenu').scrollTop = 0;
  }
  addEventListener('hashchange', suivre);

  /* ---------- Aperçu ---------- */
  async function apercu(x) {
    vu = x.id; CF.liberer();
    const z = $('#apercu');
    z.innerHTML = `<header>${fichier(x.nom)}<div class="a-nom"><b>${esc(x.nom)}</b><small>${esc(ou(x))} · ${taille(x.taille)}</small></div><div class="a-act"><button class="btn plein" data-exporter="${x.id}">${icone('exporter', 18)}<span>Exporter</span></button><button class="ico" data-fermer aria-label="Fermer" title="Fermer (Échap)">${icone('fermer')}</button></div></header><div class="a-corps zoom"><div class="squelette" role="status" aria-label="Chargement">${'<i></i>'.repeat(9)}</div></div>`;
    z.hidden = false; z.querySelector('[data-fermer]').focus();
    let h;
    try { h = await CF.corpsApercu(x, CF.affichable(x) && (!CF.MODE_DEMO || x.fichier) ? await stock.contenu(x) : null); } catch (e) { h = `<p class="a-info">${esc(rater(e))}</p>`; }
    if (vu === x.id) { z.querySelector('.a-corps').innerHTML = h; CF.suivreVideo(z.querySelector('.a-corps'), x); } else if (!vu) CF.liberer();
  }
  function fermer() { vu = null; $('#apercu').hidden = true; $('#apercu').innerHTML = ''; CF.liberer(); }
  const quitter = () => { const p = stock.get(vu).parent, garde = q; fermer(); history.replaceState(null, '', '#' + (p === 'racine' ? '' : p)); q = garde; rendre(); };
  // Message d'une erreur ; une session expirée ramène à la connexion
  function rater(e) { const x = CF.compte.traduire(e); if (x.code === 'CPGE_SESSION') sortir().then(() => refuser(x.message)); return x.message; }

  /* ---------- Export ---------- */
  function enregistrer(blob, nom) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
  const propre = n => n.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+$/, '_');
  async function exporter(id) {
    const x = stock.get(id), f = [], voir = (y, c) => { if (y.dossier) stock.enfants(y.id).forEach(w => voir(w, c + propre(y.nom) + '/')); else f.push({ y, nom: c + propre(y.nom) }); };
    voir(x, '');
    if (exports) return toast('Un export est déjà en cours.');
    if (!f.length) return toast('Ce dossier est vide.');
    if (CF.MODE_DEMO && !f.every(o => o.y.fichier)) return toast('Fichier d\'exemple : rien à exporter en mode démo.');
    const poids = f.reduce((s, o) => s + o.y.taille, 0);
    if (x.dossier && poids > ZIP_MAX) return toast(`Ce dossier pèse ${taille(poids)} : exporte-le depuis l'application, ou un sous-dossier à la fois.`);
    exports++;
    try {
      if (!x.dossier) { toast(`Export de « ${x.nom} »…`); enregistrer(await stock.contenu(x), x.nom); return; }
      const l = [];
      for (const o of f) { toast(`Export ${l.length + 1} sur ${f.length} : ${o.y.nom}`); l.push({ nom: o.nom, date: o.y.date, blob: await stock.contenu(o.y) }); }
      enregistrer(await CF.zip(l), x.nom + '.zip'); toast(`« ${x.nom}.zip » exporté : ${pl(l.length, 'fichier')}`);
    } catch (e) { toast('Export impossible : ' + rater(e)); } finally { exports--; }
  }

  /* ---------- Import ---------- */
  const envois = CF.file($('#transferts'), () => {
    if (!ouvert) return;
    // Import annulé : le dossier affiché a pu partir à la corbeille
    const x = stock.chemin(ici()).find(y => y.corbeille);
    if (x) location.hash = x.parent === 'racine' ? '' : x.parent; else if (!vu) rendre();
  });
  async function importer(liste, dossiers = [], d = ici()) {
    const fichiers = liste.map(x => x.f); if (!liste.length && !dossiers.length) return;
    await stock.actualiser(3e4);
    // Tout ou rien, comme dans l'application ; les imports en cours comptent
    const e = stock.espace(), somme = l => l.reduce((s, f) => s + f.size, 0), reste = Math.max(0, e.total - e.utilise - envois.poids());
    if (somme(fichiers) > reste || !reste) return toast(`Espace insuffisant : cet import pèse ${taille(somme(fichiers))} et il reste ${taille(reste)}. Rien n'a été ajouté.`);
    try { await envois.importer(liste, dossiers, d); } catch (er) { toast(CF.compte.traduire(er).message); }
  }
  $('#choix-fichiers').onchange = e => { importer([...e.target.files].map(f => ({ f, chemin: [] }))); e.target.value = ''; };
  let prof = 0;
  const externe = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files') && ouvert && !vu && !q;
  const depot = CF.depot($('#depot'));
  addEventListener('dragenter', e => { if (externe(e) && ++prof) depot.ouvrir((stock.get(ici()) || {}).nom || 'Mes fichiers', e.dataTransfer.items.length); });
  addEventListener('dragleave', e => { if (externe(e) && --prof <= 0) { prof = 0; depot.fermer(); } });
  addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); depot.bouger(e); } });
  addEventListener('drop', async e => {
    const bon = externe(e); e.preventDefault(); prof = 0; if (!bon) return depot.fermer(); depot.lacher();
    const p = ici();
    try { const d = await CF.deposes(e.dataTransfer); await importer(d.liste, d.dossiers, p); } catch (er) { toast(CF.compte.traduire(er).message); }
  });

  /* ---------- Connexion ---------- */
  const ecran = z => { ouvert = z === '#app'; ['#connexion', '#attente', '#app'].forEach(s => { $(s).hidden = s !== z; }); };
  const attendre = (t, erreur) => { $('#attente-txt').textContent = t; $('#attente-act').hidden = !erreur; $('#attente').classList.toggle('charge', !erreur); ecran('#attente'); };
  const refuser = (t, info) => { const z = $('#err-connexion'); z.className = 'erreur' + (info ? ' info' : ''); z.textContent = t; z.hidden = false; };
  async function sortir() {
    fermer(); envois.vider(); q = ''; $('#q').value = ''; $('#contenu').innerHTML = $('#barre').innerHTML = '';
    history.replaceState(null, '', location.pathname + location.search); ecran('#connexion');
    if (!CF.MODE_DEMO) { await CF.compte.deconnecter(); await stock.oublier(); }
  }
  async function entrer() {
    if (CF.MODE_DEMO) { ecran('#app'); return suivre(); }
    attendre('Ouverture de tes fichiers…');
    try { await CF.compte.jeton(); await stock.charger(); ecran('#app'); rendre(); suivre(); } catch (er) {
      const e = CF.compte.traduire(er);
      if (e.code === 'CPGE_REFUS' || e.code === 'CPGE_SESSION') { await sortir(); return refuser(e.message); }
      attendre(e.message, true);
    }
  }
  $('#form-connexion').onsubmit = async e => {
    e.preventDefault(); $('#err-connexion').hidden = true;
    if (CF.MODE_DEMO) return entrer();
    const b = e.target.querySelector('[type=submit]'), mdp = $('#mdp').value;
    if (!$('#mail').value.trim() || !mdp) return refuser('Écris ton adresse e-mail et ton mot de passe.');
    b.disabled = true;
    try { await CF.compte.connecter($('#mail').value, mdp, $('#rester').checked); $('#mdp').value = ''; await entrer(); } catch (er) { refuser(er.message); } finally { b.disabled = false; }
  };
  $('#oublie').onclick = async () => {
    const m = $('#mail').value; if (!m.trim()) return refuser('Écris d\'abord ton adresse e-mail.');
    try { await CF.compte.oublie(m); refuser('Si un compte existe, un e-mail vient de partir. Le lien ouvre la page des comptes LaTeX Home Edition : le mot de passe est le même.', true); } catch (er) { refuser(er.message); }
  };
  $('#reessayer').onclick = entrer; $('#changer').onclick = sortir;
  $('#sortir').onclick = () => (envois.actif() || exports ? toast('Attends la fin des envois et des exports avant de te déconnecter.') : sortir());

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-exporter]'); if (b) return exporter(b.dataset.exporter);
    if (e.target.closest('#importer')) return $('#choix-fichiers').click();
    if (e.target.closest('[data-fermer]')) return quitter();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && vu && !document.fullscreenElement) quitter(); });
  $('#q').oninput = e => { q = e.target.value.trim(); if (vu) fermer(); rendre(); };
  addEventListener('beforeunload', e => { if (!CF.MODE_DEMO && (envois.actif() || exports)) e.preventDefault(); });
  stock.surMaj(() => { if (ouvert && !vu) rendre(); });
  addEventListener('focus', () => { if (ouvert && !vu && !envois.actif()) stock.actualiser(6e4); });

  const sombre = matchMedia('(prefers-color-scheme: dark)'), theme = () => { document.documentElement.dataset.theme = sombre.matches ? 'dark' : 'light'; };
  sombre.onchange = theme; theme();
  $('#ico-recherche').innerHTML = icone('recherche', 18); $('#sortir').innerHTML = icone('sortir', 18) + '<span>Se déconnecter</span>';
  if (!CF.MODE_DEMO && CF.compte.memorise()) entrer();
})();
