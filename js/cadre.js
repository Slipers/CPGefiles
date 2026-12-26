/* Sélection au cadre, comme dans l'explorateur de Windows : on part d'un espace vide et on glisse.
   CF.cadre({ zone, permis(e), base(), change(ids, ajoute) }) ; Ctrl ou Maj complète la sélection. */
window.CF = window.CF || {};
CF.cadre = o => {
  const { zone } = o, SEUIL = 5, BORD = 44;
  let c = null, muet = false;
  // Positions des éléments dans le contenu (elles ne changent pas quand on défile)
  function mesurer() {
    const z = zone.getBoundingClientRect();
    c.els = [...zone.querySelectorAll('.el')].map(n => { const r = n.getBoundingClientRect(); return { n, id: n.dataset.id, g: r.left - z.left + zone.scrollLeft, h: r.top - z.top + zone.scrollTop, l: r.width, t: r.height }; });
  }
  function suivre() {
    if (!c || !c.boite) return;
    const z = zone.getBoundingClientRect();
    // Près du bord, la liste défile toute seule, plus vite si on s'éloigne
    const v = c.y < z.top + BORD ? c.y - z.top - BORD : c.y > z.bottom - BORD ? c.y - z.bottom + BORD : 0;
    if (v) zone.scrollTop += Math.sign(v) * Math.min(26, Math.ceil(Math.abs(v) / 4));
    if (c.els.length && !c.els[0].n.isConnected) mesurer();
    const px = Math.max(0, Math.min(z.width, c.x - z.left)) + zone.scrollLeft, py = Math.max(0, Math.min(zone.clientHeight, c.y - z.top)) + zone.scrollTop;
    const g = Math.min(px, c.x0), d = Math.max(px, c.x0), h = Math.min(py, c.y0), b = Math.max(py, c.y0);
    const pris = c.els.filter(e => e.g < d && e.g + e.l > g && e.h < b && e.h + e.t > h).map(e => e.id);
    const ids = new Set(c.ajoute ? c.base : []);
    pris.forEach(i => (c.bascule && c.base.has(i) ? ids.delete(i) : ids.add(i)));
    const cle = [...ids].join();
    if (cle !== c.cle) { c.cle = cle; o.change(ids); }
    // Le cadre reste dans la zone visible
    const H = Math.max(h - zone.scrollTop, 0), B = Math.min(b - zone.scrollTop, zone.clientHeight);
    Object.assign(c.boite.style, { left: z.left + g - zone.scrollLeft + 'px', top: z.top + H + 'px', width: d - g + 'px', height: Math.max(0, B - H) + 'px' });
    c.image = requestAnimationFrame(suivre);
  }
  function finir(annule) {
    if (!c) return;
    const f = c; c = null;
    if (!f.boite) return;
    cancelAnimationFrame(f.image); document.body.classList.remove('encadre');
    f.boite.classList.add('sort'); setTimeout(() => f.boite.remove(), 160);
    if (annule) o.change(f.base);
    // Le clic qui suit le relâchement ne doit pas vider la sélection
    muet = true; setTimeout(() => { muet = false; });
  }
  addEventListener('pointerdown', e => {
    muet = false;
    if (c || e.button || e.pointerType === 'touch' || !zone.contains(e.target) || !o.permis(e)) return;
    const z = zone.getBoundingClientRect(); if (e.clientX > z.left + zone.clientWidth) return; // barre de défilement
    c = { x: e.clientX, y: e.clientY, x0: e.clientX - z.left + zone.scrollLeft, y0: e.clientY - z.top + zone.scrollTop, ajoute: e.ctrlKey || e.metaKey || e.shiftKey, bascule: e.ctrlKey || e.metaKey, base: new Set(o.base()), cle: null };
  });
  addEventListener('pointermove', e => {
    if (!c) return;
    if (!(e.buttons & 1)) return finir();
    const bouge = Math.hypot(e.clientX - c.x, e.clientY - c.y);
    if (!c.boite) {
      if (bouge < SEUIL) return;
      c.boite = document.createElement('div'); c.boite.className = 'cadre'; document.body.append(c.boite); document.body.classList.add('encadre');
      mesurer(); c.x = e.clientX; c.y = e.clientY; return suivre();
    }
    c.x = e.clientX; c.y = e.clientY;
  });
  addEventListener('pointerup', () => { if (c && c.boite) { cancelAnimationFrame(c.image); suivre(); } finir(); });
  addEventListener('pointercancel', () => finir()); addEventListener('blur', () => finir());
  addEventListener('keydown', e => { if (e.key === 'Escape' && c && c.boite) { e.preventDefault(); e.stopImmediatePropagation(); finir(true); } }, true);
  addEventListener('click', e => { if (muet) { muet = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  addEventListener('dragstart', e => { if (c) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  return { actif: () => !!(c && c.boite) };
};
