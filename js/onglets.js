/* Barre d'onglets, en haut de la fenêtre, comme dans l'explorateur de Windows.
   CF.onglets(zone, { activer, fermer, ranger(ids) }) dessine la barre et gère la souris ;
   le contenu de chaque onglet est tenu par app.js. */
window.CF = window.CF || {};
CF.onglets = (zone, o) => {
  const liste = zone.querySelector('.o-liste'), SEUIL = 5;
  let devant = null, t = null;
  const de = n => Number(n.dataset.onglet), ids = () => [...liste.children].map(de);

  /* l : [{ id, ico, nom, titre, fichier, fixe }] ; les éléments déjà là sont gardés */
  function dessiner(l, actif) {
    const la = new Map([...liste.children].map(n => [de(n), n]));
    l.forEach((x, i) => {
      let n = la.get(x.id); la.delete(x.id);
      if (!n) { n = document.createElement('div'); n.className = 'onglet'; n.dataset.onglet = x.id; n.setAttribute('role', 'tab'); n.tabIndex = 0; }
      const h = `${x.ico}<span>${CF.esc(x.nom)}</span>${x.fixe ? '' : `<button class="o-x" tabindex="-1" aria-label="Fermer l'onglet ${CF.esc(x.nom)}" title="Fermer (Ctrl W)">${CF.icone('fermer', 14)}</button>`}`;
      if (n._h !== h) { n._h = h; n.innerHTML = h; }
      n.title = x.titre; n.classList.toggle('sur-fichier', !!x.fichier); n.setAttribute('aria-selected', x.id === actif);
      if (liste.children[i] !== n) liste.insertBefore(n, liste.children[i] || null);
    });
    la.forEach(n => n.remove());
    if (devant !== actif) { devant = actif; const n = liste.querySelector('[aria-selected=true]'); if (n) n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }

  // Appuyer affiche l'onglet, glisser le déplace dans la barre
  liste.addEventListener('mousedown', e => e.preventDefault());
  liste.addEventListener('pointerdown', e => {
    const n = e.target.closest('.onglet'); if (!n || e.button || e.target.closest('.o-x')) return;
    o.activer(de(n)); t = { n, x: e.clientX, p: e.pointerId, bouge: false };
  });
  liste.addEventListener('pointermove', e => {
    if (!t || e.pointerId !== t.p) return;
    if (!t.bouge) { if (Math.abs(e.clientX - t.x) < SEUIL) return; t.bouge = true; liste.setPointerCapture(t.p); t.n.classList.add('tire'); }
    const { n } = t, place = () => n.offsetLeft, d = () => e.clientX - t.x;
    for (const [v, avant] of [[n.previousElementSibling, 1], [n.nextElementSibling, 0]]) {
      if (!v || (avant ? d() > -v.offsetWidth / 2 : d() < v.offsetWidth / 2)) continue;
      const a = place(), b = v.offsetLeft; liste.insertBefore(n, avant ? v : v.nextSibling); t.x += place() - a;
      v.animate([{ transform: `translateX(${b - v.offsetLeft}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
      break;
    }
    // L'onglet ne sort pas de la barre
    const min = liste.firstElementChild.offsetLeft - place(), z = liste.lastElementChild, max = z.offsetLeft + z.offsetWidth - n.offsetWidth - place();
    n.style.transform = `translateX(${Math.max(min, Math.min(max, d()))}px)`;
  });
  const lacher = () => { if (!t) return; const { n, bouge } = t; t = null; n.classList.remove('tire'); n.style.transform = ''; if (bouge) o.ranger(ids()); };
  liste.addEventListener('pointerup', lacher); liste.addEventListener('pointercancel', lacher);
  liste.addEventListener('click', e => { const x = e.target.closest('.o-x'); if (x) o.fermer(de(x.parentNode)); });
  liste.addEventListener('auxclick', e => { const n = e.target.closest('.onglet'); if (n && e.button === 1) o.fermer(de(n)); });
  liste.addEventListener('keydown', e => { const n = e.target.closest('.onglet'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); o.activer(de(n)); } });
  zone.addEventListener('wheel', e => { liste.scrollLeft += e.deltaY || e.deltaX; }, { passive: true });
  return { dessiner };
};
