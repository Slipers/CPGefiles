/* Vraies vignettes : première page des PDF, images, début des fichiers texte.
   Faites sur l'appareil, à l'affichage, puis gardées pour les fois suivantes. */
(function () {
  const IMAGES = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'], TEXTES = ['txt', 'md', 'py', 'csv', 'tex', 'json', 'c', 'h', 'sql'];
  const MAX = 4e7, LARGE = 480, cache = new Map(), attente = [];
  let enCours = 0, moteur = null, oeil = null;
  const video = x => (CF.VIDEOS || []).includes(CF.ext(x.nom)), bureau = !!window.cpgeBureau;
  const cle = x => x.version || (x.fichier ? 'local' : '');
  const possible = x => !x.dossier && cle(x) && (!CF.MODE_DEMO || x.fichier) && x.taille > 0 && (x.taille < MAX || (bureau && video(x))) && (video(x) || CF.ext(x.nom) === 'pdf' || IMAGES.includes(CF.ext(x.nom)) || TEXTES.includes(CF.ext(x.nom)));

  const script = src => new Promise((ok, non) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => non(new Error(src)); document.head.append(s); });
  const pdf = () => moteur || (moteur = (async () => {
    await script('vendor/pdfjs/pdf.js'); await script('vendor/pdfjs/pdf.worker.js');
    const port = new Worker(URL.createObjectURL(new Blob([window.PDF_WORKER], { type: 'text/javascript' }))); window.PDF_WORKER = null;
    return { worker: new window.pdfjsLib.PDFWorker({ port }), ouvrir: window.pdfjsLib.getDocument };
  })().catch(e => { moteur = null; throw e; }));
  const versBlob = c => new Promise((ok, non) => c.toBlob(b => (b ? ok(b) : non(new Error('vignette'))), 'image/jpeg', .86));

  async function pagePdf(blob) {
    const m = await pdf(), t = m.ouvrir({ data: new Uint8Array(await blob.arrayBuffer()), worker: m.worker, isEvalSupported: false });
    try {
      const p = await (await t.promise).getPage(1), v = p.getViewport({ scale: LARGE / p.getViewport({ scale: 1 }).width });
      const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.min(1400, Math.round(v.height));
      const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await p.render({ canvasContext: g, viewport: v }).promise;
      // Page restée blanche (format d'image non géré) : l'illustration vaut mieux
      const d = g.getImageData(0, 0, c.width, c.height).data; let blanc = true;
      for (let i = 0; i < d.length && blanc; i += 28) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) blanc = false;
      if (blanc) throw new Error('page blanche');
      return { sorte: 'page', blob: await versBlob(c) };
    } finally { t.destroy().catch(() => {}); }
  }
  async function photo(blob) {
    const i = await createImageBitmap(blob, { resizeWidth: LARGE, resizeQuality: 'high' }), c = document.createElement('canvas');
    c.width = i.width; c.height = Math.min(1400, i.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0); i.close();
    return { sorte: 'photo', blob: await versBlob(c) };
  }
  // Une image prise un peu après le début, souvent noir
  function imageVideo(u) {
    const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; v.crossOrigin = 'anonymous';
    let fini; const fin = new Promise((ok, non) => {
      fini = setTimeout(() => non(new Error('vidéo trop lente')), 25e3);
      v.onerror = () => non(new Error('vidéo illisible'));
      v.onloadedmetadata = () => { if (!v.videoWidth) return non(new Error('vidéo illisible')); v.currentTime = Math.min(10, (Number.isFinite(v.duration) ? v.duration : 0) * .1); };
      v.onseeked = async () => {
        try {
          const c = document.createElement('canvas'); c.width = LARGE; c.height = Math.min(1400, Math.round(LARGE * v.videoHeight / v.videoWidth)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
          const s = Math.round(v.duration), d = n => String(n).padStart(2, '0');
          ok({ sorte: 'video', blob: await versBlob(c), texte: Number.isFinite(s) ? (s >= 3600 ? Math.floor(s / 3600) + ':' + d(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + d(s % 60) : '' });
        } catch (e) { non(e); }
      };
    });
    v.src = u;
    return fin.finally(() => { clearTimeout(fini); v.onerror = null; v.removeAttribute('src'); v.load(); });
  }
  async function vignetteVideo(x) {
    const flux = CF.flux && await CF.flux(x); if (flux) return imageVideo(flux);
    const u = URL.createObjectURL(await CF.stock.contenu(x)); try { return await imageVideo(u); } finally { URL.revokeObjectURL(u); }
  }
  async function creer(x) {
    const e = CF.ext(x.nom), v = cle(x), k = 'vignette:' + x.id;
    const g = CF.MODE_DEMO ? null : await CF.local.lire('divers', k).catch(() => null);
    if (g && g.version === v) return g;
    const b = video(x) ? null : await CF.stock.contenu(x);
    const r = Object.assign({ version: v }, video(x) ? await vignetteVideo(x) : e === 'pdf' ? await pagePdf(b) : IMAGES.includes(e) ? await photo(b) : { sorte: 'texte', texte: (await b.slice(0, 6000).text()).split('\n').slice(0, 16).map(t => t.slice(0, 80)).join('\n') });
    if (!CF.MODE_DEMO) CF.local.ecrire('divers', k, r).catch(() => {});
    return r;
  }

  function html(x) {
    const v = cache.get(x.id); if (!v || v.version !== cle(x) || v.echec) return '';
    if (v.sorte === 'video') return `<span class="vig vph vvid"><img alt="" src="${v.url}">${v.texte ? `<i>${CF.esc(v.texte)}</i>` : ''}${CF.fichier(x.nom)}</span>`;
    if (v.sorte === 'photo') return `<span class="vig vph"><img alt="" src="${v.url}">${CF.fichier(x.nom)}</span>`;
    return `<span class="vig vp"><span class="mini ${v.sorte === 'page' ? 'vraie' : 'texte'}">${v.sorte === 'page' ? `<img alt="" src="${v.url}">` : `<pre>${CF.esc(v.texte)}</pre>`}</span>${CF.fichier(x.nom)}</span>`;
  }
  const poser = (id, v) => { const a = cache.get(id); if (a && a.url) URL.revokeObjectURL(a.url); if (v.blob) v.url = URL.createObjectURL(v.blob); cache.set(id, v); };
  async function avancer() {
    if (enCours >= 2 || !attente.length) return;
    const id = attente.shift(), x = CF.stock.get(id); enCours++;
    try {
      if (x && document.querySelector(`[data-vig="${id}"]`) && !html(x)) {
        try { const v = await creer(x); poser(id, { version: v.version, sorte: v.sorte, texte: v.texte, blob: v.blob }); } catch (e) { if (navigator.onLine && !CF.stock.lecture) poser(id, { version: cle(x), echec: true }); }
      }
      const h = x && html(x);
      if (h) document.querySelectorAll(`[data-vig="${id}"]`).forEach(z => { z.outerHTML = h.replace('class="vig', 'class="neuve vig'); });
    } finally { enCours--; avancer(); }
  }
  CF.vignettes = {
    html, marque: x => { const v = cache.get(x.id); return possible(x) && !(v && v.echec && v.version === cle(x)) ? ` data-vig="${x.id}"` : ''; },
    // Seulement ce qui est visible à l'écran
    suivre(zones) {
      if (oeil) oeil.disconnect();
      attente.length = 0;
      oeil = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; oeil.unobserve(e.target); const id = e.target.dataset.vig; if (!attente.includes(id)) attente.push(id); avancer(); }), { rootMargin: '200px' });
      zones.forEach(z => oeil.observe(z));
    },
    oublier() { cache.forEach(v => { if (v.url) URL.revokeObjectURL(v.url); }); cache.clear(); attente.length = 0; },
  };
})();
