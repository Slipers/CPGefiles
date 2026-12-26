/* File d'import et son panneau, partagés par l'application et le site.
   Chaque ligne est mise à jour sur place : la barre avance sans à-coups. */
CF.file = (zone, change) => {
  const { icone, fichier, esc } = CF, l = [];
  const pl = (n, s, p) => n + ' ' + (n > 1 ? p : s), actif = e => e.etat === 'attente' || e.etat === 'cours';
  let liste = null, vus = '';
  function ligne(e) {
    if (!e.el) { e.el = document.createElement('div'); e.el.innerHTML = `${fichier(e.f.name)}<span><b>${esc(e.f.name)}</b><span class="jauge"><i></i></span><em></em></span><small></small>`; e.el.classList.add('vient'); setTimeout(() => e.el.classList.remove('vient'), 400); }
    const p = e.etat === 'ok' ? 100 : Math.min(99, Math.round(e.p));
    e.el.querySelector('.jauge i').style.width = p + '%';
    if (e.vu !== e.etat) {
      e.el.classList.remove('t-' + e.vu); e.el.classList.add('t-' + e.etat); e.vu = e.etat;
      e.el.querySelector('em').textContent = e.etat === 'erreur' ? e.msg : '';
      if (e.etat === 'ok') e.el.querySelector('small').innerHTML = icone('check', 18);
    }
    if (e.etat !== 'ok') e.el.querySelector('small').textContent = e.etat === 'cours' ? p + ' %' : '';
    return e.el;
  }
  function dessiner() {
    const r = l.filter(actif).length, rate = l.filter(e => e.etat === 'erreur').length, ok = pl(l.length - rate, 'fichier importé', 'fichiers importés');
    zone.hidden = !l.length;
    if (!l.length) { zone.innerHTML = ''; liste = null; vus = ''; return; }
    if (!liste) {
      zone.innerHTML = `<header><b></b><button class="lien" data-t="relancer">Relancer</button><button class="ico" data-t="replier" aria-label="Réduire">${icone('chevron')}</button><button class="ico" data-t="fermer" aria-label="Fermer">${icone('fermer')}</button></header><div class="t-liste"></div>`;
      liste = zone.querySelector('.t-liste');
    }
    zone.querySelector('header b').textContent = r ? `Import de ${pl(r, 'fichier', 'fichiers')}…` : rate ? `${pl(rate, 'échec', 'échecs')}, ${ok}` : ok;
    zone.querySelector('[data-t=relancer]').hidden = !rate || !!r; zone.querySelector('[data-t=fermer]').disabled = !!r;
    const lignes = l.slice(0, 60).map(ligne), cle = l.length + '|' + (l[0] || {}).n;
    if (cle !== vus) { vus = cle; liste.replaceChildren(...lignes); }
  }
  let prevu = 0, n = 0;
  const bientot = () => { prevu = prevu || setTimeout(() => { prevu = 0; dessiner(); }, 100); };
  // Trois envois à la fois, dans l'ordre d'arrivée
  function avancer() {
    while (l.filter(e => e.etat === 'cours').length < 3) {
      const e = l.filter(x => x.etat === 'attente').pop(); if (!e) break;
      e.etat = 'cours';
      CF.stock.envoyer(e.f, e.d, p => { e.p = p * 100; bientot(); }).then(() => { e.etat = 'ok'; }, er => { e.etat = 'erreur'; e.msg = CF.compte.traduire(er).message; }).then(() => { change(); dessiner(); avancer(); });
    }
  }
  zone.addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'replier') return zone.classList.toggle('replie');
    if (b.dataset.t === 'relancer') { l.forEach(x => { if (x.etat === 'erreur') Object.assign(x, { etat: 'attente', p: 0 }); }); avancer(); } else l.length = 0;
    dessiner();
  });
  return {
    actif: () => l.some(actif), poids: () => l.filter(actif).reduce((s, e) => s + e.f.size, 0),
    ajouter(liste) { liste.forEach(({ f, d }) => l.unshift({ f, d, p: 0, etat: 'attente', n: ++n })); zone.classList.remove('replie'); avancer(); dessiner(); },
    vider() { l.length = 0; dessiner(); },
  };
};
