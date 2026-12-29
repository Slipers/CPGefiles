/* Fusion de deux sauvegardes (cet appareil + compte en ligne) sans rien perdre :
   - ensembles et dossiers réunis ; pour un même ensemble, le contenu le plus
     récemment modifié gagne, mais la progression est fusionnée carte par carte ;
   - suppressions propagées grâce aux « pierres tombales » (deleted) ;
   - deux copies identiques d'un même ensemble (ex. exemples créés sur deux
     appareils) sont réunies en une seule ;
   - activité (série de jours) : maximum jour par jour ;
   - réglages : seuls les réglages « personnels » se synchronisent, ceux propres
     à l'appareil (thème, sons, voix) restent locaux. */
(function (root) {
  const SYNCED_SETTINGS = ['name', 'dailyGoal', 'ignoreAccents', 'modes'];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

  function norm(d) {
    d = d && typeof d === 'object' ? d : {};
    return {
      sets: Array.isArray(d.sets) ? d.sets.filter((s) => s && s.id && Array.isArray(s.cards)) : [],
      folders: Array.isArray(d.folders) ? d.folders.filter((f) => f && f.id) : [],
      settings: d.settings && typeof d.settings === 'object' ? d.settings : {},
      activity: d.activity && typeof d.activity === 'object' ? d.activity : {},
      deleted: { sets: (d.deleted && d.deleted.sets) || {}, folders: (d.deleted && d.deleted.folders) || {} },
    };
  }

  const signature = (s) => String(s.title || '').trim().toLowerCase() + '\u0001' +
    s.cards.map((c) => String(c.term || '').trim() + '\u0002' + String(c.def || '').trim()).join('\u0003');

  function newerProgress(a, b) {
    if (!a) return b;
    if (!b) return a;
    return num(b.t) > num(a.t) ? b : a;
  }

  function mergeBest(a, b) {
    a = a || {}; b = b || {};
    const out = Object.assign({}, a, b);
    const ma = Array.isArray(a.match) ? a.match : [], mb = Array.isArray(b.match) ? b.match : [];
    if (ma.length || mb.length) out.match = Array.from(new Set(ma.concat(mb))).sort((x, y) => x - y).slice(0, 5);
    if (a.gravity != null || b.gravity != null) out.gravity = Math.max(num(a.gravity), num(b.gravity));
    return out;
  }

  function mergeSet(l, r) {
    const winner = num(l.updatedAt) >= num(r.updatedAt) ? l : r;
    const other = winner === l ? r : l;
    const s = clone(winner);
    s.createdAt = Math.min(num(l.createdAt) || Infinity, num(r.createdAt) || Infinity);
    if (!isFinite(s.createdAt)) s.createdAt = num(winner.createdAt);
    s.lastStudied = Math.max(num(l.lastStudied), num(r.lastStudied));
    s.best = mergeBest(l.best, r.best);
    if (!(l.seed && r.seed)) delete s.seed;
    s.progress = s.progress && typeof s.progress === 'object' ? s.progress : {};
    // Les cartes de l'autre copie : même identifiant, sinon même position et même contenu
    const ids = new Set(s.cards.map((c) => c.id));
    (other.cards || []).forEach((c, i) => {
      let target = null;
      if (ids.has(c.id)) target = c.id;
      else if (s.cards[i] && s.cards[i].term === c.term && s.cards[i].def === c.def) target = s.cards[i].id;
      const p = other.progress && other.progress[c.id];
      if (target && p) s.progress[target] = newerProgress(s.progress[target], p);
    });
    Object.keys(s.progress).forEach((k) => { if (!ids.has(k)) delete s.progress[k]; });
    return s;
  }

  function merge(local, remote) {
    const L = norm(local), R = norm(remote);
    const now = Date.now();
    const out = { version: 1, seeded: true, sets: [], folders: [], settings: {}, activity: {}, deleted: { sets: {}, folders: {} } };

    [L, R].forEach((d) => {
      ['sets', 'folders'].forEach((k) => Object.keys(d.deleted[k]).forEach((id) => {
        out.deleted[k][id] = Math.max(num(out.deleted[k][id]), num(d.deleted[k][id]));
      }));
    });

    /* Ensembles */
    const entries = new Map();
    R.sets.forEach((s) => entries.set(s.id, { r: s }));
    L.sets.forEach((s) => { const e = entries.get(s.id) || {}; e.l = s; entries.set(s.id, e); });
    const remoteOnly = new Map();
    entries.forEach((e, id) => { if (e.r && !e.l) { const k = signature(e.r); if (!remoteOnly.has(k)) remoteOnly.set(k, id); } });
    const remap = {};
    Array.from(entries.entries()).forEach(([id, e]) => {
      if (!e.l || e.r) return;
      const k = signature(e.l);
      const rid = remoteOnly.get(k);
      if (!rid) return;
      remoteOnly.delete(k);
      // Même contenu : on reprend les identifiants de la copie en ligne (cartes alignées par position)
      const r = entries.get(rid).r;
      const l2 = clone(e.l);
      l2.id = rid;
      const prog = {};
      l2.cards.forEach((c, i) => {
        const nid = r.cards[i].id;
        if (l2.progress && l2.progress[c.id]) prog[nid] = l2.progress[c.id];
        c.id = nid;
      });
      l2.progress = prog;
      entries.get(rid).l = l2;
      entries.delete(id);
      remap[id] = rid;
      out.deleted.sets[id] = Math.max(num(out.deleted.sets[id]), now);
    });
    entries.forEach((e) => {
      const s = e.l && e.r ? mergeSet(e.l, e.r) : clone(e.l || e.r);
      const tomb = num(out.deleted.sets[s.id]);
      if (tomb && tomb >= num(s.updatedAt)) return;
      if (tomb) delete out.deleted.sets[s.id];
      out.sets.push(s);
    });
    const alive = new Set(out.sets.map((s) => s.id));

    /* Dossiers */
    const fmap = new Map();
    R.folders.concat(L.folders).forEach((f) => {
      const cur = fmap.get(f.id);
      const t = num(f.updatedAt) || num(f.createdAt);
      if (!cur || t > (num(cur.updatedAt) || num(cur.createdAt))) fmap.set(f.id, f);
    });
    fmap.forEach((f) => {
      const tomb = num(out.deleted.folders[f.id]);
      if (tomb && tomb >= (num(f.updatedAt) || num(f.createdAt))) return;
      const c = clone(f);
      c.setIds = Array.from(new Set((c.setIds || []).map((id) => remap[id] || id))).filter((id) => alive.has(id));
      out.folders.push(c);
    });

    /* Activité */
    [L, R].forEach((d) => Object.keys(d.activity).forEach((day) => {
      out.activity[day] = Math.max(num(out.activity[day]), num(d.activity[day]));
    }));

    /* Réglages */
    out.settings = clone(L.settings);
    if (num(R.settings._at) > num(L.settings._at)) {
      SYNCED_SETTINGS.forEach((k) => { if (R.settings[k] !== undefined) out.settings[k] = clone(R.settings[k]); });
      out.settings._at = num(R.settings._at);
    }
    return out;
  }

  /* Ce qui part en ligne : sans les réglages propres à l'appareil */
  function forCloud(d) {
    const c = clone(d);
    delete c.owner;
    const st = {};
    SYNCED_SETTINGS.concat(['_at']).forEach((k) => { if (c.settings && c.settings[k] !== undefined) st[k] = c.settings[k]; });
    c.settings = st;
    return c;
  }

  /* JSON à clés triées, pour comparer deux sauvegardes */
  function canonical(v) {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }

  const api = { merge, forCloud, canonical, signature, SYNCED_SETTINGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sync = api;
})(typeof window !== 'undefined' ? window : globalThis);
