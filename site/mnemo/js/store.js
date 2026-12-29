/* Stockage local : ensembles, dossiers, progression, réglages, série de jours. */
(function () {
  const KEY = 'mnemo:data:v1';
  let data = null;
  let persistent = true;
  let memoryOnlyWarned = false;

  const LANGS = [
    ['en-US', 'Anglais (US)'], ['en-GB', 'Anglais (UK)'], ['fr-FR', 'Français'], ['es-ES', 'Espagnol'], ['de-DE', 'Allemand'],
    ['it-IT', 'Italien'], ['pt-PT', 'Portugais'], ['pt-BR', 'Portugais (Brésil)'], ['nl-NL', 'Néerlandais'], ['sv-SE', 'Suédois'],
    ['pl-PL', 'Polonais'], ['ru-RU', 'Russe'], ['tr-TR', 'Turc'], ['ar-SA', 'Arabe'], ['zh-CN', 'Chinois'], ['ja-JP', 'Japonais'],
    ['ko-KR', 'Coréen'], ['el-GR', 'Grec'], ['ro-RO', 'Roumain'], ['cs-CZ', 'Tchèque'], ['hi-IN', 'Hindi'], ['la', 'Latin (sans voix)'],
  ];

  const DEFAULT_SETTINGS = {
    theme: 'system',
    sound: true,
    volume: 0.7,
    ttsRate: 0.95,
    voices: {},
    ignoreAccents: false,
    dailyGoal: 30,
    name: '',
    modes: {},
  };

  function defaults() {
    return { version: 1, sets: [], folders: [], settings: Object.assign({}, DEFAULT_SETTINGS), activity: {}, deleted: { sets: {}, folders: {} }, seeded: false };
  }
  /* Date fixe des ensembles d'exemple : une suppression faite sur un autre appareil reste plus récente */
  const SEED_TIME = Date.UTC(2026, 10, 28);
  const SYNCED = ['name', 'dailyGoal', 'ignoreAccents', 'modes'];
  const saveListeners = [];

  function card(term, def) { return { id: U.uid(), term, def, starred: false }; }

  const SAMPLES = [
    {
      title: 'Anglais — Vocabulaire de base',
      description: 'Les mots du quotidien pour bien démarrer.',
      termLang: 'en-US', defLang: 'fr-FR',
      cards: [
        ['hello', 'bonjour'], ['goodbye', 'au revoir'], ['please', "s'il vous plaît"], ['thank you', 'merci'],
        ['house', 'la maison'], ['dog', 'le chien'], ['cat', 'le chat'], ['apple', 'la pomme'], ['water', "l'eau"],
        ['book', 'le livre'], ['friend', "l'ami / l'amie"], ['school', "l'école"], ['car', 'la voiture'], ['tree', "l'arbre"],
        ['sun', 'le soleil'], ['moon', 'la lune'], ['to eat', 'manger'], ['to drink', 'boire'], ['to sleep', 'dormir'],
        ['beautiful', 'beau / belle'], ['quickly', 'rapidement'], ['always', 'toujours'], ['never', 'jamais'], ['tomorrow', 'demain'],
      ],
    },
    {
      title: 'Anglais — Verbes irréguliers',
      description: 'Base verbale, prétérit et participe passé.',
      termLang: 'en-US', defLang: 'fr-FR',
      cards: [
        ['be — was/were — been', 'être'], ['have — had — had', 'avoir'], ['go — went — gone', 'aller'], ['do — did — done', 'faire'],
        ['see — saw — seen', 'voir'], ['take — took — taken', 'prendre'], ['give — gave — given', 'donner'], ['know — knew — known', 'savoir, connaître'],
        ['write — wrote — written', 'écrire'], ['speak — spoke — spoken', 'parler'], ['buy — bought — bought', 'acheter'], ['think — thought — thought', 'penser'],
        ['begin — began — begun', 'commencer'], ['choose — chose — chosen', 'choisir'], ['forget — forgot — forgotten', 'oublier'], ['understand — understood — understood', 'comprendre'],
      ],
    },
    {
      title: 'Espagnol — La nourriture',
      description: 'Au marché et au restaurant.',
      termLang: 'es-ES', defLang: 'fr-FR',
      cards: [
        ['el pan', 'le pain'], ['la manzana', 'la pomme'], ['el queso', 'le fromage'], ['la leche', 'le lait'], ['el pollo', 'le poulet'],
        ['el pescado', 'le poisson'], ['la naranja', "l'orange"], ['el arroz', 'le riz'], ['la cebolla', "l'oignon"], ['el huevo', "l'œuf"],
        ['la fresa', 'la fraise'], ['el azúcar', 'le sucre'], ['la cuenta, por favor', "l'addition, s'il vous plaît"], ['tengo hambre', "j'ai faim"],
      ],
    },
    {
      title: 'Allemand — Les nombres',
      description: 'De 1 à 20, puis les dizaines.',
      termLang: 'de-DE', defLang: 'fr-FR',
      cards: [
        ['eins', 'un'], ['zwei', 'deux'], ['drei', 'trois'], ['vier', 'quatre'], ['fünf', 'cinq'], ['sechs', 'six'], ['sieben', 'sept'],
        ['acht', 'huit'], ['neun', 'neuf'], ['zehn', 'dix'], ['elf', 'onze'], ['zwölf', 'douze'], ['zwanzig', 'vingt'], ['dreißig', 'trente'],
        ['hundert', 'cent'], ['tausend', 'mille'],
      ],
    },
  ];

  function makeSet(o) {
    const now = Date.now();
    return {
      id: U.uid(),
      title: o.title || 'Sans titre',
      description: o.description || '',
      termLang: o.termLang || 'en-US',
      defLang: o.defLang || 'fr-FR',
      cards: (o.cards || []).map((c) => Array.isArray(c) ? card(c[0], c[1]) : Object.assign({ id: U.uid(), starred: false }, c, { id: c.id || U.uid() })),
      progress: o.progress || {},
      best: o.best || {},
      createdAt: o.createdAt || now,
      updatedAt: o.updatedAt || now,
      lastStudied: o.lastStudied || 0,
    };
  }

  /* Exemples aux identifiants fixes : identiques sur tous les appareils */
  function sampleSet(s, i, fixedIds) {
    const set = makeSet(s);
    if (fixedIds) {
      set.id = 'sample-' + i;
      set.cards.forEach((c, j) => { c.id = 'sample-' + i + '-' + j; });
    }
    set.createdAt = set.updatedAt = SEED_TIME - i * 60000;
    set.seed = true;
    return set;
  }
  function seed() {
    SAMPLES.forEach((s, i) => data.sets.push(sampleSet(s, i, true)));
    data.seeded = true;
  }

  function fix(d) {
    if (!d || !Array.isArray(d.sets)) d = defaults();
    d.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
    d.folders = Array.isArray(d.folders) ? d.folders : [];
    d.activity = d.activity || {};
    d.deleted = d.deleted || {};
    d.deleted.sets = d.deleted.sets || {};
    d.deleted.folders = d.deleted.folders || {};
    d.sets.forEach((s) => { s.progress = s.progress || {}; s.best = s.best || {}; });
    return d;
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { persistent = false; }
    try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
    data = fix(data);
    if (!data.seeded) { seed(); save(); }
  }

  function write() {
    if (!persistent) {
      if (!memoryOnlyWarned) { memoryOnlyWarned = true; setTimeout(() => U.toast("Ce navigateur bloque l'enregistrement local : tes données seront perdues en fermant la page.", 'bad'), 600); }
      return;
    }
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {
      U.toast("Espace de stockage plein. Retire des images ou exporte tes données.", 'bad');
    }
  }
  function save() {
    write();
    saveListeners.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
  }

  const Store = {
    LANGS,
    langName(code) { const l = LANGS.find((x) => x[0] === code); return l ? l[1] : code; },
    langShort(code) { return String(code || '').slice(0, 2).toUpperCase(); },
    load, save,

    /* ---- Ensembles ---- */
    sets() { return data.sets.slice(); },
    recent() { return data.sets.slice().sort((a, b) => Math.max(b.lastStudied, b.updatedAt) - Math.max(a.lastStudied, a.updatedAt)); },
    get(id) { return data.sets.find((s) => s.id === id) || null; },
    create(o) { const s = makeSet(o); data.sets.push(s); save(); return s; },
    update(id, patch) {
      const s = Store.get(id);
      if (!s) return null;
      Object.assign(s, patch, { updatedAt: Date.now() });
      if (patch.cards) {
        const ids = new Set(s.cards.map((c) => c.id));
        Object.keys(s.progress).forEach((k) => { if (!ids.has(k)) delete s.progress[k]; });
      }
      save();
      return s;
    },
    remove(id) {
      data.sets = data.sets.filter((s) => s.id !== id);
      data.deleted.sets[id] = Date.now();
      data.folders.forEach((f) => { if (f.setIds.includes(id)) { f.setIds = f.setIds.filter((x) => x !== id); f.updatedAt = Date.now(); } });
      save();
    },
    duplicate(id, opts) {
      const s = Store.get(id);
      if (!s) return null;
      const copy = makeSet({
        title: s.title + (opts && opts.swap ? ' (inversé)' : ' (copie)'),
        description: s.description,
        termLang: opts && opts.swap ? s.defLang : s.termLang,
        defLang: opts && opts.swap ? s.termLang : s.defLang,
        cards: s.cards.map((c) => opts && opts.swap ? { term: c.def, def: c.term, img: c.img } : { term: c.term, def: c.def, img: c.img }),
      });
      data.sets.push(copy);
      save();
      return copy;
    },
    touch(id) { const s = Store.get(id); if (s) { s.lastStudied = Date.now(); save(); } },
    toggleStar(setId, cardId) {
      const s = Store.get(setId);
      const c = s && s.cards.find((x) => x.id === cardId);
      if (!c) return false;
      c.starred = !c.starred;
      s.updatedAt = Date.now();
      save();
      return c.starred;
    },
    updateCard(setId, cardId, patch) {
      const s = Store.get(setId);
      const c = s && s.cards.find((x) => x.id === cardId);
      if (!c) return;
      Object.assign(c, patch);
      s.updatedAt = Date.now();
      save();
    },

    /* ---- Progression ----
       niveau 0 : jamais étudié · 1 : en apprentissage · 2 : familier (reconnu) · 3 : maîtrisé (rappelé par écrit) */
    level(set, cardId) { const p = set.progress[cardId]; return p ? p.l : 0; },
    setLevel(set, cardId, l) {
      const p = set.progress[cardId] || (set.progress[cardId] = { l: 0, c: 0, w: 0, t: 0 });
      p.l = l; p.t = Date.now();
    },
    record(set, cardId, correct, kind, opts) {
      const p = set.progress[cardId] || (set.progress[cardId] = { l: 0, c: 0, w: 0, t: 0 });
      if (correct) {
        p.c++;
        if (opts && opts.level != null) p.l = opts.level;
        else if (kind === 'written') p.l = p.l >= 2 ? 3 : 2;
        else p.l = Math.max(p.l, 2);
      } else {
        p.w++;
        p.l = 1;
      }
      p.t = Date.now();
      set.lastStudied = Date.now();
      Store.logActivity(1);
      save();
    },
    resetProgress(setId, cardIds) {
      const s = Store.get(setId);
      if (!s) return;
      if (cardIds) cardIds.forEach((id) => delete s.progress[id]); else s.progress = {};
      save();
    },
    stats(set) {
      const r = { notStudied: 0, learning: 0, mastered: 0, total: set.cards.length };
      set.cards.forEach((c) => {
        const l = Store.level(set, c.id);
        if (l === 0) r.notStudied++; else if (l === 3) r.mastered++; else r.learning++;
      });
      return r;
    },
    setBest(setId, key, value) {
      const s = Store.get(setId);
      if (!s) return;
      s.best = s.best || {};
      s.best[key] = value;
      save();
    },

    /* ---- Dossiers ---- */
    folders() { return data.folders.slice(); },
    folder(id) { return data.folders.find((f) => f.id === id) || null; },
    createFolder(name, description) { const f = { id: U.uid(), name, description: description || '', setIds: [], createdAt: Date.now(), updatedAt: Date.now() }; data.folders.push(f); save(); return f; },
    updateFolder(id, patch) { const f = Store.folder(id); if (f) { Object.assign(f, patch, { updatedAt: Date.now() }); save(); } return f; },
    removeFolder(id) { data.folders = data.folders.filter((f) => f.id !== id); data.deleted.folders[id] = Date.now(); save(); },
    toggleInFolder(folderId, setId) {
      const f = Store.folder(folderId);
      if (!f) return;
      if (f.setIds.includes(setId)) f.setIds = f.setIds.filter((x) => x !== setId); else f.setIds.push(setId);
      f.updatedAt = Date.now();
      save();
    },
    foldersOf(setId) { return data.folders.filter((f) => f.setIds.includes(setId)); },

    /* ---- Activité (série et objectif du jour) ---- */
    logActivity(n) {
      const k = U.dayKey();
      data.activity[k] = (data.activity[k] || 0) + (n || 1);
    },
    today() { return data.activity[U.dayKey()] || 0; },
    activityOn(d) { return data.activity[U.dayKey(d)] || 0; },
    streak() {
      const d = new Date();
      let n = 0;
      if (!Store.activityOn(d)) d.setDate(d.getDate() - 1);
      while (Store.activityOn(d) > 0) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
    totalAnswers() { return Object.values(data.activity).reduce((a, b) => a + b, 0); },

    /* ---- Réglages ---- */
    settings() { return data.settings; },
    set(key, value) { data.settings[key] = value; if (SYNCED.includes(key)) data.settings._at = Date.now(); save(); },
    modeOpts(mode, defs) {
      data.settings.modes[mode] = Object.assign({}, defs, data.settings.modes[mode] || {});
      return data.settings.modes[mode];
    },
    saveModeOpts(mode, opts) { data.settings.modes[mode] = opts; data.settings._at = Date.now(); save(); },

    /* ---- Sauvegarde complète ---- */
    exportAll() { return JSON.stringify({ app: 'mnemo', exportedAt: new Date().toISOString(), data }, null, 2); },
    importAll(json) {
      const parsed = JSON.parse(json);
      const d = parsed.data || parsed;
      if (!d || !Array.isArray(d.sets)) throw new Error('Fichier invalide');
      let added = 0;
      d.sets.forEach((s) => {
        if (Store.get(s.id)) s = Object.assign({}, s, { id: U.uid() });
        data.sets.push(makeSet(s));
        added++;
      });
      (d.folders || []).forEach((f) => { if (!Store.folder(f.id)) data.folders.push(f); });
      if (d.activity) Object.keys(d.activity).forEach((k) => { data.activity[k] = Math.max(data.activity[k] || 0, d.activity[k]); });
      save();
      return added;
    },
    restoreSamples() { SAMPLES.forEach((s, i) => data.sets.push(sampleSet(s, i, !Store.get('sample-' + i)))); save(); },
    /* Tout effacer : les suppressions sont aussi transmises au compte en ligne */
    wipe() {
      const now = Date.now();
      const deleted = data.deleted;
      data.sets.forEach((s) => { deleted.sets[s.id] = now; });
      data.folders.forEach((f) => { deleted.folders[f.id] = now; });
      const owner = data.owner;
      data = defaults();
      data.deleted = deleted;
      data.seeded = true;
      if (owner) data.owner = owner;
      save();
    },
    isPersistent() { return persistent; },

    /* ---- Synchronisation ---- */
    raw() { return data; },
    replace(d, opts) {
      const owner = opts && opts.owner !== undefined ? opts.owner : data.owner;
      const local = data.settings;
      data = fix(JSON.parse(JSON.stringify(d)));
      data.seeded = true;
      if (owner) data.owner = owner; else delete data.owner;
      ['theme', 'sound', 'volume', 'ttsRate', 'voices'].forEach((k) => { if (local[k] !== undefined) data.settings[k] = local[k]; });
      write();
    },
    /* Rien fait sur cet appareil : seulement les exemples intacts */
    isPristine() {
      return !Object.keys(data.activity).length && !data.folders.length && !Object.keys(data.deleted.sets).length &&
        data.sets.every((s) => s.seed && s.updatedAt <= SEED_TIME && !Object.keys(s.progress || {}).length && !s.lastStudied);
    },
    owner() { return data.owner || null; },
    setOwner(uid) { if (uid) data.owner = uid; else delete data.owner; write(); },
    onSave(fn) { saveListeners.push(fn); },
    resetDevice() { data = defaults(); seed(); write(); },
  };

  window.Store = Store;
})();
