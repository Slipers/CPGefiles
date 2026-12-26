/* File d'import et son panneau, partagés par l'application et le site.
   Chaque ligne est mise à jour sur place : la barre avance sans à-coups. */
CF.file = (zone, change) => {
  const { icone, fichier, esc } = CF, l = [];
  const pl = (n, s, p) => n + ' ' + (n > 1 ? p : s), actif = e => e.etat === 'attente' || e.etat === 'cours';
  let liste = null, vus = '';
  function ligne(e) {
    if (!e.el) { e.el = document.createElement('div'); e.el.innerHTML = `${fichier(e.f.name)}<span><b>${esc(e.f.name)}</b><span class="jauge"><i></i></span><em></em></span><small></small><button class="ico" data-t="annuler-un" title="Annuler" aria-label="Annuler l'import de ${esc(e.f.name)}">${icone('fermer', 16)}</button>`; e.el.classList.add('vient'); setTimeout(() => e.el.classList.remove('vient'), 400); }
    const p = e.etat === 'ok' ? 100 : Math.min(99, Math.round(e.p));
    e.el.querySelector('.jauge i').style.width = p + '%';
    if (e.vu !== e.etat) {
      e.el.classList.remove('t-' + e.vu); e.el.classList.add('t-' + e.etat); e.vu = e.etat;
      e.el.querySelector('em').textContent = e.etat === 'erreur' ? e.msg : '';
      e.el.querySelector('button').hidden = !actif(e);
      if (e.etat === 'ok') e.el.querySelector('small').innerHTML = icone('check', 18);
    }
    if (e.etat !== 'ok') e.el.querySelector('small').textContent = e.etat === 'cours' ? p + ' %' : e.etat === 'annule' ? 'Annulé' : '';
    return e.el;
  }
  function dessiner() {
    const r = l.filter(actif).length, rate = l.filter(e => e.etat === 'erreur').length, non = l.filter(e => e.etat === 'annule').length, bons = l.length - rate - non;
    const fin = [rate && pl(rate, 'échec', 'échecs'), (bons || !non) && pl(bons, 'fichier importé', 'fichiers importés'), non && (bons || rate ? pl(non, 'annulé', 'annulés') : 'Import annulé')].filter(Boolean).join(', ');
    zone.hidden = !l.length;
    if (!l.length) { zone.innerHTML = ''; liste = null; vus = ''; return; }
    if (!liste) {
      zone.innerHTML = `<header><b></b><button class="lien" data-t="relancer">Relancer</button><button class="lien" data-t="annuler"></button><button class="ico" data-t="replier" aria-label="Réduire">${icone('chevron')}</button><button class="ico" data-t="fermer" aria-label="Fermer">${icone('fermer')}</button></header><div class="t-liste"></div>`;
      liste = zone.querySelector('.t-liste');
    }
    zone.querySelector('header b').textContent = r ? `Import de ${pl(r, 'fichier', 'fichiers')}…` : fin;
    zone.querySelector('[data-t=relancer]').hidden = !rate || !!r; zone.querySelector('[data-t=fermer]').hidden = !!r;
    const a = zone.querySelector('[data-t=annuler]'); a.hidden = !r; a.textContent = r > 1 ? 'Tout annuler' : 'Annuler';
    const lignes = l.slice(0, 60).map(ligne), cle = l.length + '|' + (l[0] || {}).n;
    if (cle !== vus) { vus = cle; liste.replaceChildren(...lignes); }
  }
  let prevu = 0, n = 0;
  const bientot = () => { prevu = prevu || setTimeout(() => { prevu = 0; dessiner(); }, 100); };
  // Trois envois à la fois, dans l'ordre d'arrivée
  function avancer() {
    while (l.filter(e => e.etat === 'cours').length < 3) {
      const e = l.filter(x => x.etat === 'attente').pop(); if (!e) break;
      e.etat = 'cours'; e.arret = new AbortController();
      // Annulé trop tard, un fichier déjà arrivé en entier reste importé
      e.fin = CF.stock.envoyer(e.f, e.d, p => { e.p = p * 100; bientot(); }, e.arret.signal).then(() => { e.etat = 'ok'; }, er => { if (e.etat === 'annule') return; e.etat = 'erreur'; e.msg = CF.compte.traduire(er).message; }).then(() => { change(); dessiner(); avancer(); });
    }
  }
  // Arrête des imports. Ce qui est déjà importé reste ; les dossiers créés pour rien partent à la corbeille.
  async function annuler(cibles, tout) {
    cibles.forEach(e => { if (e.arret) e.arret.abort(); e.etat = 'annule'; });
    dessiner(); avancer();
    await Promise.all(cibles.map(e => e.fin));
    const s = CF.stock, vus = new Set();
    cibles.filter(e => e.etat === 'annule').forEach(e => { if (tout) e.lot.forEach(id => vus.add(id)); for (let x = s.get(e.d); x && e.lot.has(x.id); x = s.get(x.parent)) vus.add(x.id); });
    const pris = s.vivants().filter(x => !x.dossier).map(x => x.id).concat(l.filter(e => actif(e) || e.etat === 'erreur').map(e => e.d));
    const vides = new Set([...vus].filter(id => s.get(id) && !s.get(id).corbeille && !pris.some(p => s.estDans(p, id))));
    s.jeter([...vides].filter(id => !vides.has(s.get(id).parent)));
    change(); dessiner();
  }
  zone.addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'annuler') return annuler(l.filter(actif), true);
    if (b.dataset.t === 'annuler-un') return annuler(l.filter(x => x.el && x.el.contains(b) && actif(x)));
    if (b.dataset.t === 'replier') return zone.classList.toggle('replie');
    if (b.dataset.t === 'relancer') { l.forEach(x => { if (x.etat === 'erreur') Object.assign(x, { etat: 'attente', p: 0 }); }); avancer(); } else l.length = 0;
    dessiner();
  });
  return {
    actif: () => l.some(actif), poids: () => l.filter(actif).reduce((s, e) => s + e.f.size, 0),
    // liste : [{ f, chemin }] ; dossiers : chemins à recréer même vides. Les dossiers sont créés dans « parent ».
    async importer(liste, dossiers, parent) {
      const cle = c => c.join('/'), chemins = new Set(liste.map(x => x.chemin).concat(dossiers).flatMap(c => c.map((_, i) => cle(c.slice(0, i + 1)))));
      await CF.stock.preparer(chemins.size);
      const crees = new Map(), lot = new Set();
      const ou = chemin => chemin.reduce((d, nom, i) => {
        const c = cle(chemin.slice(0, i + 1));
        if (!crees.has(c)) { crees.set(c, CF.stock.creerDossier(nom, d).id); lot.add(crees.get(c)); }
        return crees.get(c);
      }, parent);
      dossiers.forEach(ou);
      for (let i = l.length; i--;) if (l[i].etat === 'annule') l.splice(i, 1);
      liste.forEach(({ f, chemin }) => l.unshift({ f, d: ou(chemin), lot, p: 0, etat: 'attente', n: ++n }));
      if (liste.length) zone.classList.remove('replie');
      avancer(); dessiner(); change();
    },
    vider() { l.length = 0; dessiner(); },
  };
};
