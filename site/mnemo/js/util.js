/* Outils communs : DOM, texte, correction des réponses, modales, toasts, confettis… */
(function () {
  const U = {};

  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.rand = (n) => Math.floor(Math.random() * n);
  U.pick = (arr) => arr[U.rand(arr.length)];
  U.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = U.rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  U.plural = (n, word, pluralWord) => n + ' ' + (n > 1 ? (pluralWord || word + 's') : word);
  U.debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(this, a), ms); }; };
  U.html = (str) => { const t = document.createElement('template'); t.innerHTML = str.trim(); return t.content.firstElementChild; };
  U.isTyping = (e) => {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  };
  U.fmtSec = (ms) => (Math.max(0, ms) / 1000).toFixed(1).replace('.', ',') + ' s';
  U.fmtClock = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  U.timeAgo = (ts) => {
    if (!ts) return 'jamais';
    const d = (Date.now() - ts) / 1000;
    if (d < 60) return "à l'instant";
    if (d < 3600) return 'il y a ' + Math.floor(d / 60) + ' min';
    if (d < 86400) return 'il y a ' + Math.floor(d / 3600) + ' h';
    const days = Math.floor(d / 86400);
    if (days === 1) return 'hier';
    if (days < 30) return 'il y a ' + days + ' jours';
    return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  U.dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  U.fontClass = (text) => { const n = String(text || '').length; return n > 220 ? 'xlong' : n > 70 ? 'long' : ''; };

  /* ---------- Correction des réponses ---------- */
  U.stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss');
  U.normalize = (s, opts) => {
    let t = String(s == null ? '' : s).toLowerCase().normalize('NFC');
    t = t.replace(/[’‘`´]/g, "'").replace(/[“”«»„]/g, '"').replace(/[‐-―]/g, '-');
    t = t.replace(/[.,!?;:¡¿"…]/g, ' ');
    t = t.replace(/\s+/g, ' ').trim();
    t = t.replace(/^'+|'+$/g, '').trim();
    if (opts && opts.ignoreAccents) t = U.stripAccents(t);
    return t;
  };
  U.variants = (answer) => {
    const out = new Set();
    const add = (v) => { v = String(v).replace(/\s+/g, ' ').trim(); if (v) out.add(v); };
    const base = String(answer || '');
    add(base);
    add(base.replace(/\([^)]*\)/g, ' '));
    add(base.replace(/[()]/g, ''));
    add(base.replace(/\[[^\]]*\]/g, ' '));
    base.split(/\s*[\/;|]\s*|\s*,\s+|\n+/).forEach((p) => { add(p); add(p.replace(/\([^)]*\)/g, ' ')); add(p.replace(/[()]/g, '')); });
    return Array.from(out);
  };
  U.lev = (a, b) => {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  };
  /* Renvoie { result: 'correct' | 'almost' | 'wrong', reason } */
  U.check = (input, answer, opts) => {
    opts = opts || {};
    const ni = U.normalize(input, opts);
    if (!ni) return { result: 'wrong', reason: 'empty' };
    const vars = U.variants(answer).map((v) => U.normalize(v, opts)).filter(Boolean);
    if (vars.includes(ni)) return { result: 'correct' };
    const na = U.stripAccents(ni);
    if (vars.some((v) => U.stripAccents(v) === na)) return { result: 'almost', reason: 'accents' };
    const art = (s) => s.replace(/^(?:l'|d'|(?:the|a|an|to|le|la|les|un|une|des|du|el|los|las|una|der|die|das|den|dem|ein|eine|il|lo|gli|uno|um|uma)\s+)/, '');
    if (vars.some((v) => art(U.stripAccents(v)) === art(na))) return { result: 'almost', reason: 'article' };
    let best = Infinity, len = 0;
    vars.forEach((v) => { const d = U.lev(na, U.stripAccents(v)); if (d < best) { best = d; len = v.length; } });
    const tol = len >= 9 ? 2 : len >= 4 ? 1 : 0;
    if (best <= tol) return { result: 'almost', reason: 'typo' };
    return { result: 'wrong' };
  };
  U.almostMsg = (r) => (r.reason === 'accents' ? 'Presque ! Attention aux accents.' : r.reason === 'article' ? 'Presque ! N\'oublie pas l\'article (le, la, the, to…).' : 'Presque ! Vérifie l\'orthographe.');
  /* Alignement lettre à lettre pour le mode Orthographe */
  U.diffChars = (typed, correct) => {
    const a = Array.from(typed), b = Array.from(correct);
    const A = a.map((c) => c.toLowerCase()), B = b.map((c) => c.toLowerCase());
    const n = a.length, m = b.length;
    const d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = 0; i <= n; i++) d[i][0] = i;
    for (let j = 0; j <= m; j++) d[0][j] = j;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
    }
    const ops = [];
    let i = n, j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)) {
        ops.unshift(A[i - 1] === B[j - 1] ? { t: 'same', c: b[j - 1] } : { t: 'sub', c: b[j - 1], y: a[i - 1] });
        i--; j--;
      } else if (j > 0 && d[i][j] === d[i][j - 1] + 1) { ops.unshift({ t: 'miss', c: b[j - 1] }); j--; }
      else { ops.unshift({ t: 'extra', c: a[i - 1] }); i--; }
    }
    return ops;
  };

  /* Caractères spéciaux proposés selon la langue de la réponse */
  U.accentsFor = (lang) => {
    const l = String(lang || '').slice(0, 2);
    const map = {
      fr: 'é è ê ë à â ç î ï ô û ù ü œ æ « »',
      es: 'á é í ó ú ñ ü ¿ ¡',
      de: 'ä ö ü ß Ä Ö Ü',
      it: 'à è é ì ò ù',
      pt: 'á â ã à ç é ê í ó ô õ ú',
      nl: 'é ë ï ö ü',
      sv: 'å ä ö',
      no: 'å æ ø',
      da: 'å æ ø',
      pl: 'ą ć ę ł ń ó ś ź ż',
      tr: 'ç ğ ı İ ö ş ü',
      ro: 'ă â î ș ț',
      cs: 'á č ď é ě í ň ó ř š ť ú ů ý ž',
    };
    return map[l] ? map[l].split(' ') : [];
  };

  /* ---------- Toasts ---------- */
  U.toast = (msg, type) => {
    const wrap = document.getElementById('toasts');
    if (!wrap) return;
    const ico = type === 'bad' ? 'info' : type === 'ok' ? 'check' : 'sparkle';
    const t = U.html('<div class="toast ' + (type || '') + '">' + Icon(ico) + '<span>' + U.esc(msg) + '</span></div>');
    wrap.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, 2600);
  };

  /* ---------- Modales ---------- */
  U.modal = (o) => {
    const back = U.html('<div class="modal-back" role="dialog" aria-modal="true"><div class="modal ' + (o.wide ? 'wide' : '') + '">' +
      '<div class="modal-head"><h2>' + U.esc(o.title || '') + '</h2><button class="icon-btn" data-close aria-label="Fermer">' + Icon('x') + '</button></div>' +
      '<div class="modal-body"></div><div class="modal-foot"></div></div></div>');
    const body = back.querySelector('.modal-body');
    const foot = back.querySelector('.modal-foot');
    if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
    (o.actions || []).forEach((a) => {
      const b = U.html('<button class="btn ' + (a.cls || (a.primary ? 'btn-primary' : '')) + '">' + U.esc(a.label) + '</button>');
      b.addEventListener('click', () => { const r = a.onClick ? a.onClick(api) : undefined; if (r !== false) api.close(); });
      foot.appendChild(b);
    });
    if (!(o.actions || []).length) foot.remove();
    const prevFocus = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); api.close(); }
    };
    const api = {
      el: back, body,
      close() {
        if (!back.isConnected) return;
        back.remove();
        document.removeEventListener('keydown', onKey, true);
        if (o.onClose) o.onClose();
        if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) { /* */ }
      },
    };
    back.addEventListener('mousedown', (e) => { if (e.target === back) api.close(); });
    back.querySelector('[data-close]').addEventListener('click', () => api.close());
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    hydrateIcons(back);
    if (o.onMount) o.onMount(api);
    const f = back.querySelector('[autofocus]') || back.querySelector('.modal-foot .btn-primary');
    if (f) setTimeout(() => f.focus(), 30);
    return api;
  };
  U.confirm = (title, text, okLabel, danger) => new Promise((resolve) => {
    let done = false;
    U.modal({
      title,
      body: '<p class="muted">' + U.esc(text || '') + '</p>',
      actions: [
        { label: 'Annuler', onClick: () => { done = true; resolve(false); } },
        { label: okLabel || 'Confirmer', cls: danger ? 'btn-primary btn-danger-solid' : 'btn-primary', onClick: () => { done = true; resolve(true); } },
      ],
      onClose: () => { if (!done) resolve(false); },
    });
  });
  U.prompt = (title, value, placeholder, okLabel) => new Promise((resolve) => {
    let done = false;
    U.modal({
      title,
      body: '<input class="input" style="width:100%" autofocus placeholder="' + U.esc(placeholder || '') + '" value="' + U.esc(value || '') + '">',
      actions: [
        { label: 'Annuler', onClick: () => { done = true; resolve(null); } },
        { label: okLabel || 'OK', primary: true, onClick: (m) => { done = true; resolve(m.body.querySelector('input').value.trim()); } },
      ],
      onMount: (m) => {
        const inp = m.body.querySelector('input');
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { done = true; resolve(inp.value.trim()); m.close(); } });
        setTimeout(() => inp.select(), 40);
      },
      onClose: () => { if (!done) resolve(null); },
    });
  });

  /* ---------- Menu déroulant ---------- */
  U.menu = (anchor, items, opts) => {
    U.closeMenus();
    const menu = document.createElement('div');
    menu.className = 'menu' + (opts && opts.right ? ' right' : '');
    items.forEach((it) => {
      if (it === '-') { menu.appendChild(U.html('<div class="sep"></div>')); return; }
      const b = U.html('<button class="' + (it.danger ? 'danger ' : '') + (it.current ? 'current' : '') + '">' + (it.html || ((it.icon ? Icon(it.icon) : '') + '<span>' + U.esc(it.label) + '</span>')) + '</button>');
      b.addEventListener('click', (e) => { e.stopPropagation(); U.closeMenus(); it.onClick && it.onClick(); });
      menu.appendChild(b);
    });
    const host = anchor.closest('.dropdown') || anchor.parentElement;
    host.style.position = host.style.position || 'relative';
    host.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    menu.style.top = (anchor.offsetTop + anchor.offsetHeight + 6) + 'px';
    if (!(opts && opts.right)) menu.style.left = anchor.offsetLeft + 'px';
    else menu.style.right = '0px';
    const mr = menu.getBoundingClientRect();
    if (mr.right > window.innerWidth - 8) { menu.style.left = 'auto'; menu.style.right = '0px'; }
    if (r.bottom + mr.height > window.innerHeight + window.scrollY && r.top > mr.height) {
      menu.style.top = 'auto'; menu.style.bottom = (anchor.offsetHeight + 6) + 'px';
    }
    setTimeout(() => document.addEventListener('click', U.closeMenus, { once: true }), 0);
    return menu;
  };
  U.closeMenus = () => U.$$('.menu').forEach((m) => m.remove());

  /* ---------- Graphiques simples ---------- */
  U.donut = (parts, size, label, sub) => {
    size = size || 130;
    const r = 15.915, total = parts.reduce((s, p) => s + p.value, 0) || 1;
    let off = 25;
    const segs = parts.map((p) => {
      const pct = (p.value / total) * 100;
      const s = '<circle cx="21" cy="21" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="5" stroke-dasharray="' + pct + ' ' + (100 - pct) + '" stroke-dashoffset="' + off + '" stroke-linecap="' + (pct > 0 && pct < 100 ? 'butt' : 'butt') + '"/>';
      off -= pct;
      return pct > 0 ? s : '';
    }).join('');
    return '<svg class="donut" viewBox="0 0 42 42" width="' + size + '" height="' + size + '"><circle cx="21" cy="21" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="5"/>' + segs +
      (label != null ? '<text x="21" y="' + (sub ? 21.5 : 23) + '" text-anchor="middle" font-size="' + (String(label).length > 4 ? 6.5 : 8) + '" font-weight="700" fill="var(--text)" font-family="inherit">' + U.esc(label) + '</text>' : '') +
      (sub ? '<text x="21" y="27.5" text-anchor="middle" font-size="3.6" fill="var(--text-2)" font-family="inherit">' + U.esc(sub) + '</text>' : '') + '</svg>';
  };

  /* ---------- Confettis ---------- */
  U.confetti = (amount) => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas');
    c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:300';
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    const colors = ['#6C47FF', '#FFC83D', '#16A874', '#FF8A3D', '#E5508F', '#2E7DF6'];
    const parts = Array.from({ length: amount || 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * innerWidth * .5, y: innerHeight * .35 + (Math.random() - .5) * 80,
      vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 4, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      r: Math.random() * 6, vr: (Math.random() - .5) * .35, col: U.pick(colors), shape: Math.random() < .3 ? 'c' : 'r',
    }));
    const start = performance.now();
    (function frame(t) {
      const el = t - start;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - el / 3200);
        ctx.fillStyle = p.col;
        if (p.shape === 'c') { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
        ctx.restore();
      });
      if (el < 3200) requestAnimationFrame(frame); else c.remove();
    })(start);
  };

  /* ---------- Fichiers ---------- */
  U.download = (name, content, type) => {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  U.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { /* */ }
      ta.remove();
      return ok;
    }
  };
  U.readFile = (file, asDataUrl) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    if (asDataUrl) r.readAsDataURL(file); else r.readAsText(file);
  });
  U.pickFile = (accept) => new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept || '';
    i.onchange = () => res(i.files[0] || null);
    i.click();
  });
  U.resizeImage = (file, max) => new Promise((res, rej) => {
    max = max || 520;
    U.readFile(file, true).then((url) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', .82));
      };
      img.onerror = rej;
      img.src = url;
    }, rej);
  });

  /* ---------- Encodage des liens de partage ---------- */
  const b64u = {
    enc(bytes) { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str); return Uint8Array.from(s, (c) => c.charCodeAt(0)); },
  };
  async function streamBytes(bytes, stream) {
    const s = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  U.packShare = async (obj) => {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) {
      try { return 'z' + b64u.enc(await streamBytes(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* */ }
    }
    return 'j' + b64u.enc(bytes);
  };
  U.unpackShare = async (str) => {
    const kind = str[0];
    let bytes = b64u.dec(str.slice(1));
    if (kind === 'z') bytes = await streamBytes(bytes, new DecompressionStream('deflate-raw'));
    return JSON.parse(new TextDecoder().decode(bytes));
  };

  /* ---------- Import texte (séparateurs) ---------- */
  U.parseImport = (text, termSep, rowSep) => {
    if (!text.trim()) return [];
    let rows;
    if (rowSep === '\n') rows = text.split(/\r?\n/);
    else rows = text.split(rowSep);
    const out = [];
    rows.forEach((r) => {
      if (!r.trim()) return;
      const idx = r.indexOf(termSep);
      let term, def;
      if (idx === -1) { term = r; def = ''; } else { term = r.slice(0, idx); def = r.slice(idx + termSep.length); }
      term = term.trim(); def = def.trim();
      if (term || def) out.push({ term, def });
    });
    return out;
  };
  U.guessSeparator = (text) => {
    if (/\t/.test(text)) return '\t';
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const score = (sep) => lines.filter((l) => l.includes(sep)).length;
    const cands = [' - ', ' = ', ' : ', ';', ','];
    let best = '\t', bs = 0;
    cands.forEach((c) => { const s = score(c); if (s > bs) { bs = s; best = c; } });
    return bs ? best : '\t';
  };

  window.U = U;
})();
