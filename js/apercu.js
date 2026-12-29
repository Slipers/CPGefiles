/* Aperçu plein écran : vrais fichiers importés (PDF, images, texte) et pages
   d'exemple pour la maquette. Les formules sont en MathML, rendu nativement. */
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  CF.esc = esc;
  const mi = x => `<mi>${x}</mi>`, mo = x => `<mo>${x}</mo>`, mn = x => `<mn>${x}</mn>`;
  const math = (x, bloc) => `<math${bloc ? ' display="block"' : ''}>${x}</math>`;
  const sub = (a, b) => `<msub>${a}${b}</msub>`, sup = (a, b) => `<msup>${a}${b}</msup>`, frac = (a, b) => `<mfrac><mrow>${a}</mrow><mrow>${b}</mrow></mfrac>`;
  const pt = (x, k) => `<mover accent="true">${mi(x)}<mo>${k === 2 ? '¨' : '˙'}</mo></mover>`;
  const PAGES = {
    maths: `<h3>1. Définition</h3><p>La suite ${math(`<mrow>${mo('(')}${sub(mi('u'), mi('n'))}${mo(')')}</mrow>`)} converge vers ${math(mi('ℓ'))} lorsque</p>
      ${math(`${mo('∀')}${mi('ε')}${mo('&gt;')}${mn(0)}${mo(',')}<mspace width=".4em"/>${mo('∃')}${mi('N')}${mo('∈')}${mi('ℕ')}${mo(',')}<mspace width=".4em"/>${mo('∀')}${mi('n')}${mo('≥')}${mi('N')}${mo(',')}<mspace width=".4em"/>${mo('|')}${sub(mi('u'), mi('n'))}${mo('−')}${mi('ℓ')}${mo('|')}${mo('≤')}${mi('ε')}`, 1)}
      <h3>2. Exemple classique</h3><p>La suite suivante est croissante et majorée, donc elle converge :</p>
      ${math(`${sub(mi('u'), mi('n'))}${mo('=')}<munderover>${mo('∑')}<mrow>${mi('k')}${mo('=')}${mn(0)}</mrow>${mi('n')}</munderover>${frac(mn(1), mi('k') + mo('!'))}<munder><mo stretchy="false">⟶</mo><mrow>${mi('n')}${mo('→')}${mo('+')}${mi('∞')}</mrow></munder>${mi('e')}`, 1)}
      <h3>3. Théorème de la limite monotone</h3><p>Toute suite réelle croissante et majorée converge. Toute suite réelle croissante et non majorée tend vers ${math(mo('+') + mi('∞'))}.</p>`,
    physique: `<h3>1. Équation de l'oscillateur harmonique</h3><p>Pour une masse ${math(mi('m'))} fixée à un ressort de raideur ${math(mi('k'))}, sans frottement :</p>
      ${math(`${pt('x', 2)}${mo('+')}<msubsup>${mi('ω')}${mn(0)}${mn(2)}</msubsup>${mi('x')}${mo('=')}${mn(0)}<mspace width="1.500em"/><mtext>avec</mtext><mspace width="1em"/>${sub(mi('ω'), mn(0))}${mo('=')}<msqrt>${frac(mi('k'), mi('m'))}</msqrt>`, 1)}
      <h3>2. Solution générale</h3>${math(`${mi('x')}${mo('(')}${mi('t')}${mo(')')}${mo('=')}${mi('A')}<mi>cos</mi>${mo('(')}${sub(mi('ω'), mn(0))}${mi('t')}${mo('+')}${mi('φ')}${mo(')')}`, 1)}
      <h3>3. Énergie mécanique</h3><p>Elle se conserve au cours du mouvement :</p>${math(`${sub(mi('E'), mi('m'))}${mo('=')}${frac(mn(1), mn(2))}${mi('m')}${sup(pt('x'), mn(2))}${mo('+')}${frac(mn(1), mn(2))}${mi('k')}${sup(mi('x'), mn(2))}${mo('=')}${frac(mn(1), mn(2))}${mi('k')}${sup(mi('A'), mn(2))}`, 1)}`,
    chimie: `<h3>1. Vitesse de réaction</h3><p>Pour une réaction d'ordre 1 par rapport à A, de coefficient stœchiométrique 1 :</p>
      ${math(`${mi('v')}${mo('=')}${mo('−')}${frac(mi('d') + mo('[') + mi('A') + mo(']'), mi('d') + mi('t'))}${mo('=')}${mi('k')}${mo('[')}${mi('A')}${mo(']')}`, 1)}
      <h3>2. Intégration</h3>${math(`${mo('[')}${mi('A')}${mo(']')}${mo('(')}${mi('t')}${mo(')')}${mo('=')}${sub(`<mrow>${mo('[')}${mi('A')}${mo(']')}</mrow>`, mn(0))}${sup(mi('e'), `<mrow>${mo('−')}${mi('k')}${mi('t')}</mrow>`)}`, 1)}
      <h3>3. Temps de demi-réaction</h3><p>Il ne dépend pas de la concentration initiale :</p>${math(`${sub(mi('t'), mrow12())}${mo('=')}${frac('<mi>ln</mi>' + mn(2), mi('k'))}`, 1)}`,
  };
  function mrow12() { return `<mrow>${mn(1)}<mo>/</mo>${mn(2)}</mrow>`; }
  const TEXTE = '<h3>1. Introduction</h3><p>Page d\'exemple de la maquette. Le vrai document s\'affichera ici quand l\'application sera reliée à Google Drive.</p><h3>2. À retenir</h3><p>Importe un PDF, une image ou un fichier texte depuis ton ordinateur : son aperçu fonctionne déjà.</p>';
  const PY = `def tri_fusion(L):
    """Trie L par ordre croissant, en O(n log n)."""
    if len(L) <= 1:
        return L
    m = len(L) // 2
    return fusion(tri_fusion(L[:m]), tri_fusion(L[m:]))


def fusion(A, B):
    R, i, j = [], 0, 0
    while i < len(A) and j < len(B):
        if A[i] <= B[j]:
            R.append(A[i])
            i += 1
        else:
            R.append(B[j])
            j += 1
    return R + A[i:] + B[j:]


print(tri_fusion([5, 2, 9, 1, 7]))   # [1, 2, 5, 7, 9]`;
  const DICHO = `def dichotomie(f, a, b, eps=1e-6):
    """Zéro de f sur [a, b], avec f(a) * f(b) < 0."""
    while b - a > eps:
        c = (a + b) / 2
        if f(a) * f(c) <= 0:
            b = c
        else:
            a = c
    return (a + b) / 2


print(dichotomie(lambda x: x**2 - 2, 0, 2))   # 1.41421...`;
  const IMG = '<svg class="img-demo" viewBox="0 0 640 420" role="img" aria-label="Schéma d\'un circuit RLC série"><rect width="640" height="420" fill="#fbfaff"/><g fill="none" stroke="#2a2342" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M110 250v70h420v-70M530 190v-90H440M320 100h-40M170 100h-60v60"/><circle cx="110" cy="205" r="45"/><rect x="170" y="80" width="110" height="40"/><path d="M320 100c0-28 30-28 30 0 0-28 30-28 30 0 0-28 30-28 30 0 0-28 30-28 30 0M490 210h80M490 232h80M530 190v20M530 232v18"/></g><g font-family="Cambria,Georgia,serif" font-style="italic" font-size="32" fill="#6d4aff" text-anchor="middle"><text x="225" y="64">R</text><text x="380" y="58">L</text><text x="596" y="231">C</text><text x="110" y="216">e</text></g></svg>';

  const matiere = x => (CF.stock.chemin(x.id)[0] || {}).signe;
  function colorer(code) {
    return esc(code).replace(/(&quot;&quot;&quot;[\s\S]*?&quot;&quot;&quot;|#.*$)|\b(def|if|else|elif|return|while|for|in|and|or|not|lambda|import|from|print|len)\b|\b(\d+(?:\.\d+)?(?:e-?\d+)?)\b/gm, (t, c, k, d) => c ? `<i>${t}</i>` : k ? `<b>${t}</b>` : `<u>${t}</u>`);
  }
  const code = t => `<pre class="code">${colorer(t)}</pre>`;
  const vide = x => `<div class="sans-apercu">${CF.fichier(x.nom)}<h2>Pas d'aperçu pour ce type de fichier</h2><p>${!CF.SITE && CF.OUVRABLES.includes(CF.ext(x.nom)) ? 'Utilise le bouton « Ouvrir » en haut.' : 'Exporte-le pour l\'ouvrir avec le logiciel adapté.'}</p></div>`;
  const TEXTES = ['txt', 'md', 'py', 'csv', 'tex', 'json', 'c', 'h', 'sql', 'ipynb'], IMAGES = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'];
  CF.VIDEOS = ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'ogv'];
  const VIDEO_MAX = 3e8;   // au-delà, le navigateur ne peut pas garder toute la vidéo en mémoire

  let url = null;
  CF.liberer = () => { if (url) URL.revokeObjectURL(url); url = null; };
  // Vaut-il la peine de télécharger ce fichier pour l'afficher ?
  CF.affichable = x => { const e = CF.ext(x.nom); return (CF.VIDEOS.includes(e) && x.taille < VIDEO_MAX) || e === 'pdf' || IMAGES.includes(e) || (TEXTES.includes(e) && x.taille < 2e6); };
  // « garder » reçoit l'adresse du document quand l'appelant la libère lui-même (un document par onglet)
  const message = (x, titre, t) => `<div class="sans-apercu">${CF.fichier(x.nom)}<h2>${titre}</h2><p>${t}</p></div>`;
  const video = u => `<video class="video" controls preload="metadata" controlslist="nodownload noremoteplayback" disablepictureinpicture src="${esc(u)}"></video>`;
  /* Suit la vidéo affichée dans « z ». « renouer » redonne une adresse si la lecture coupe (accès expiré, réseau). */
  CF.suivreVideo = (z, x, renouer) => {
    const v = z.querySelector('video'); if (!v) return;
    let essais = 0; const rater = (t, d) => { v.removeAttribute('src'); z.innerHTML = message(x, t, d); };
    v.onloadedmetadata = () => { if (!v.videoWidth) rater('Vidéo non lisible ici', 'Son format n\'est pas pris en charge. Exporte-la pour l\'ouvrir avec VLC, par exemple.'); };
    v.onplaying = () => { essais = 0; };
    v.onerror = async () => {
      if (!v.isConnected || !v.getAttribute('src')) return;
      if (renouer && essais++ < 2) {
        const t = v.currentTime, lit = !v.paused;
        try { const u = await renouer(); if (!v.isConnected) return; v.src = u; v.addEventListener('loadedmetadata', () => { v.currentTime = t; if (lit) v.play().catch(() => {}); }, { once: true }); return; } catch (e) { return rater('Lecture interrompue', esc(CF.compte.traduire(e).message)); }
      }
      if (renouer && !navigator.onLine) return rater('Lecture interrompue', 'Impossible de joindre Google Drive : vérifie ta connexion internet.');
      rater('Vidéo non lisible ici', 'Son format n\'est pas pris en charge. Exporte-la pour l\'ouvrir avec VLC, par exemple.');
    };
    v.focus({ preventScroll: true });
  };
  // Espace : lecture ou pause ; flèches : 5 secondes. En premier, pour que les flèches ne changent pas de fichier
  document.addEventListener('keydown', e => {
    const pas = { ArrowLeft: -5, ArrowRight: 5, ' ': 0 }[e.key]; if (pas === undefined || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open], .menu:not([hidden])') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || (!pas && e.target.tagName === 'BUTTON')) return;
    const v = [...document.querySelectorAll('.a-corps video')].find(y => y.readyState && getComputedStyle(y).visibility === 'visible'); if (!v) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (pas) v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + pas)); else if (v.paused) v.play().catch(() => {}); else v.pause();
  }, true);
  // « flux » : adresse d'une vidéo lue directement sur Drive, sans la télécharger en entier
  CF.corpsApercu = async (x, f, garder, flux) => {
    if (!garder) CF.liberer();
    const lien = b => { const u = URL.createObjectURL(b); if (garder) garder(u); else url = u; return u; };
    const e = CF.ext(x.nom);
    if (flux) return video(flux);
    if (f || !CF.MODE_DEMO) {
      if (!f && CF.VIDEOS.includes(e) && x.taille >= VIDEO_MAX) return message(x, 'Vidéo trop lourde pour le site', 'Ouvre-la dans l\'application, où elle se lit sans être téléchargée, ou exporte-la.');
      if (!f) return vide(x);
      if (CF.VIDEOS.includes(e)) return video(lien(f));
      if (e === 'pdf') { const url = lien(new Blob([f], { type: 'application/pdf' })); if (CF.SANS_PDF) return `<div class="sans-apercu">${CF.fichier(x.nom)}<h2>${esc(x.nom)}</h2><a class="btn plein" href="${url}" target="_blank">Ouvrir le PDF</a></div>`; return `<iframe title="${esc(x.nom)}" src="${url}#navpanes=0&view=FitH"></iframe>`; }
      if (IMAGES.includes(e)) { const url = lien(e === 'svg' ? new Blob([f], { type: 'image/svg+xml' }) : f); return `<img class="photo" alt="${esc(x.nom)}" src="${url}">`; }
      if (TEXTES.includes(e) && x.taille < 2e6) { const t = await f.text(); return e === 'py' ? code(t) : `<pre class="code">${esc(t)}</pre>`; }
      return vide(x);
    }
    if (e === 'py') return code(/dicho/.test(x.nom) ? DICHO : PY);
    if (IMAGES.includes(e)) return IMG;
    if (['pdf', 'lhe', 'docx'].includes(e)) return `<article class="page"><h2>${esc(x.nom.replace(/\.\w+$/, ''))}</h2><p class="sous">PCSI · ${esc((CF.stock.chemin(x.id)[0] || {}).nom || '')}</p>${PAGES[matiere(x)] || TEXTE}</article>`;
    return vide(x);
  };
})();
