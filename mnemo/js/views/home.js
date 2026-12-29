/* Accueil, bibliothèque, recherche, dossiers, réglages, ensemble partagé. */
(function () {
  const V = window.Views;

  V.tile = function (set) {
    const st = Store.stats(set);
    const m = st.total ? Math.round((st.mastered / st.total) * 100) : 0;
    const l = st.total ? Math.round((st.learning / st.total) * 100) : 0;
    return '<a class="set-tile" href="#/set/' + set.id + '">' +
      '<h3>' + U.esc(set.title) + '</h3>' +
      '<div class="meta"><span class="chip primary">' + U.plural(set.cards.length, 'terme') + '</span>' +
      '<span class="chip">' + Store.langShort(set.termLang) + ' → ' + Store.langShort(set.defLang) + '</span></div>' +
      '<div class="bottom"><div class="mini-bar" title="' + st.mastered + ' maîtrisés, ' + st.learning + ' en cours"><i class="m" style="width:' + m + '%"></i><i class="l" style="width:' + l + '%"></i></div>' +
      '<span class="small muted">' + (set.lastStudied ? U.timeAgo(set.lastStudied) : 'Pas encore étudié') + '</span></div></a>';
  };

  V.folderTile = function (f) {
    return '<a class="card folder-tile" href="#/folder/' + f.id + '"><span class="folder-ico">' + Icon('folder') + '</span><div><h3 style="font-size:16px;font-weight:600">' + U.esc(f.name) + '</h3><div class="small muted">' + U.plural(f.setIds.length, 'ensemble') + '</div></div></a>';
  };

  /* ---------------- Accueil ---------------- */
  V.home = function (main) {
    const sets = Store.recent();
    const s = Store.settings();
    const streak = Store.streak();
    const today = Store.today();
    const goal = s.dailyGoal || 30;
    const pct = Math.min(100, Math.round((today / goal) * 100));
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
    const letters = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    const hour = new Date().getHours();
    const hello = hour < 5 ? 'Bonsoir' : hour < 18 ? 'Bonjour' : 'Bonsoir';
    const inProgress = sets.filter((x) => { const st = Store.stats(x); return x.lastStudied && st.mastered < st.total; }).slice(0, 3);

    main.innerHTML = '<div class="page">' +
      '<section class="hero">' +
      '<div class="hero-main"><div class="hero-deco"><i></i><i></i><i></i></div>' +
      '<h1>' + hello + ((s.name || (Cloud.uid() && Cloud.pseudo())) ? ' ' + U.esc(s.name || Cloud.pseudo()) : '') + ' ! Prêt à réviser ?</h1>' +
      '<p>Crée tes propres cartes, puis entraîne-toi avec les cartes mémoire, le mode Apprendre, les tests et les jeux.</p>' +
      '<div class="row"><a class="btn btn-primary" href="#/create">' + Icon('plus') + 'Créer un ensemble</a>' +
      (sets[0] ? '<a class="btn" href="#/set/' + sets[0].id + '/learn">' + Icon('learn') + 'Reprendre</a>' : '') + '</div></div>' +
      '<div class="hero-side">' +
      '<div class="card streak-card ' + (streak ? '' : 'cold') + '"><div class="streak-flame">' + Icon('flame') + '</div><div style="flex:1">' +
      '<div class="streak-num">' + U.plural(streak, 'jour') + '</div><div class="small muted">' + (streak ? 'de série — continue comme ça !' : 'Réponds à une question pour lancer ta série') + '</div>' +
      '<div class="week-dots">' + days.map((d, i) => '<span class="' + (Store.activityOn(d) ? 'done ' : '') + (i === 6 ? 'today' : '') + '" title="' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }) + '">' + letters[d.getDay()] + '</span>').join('') + '</div></div></div>' +
      '<div class="card goal-card"><div class="goal-top"><div><b>Objectif du jour</b><div class="small muted">' + today + ' / ' + goal + ' réponses</div></div>' +
      '<button class="btn btn-sm btn-ghost" data-goal>' + Icon('target') + 'Modifier</button></div>' +
      '<div class="goal-bar"><i style="width:' + pct + '%"></i></div>' +
      (pct >= 100 ? '<div class="small" style="margin-top:8px;color:var(--ok-strong);font-weight:600">Objectif atteint, bravo ! 🎉</div>' : '') + '</div>' +
      '</div></section>' +

      (inProgress.length ? '<section class="section"><div class="section-head"><h2>Reprendre là où tu t\'es arrêté</h2></div><div class="grid">' +
        inProgress.map((x) => {
          const st = Store.stats(x);
          return '<a class="set-tile" href="#/set/' + x.id + '/learn"><h3>' + U.esc(x.title) + '</h3><div class="meta">' + st.mastered + ' / ' + st.total + ' maîtrisés</div>' +
            '<div class="bottom"><div class="mini-bar"><i class="m" style="width:' + (st.mastered / st.total * 100) + '%"></i><i class="l" style="width:' + (st.learning / st.total * 100) + '%"></i></div><span class="chip primary">' + Icon('learn') + 'Apprendre</span></div></a>';
        }).join('') + '</div></section>' : '') +

      '<section class="section"><div class="section-head"><h2>Récents</h2><span class="spacer"></span><a class="btn btn-sm btn-ghost" href="#/library">Tout voir ' + Icon('chevRight') + '</a></div>' +
      (sets.length ? '<div class="grid">' + sets.slice(0, 6).map(V.tile).join('') + '</div>' :
        '<div class="empty"><h3>Aucun ensemble pour le moment</h3><p>Crée ton premier ensemble ou ajoute les ensembles d\'exemple.</p><div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/create">Créer un ensemble</a><button class="btn" data-samples>Ajouter les exemples</button></div></div>') +
      '</section>' +
      (Store.folders().length ? '<section class="section"><div class="section-head"><h2>Tes dossiers</h2></div><div class="grid">' + Store.folders().map(V.folderTile).join('') + '</div></section>' : '') +
      '</div>';

    main.querySelector('[data-goal]').addEventListener('click', async () => {
      const v = await U.prompt('Objectif quotidien', String(goal), 'Nombre de réponses par jour', 'Enregistrer');
      const n = parseInt(v, 10);
      if (n > 0) { Store.set('dailyGoal', Math.min(1000, n)); App.route(); }
    });
    const sb = main.querySelector('[data-samples]');
    if (sb) sb.addEventListener('click', () => { Store.restoreSamples(); App.route(); });
  };

  /* ---------------- Bibliothèque ---------------- */
  V.library = function (main, query) {
    let tab = query.tab === 'folders' ? 'folders' : 'sets';
    let sort = 'recent', filter = '';
    main.innerHTML = '<div class="page"><h1 class="page-title" style="margin-bottom:18px">Ta bibliothèque</h1>' +
      '<div class="tabs"><button data-tab="sets">Ensembles</button><button data-tab="folders">Dossiers</button></div><div data-body></div></div>';
    const body = main.querySelector('[data-body]');

    function render() {
      main.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
      if (tab === 'sets') {
        let sets = Store.recent();
        if (filter) { const f = U.normalize(filter, { ignoreAccents: true }); sets = sets.filter((s) => U.normalize(s.title + ' ' + s.description, { ignoreAccents: true }).includes(f)); }
        if (sort === 'alpha') sets.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
        if (sort === 'size') sets.sort((a, b) => b.cards.length - a.cards.length);
        if (sort === 'created') sets.sort((a, b) => b.createdAt - a.createdAt);
        body.innerHTML = '<div class="toolbar"><select class="select" data-sort><option value="recent">Récents</option><option value="created">Date de création</option><option value="alpha">Alphabétique</option><option value="size">Nombre de termes</option></select>' +
          '<input class="input" style="flex:1;min-width:200px" placeholder="Filtrer par titre" data-filter value="' + U.esc(filter) + '">' +
          '<button class="btn" data-import-backup>' + Icon('upload') + 'Importer un fichier</button><a class="btn btn-primary" href="#/create">' + Icon('plus') + 'Nouvel ensemble</a></div>' +
          (sets.length ? '<div class="grid">' + sets.map(V.tile).join('') + '</div>' : '<div class="empty"><h3>' + (filter ? 'Aucun résultat' : 'Ta bibliothèque est vide') + '</h3><a class="btn btn-primary" href="#/create">Créer un ensemble</a></div>');
        body.querySelector('[data-sort]').value = sort;
        body.querySelector('[data-sort]').addEventListener('change', (e) => { sort = e.target.value; render(); });
        const fi = body.querySelector('[data-filter]');
        fi.addEventListener('input', U.debounce(() => { filter = fi.value; render(); const n = body.querySelector('[data-filter]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 200));
        body.querySelector('[data-import-backup]').addEventListener('click', importFile);
      } else {
        const folders = Store.folders();
        body.innerHTML = '<div class="toolbar"><span class="spacer"></span><button class="btn btn-primary" data-new-folder>' + Icon('plus') + 'Nouveau dossier</button></div>' +
          (folders.length ? '<div class="grid">' + folders.map(V.folderTile).join('') + '</div>' : '<div class="empty"><h3>Aucun dossier</h3><p>Les dossiers t\'aident à regrouper tes ensembles par matière ou par chapitre.</p></div>');
        body.querySelector('[data-new-folder]').addEventListener('click', async () => {
          const name = await U.prompt('Nouveau dossier', '', 'Ex. : Anglais — 3e', 'Créer');
          if (name) { const f = Store.createFolder(name); App.go('/folder/' + f.id); }
        });
      }
      hydrateIcons(body);
    }
    main.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.getAttribute('data-tab'); render(); }));
    render();
  };

  async function importFile() {
    const f = await U.pickFile('.json,.csv,.txt,.tsv');
    if (!f) return;
    const text = await U.readFile(f);
    if (/\.json$/i.test(f.name)) {
      try {
        const obj = JSON.parse(text);
        if (obj.data || obj.sets) { const n = Store.importAll(text); U.toast(U.plural(n, 'ensemble importé', 'ensembles importés'), 'ok'); App.route(); return; }
        if (obj.cards) { const s = Store.create(obj); U.toast('Ensemble importé', 'ok'); App.go('/set/' + s.id); return; }
        throw new Error();
      } catch (e) { U.toast('Fichier JSON non reconnu', 'bad'); }
      return;
    }
    const sep = U.guessSeparator(text);
    const cards = U.parseImport(text, sep, '\n').map((c) => [c.term, c.def]);
    if (!cards.length) { U.toast('Aucune carte trouvée dans ce fichier', 'bad'); return; }
    const s = Store.create({ title: f.name.replace(/\.[^.]+$/, ''), cards });
    U.toast(U.plural(cards.length, 'carte importée', 'cartes importées'), 'ok');
    App.go('/set/' + s.id);
  }
  V.importFile = importFile;

  /* ---------------- Recherche ---------------- */
  V.search = function (main, query) {
    const q = (query.q || '').trim();
    document.getElementById('topsearch-input').value = q;
    const nq = U.normalize(q, { ignoreAccents: true });
    const hl = (text) => {
      const t = String(text || '');
      if (!nq) return U.esc(t);
      const plain = U.stripAccents(t.toLowerCase());
      const i = plain.indexOf(nq);
      if (i < 0) return U.esc(t);
      return U.esc(t.slice(0, i)) + '<mark>' + U.esc(t.slice(i, i + nq.length)) + '</mark>' + U.esc(t.slice(i + nq.length));
    };
    const match = (t) => U.stripAccents(String(t || '').toLowerCase()).includes(nq);
    const sets = Store.recent().filter((s) => match(s.title) || match(s.description));
    const terms = [];
    Store.recent().forEach((s) => s.cards.forEach((c) => { if (match(c.term) || match(c.def)) terms.push({ s, c }); }));
    main.innerHTML = '<div class="page"><h1 class="page-title">Résultats pour « ' + U.esc(q) + ' »</h1>' +
      '<section class="section"><div class="section-head"><h2>Ensembles (' + sets.length + ')</h2></div>' +
      (sets.length ? '<div class="grid">' + sets.map(V.tile).join('') + '</div>' : '<p class="muted">Aucun ensemble ne correspond.</p>') + '</section>' +
      '<section class="section"><div class="section-head"><h2>Termes (' + terms.length + ')</h2></div>' +
      (terms.length ? '<div class="terms">' + terms.slice(0, 200).map((x) => '<a class="term-row" style="color:inherit;text-decoration:none" href="#/set/' + x.s.id + '"><div class="t">' + hl(x.c.term) + '</div><div class="d"><span>' + hl(x.c.def) + '</span><span class="chip">' + U.esc(x.s.title) + '</span></div><div></div></a>').join('') + '</div>' : '<p class="muted">Aucun terme ne correspond.</p>') +
      '</section></div>';
  };

  /* ---------------- Dossier ---------------- */
  V.folder = function (main, id) {
    const f = Store.folder(id);
    if (!f) return App.notFound(main);
    const sets = f.setIds.map((x) => Store.get(x)).filter(Boolean);
    main.innerHTML = '<div class="page"><div class="row" style="margin-bottom:6px"><a class="btn btn-sm btn-ghost" href="#/library?tab=folders">' + Icon('arrowLeft') + 'Dossiers</a></div>' +
      '<div class="row" style="align-items:flex-start"><span class="folder-ico" style="width:56px;height:56px">' + Icon('folder') + '</span><div style="flex:1"><h1 class="page-title">' + U.esc(f.name) + '</h1>' +
      '<p class="muted">' + U.plural(sets.length, 'ensemble') + (f.description ? ' · ' + U.esc(f.description) : '') + '</p></div>' +
      '<div class="dropdown"><button class="icon-btn outlined" data-more>' + Icon('more') + '</button></div></div>' +
      '<div class="toolbar" style="margin-top:22px"><button class="btn btn-primary" data-add>' + Icon('plus') + 'Ajouter des ensembles</button></div>' +
      (sets.length ? '<div class="grid">' + sets.map(V.tile).join('') + '</div>' : '<div class="empty"><h3>Ce dossier est vide</h3><p>Ajoute des ensembles pour les retrouver facilement.</p></div>') + '</div>';
    main.querySelector('[data-add]').addEventListener('click', () => {
      const all = Store.recent();
      const body = '<div class="stack" style="max-height:50vh;overflow:auto">' + (all.length ? all.map((s) => '<label class="check"><input type="checkbox" value="' + s.id + '" ' + (f.setIds.includes(s.id) ? 'checked' : '') + '>' + U.esc(s.title) + ' <span class="small muted">(' + s.cards.length + ')</span></label>').join('') : '<p class="muted">Aucun ensemble.</p>') + '</div>';
      U.modal({
        title: 'Ajouter au dossier', body,
        actions: [{ label: 'Enregistrer', primary: true, onClick: (m) => {
          const ids = U.$$('input:checked', m.body).map((i) => i.value);
          Store.updateFolder(f.id, { setIds: ids });
          App.route();
        } }],
      });
    });
    main.querySelector('[data-more]').addEventListener('click', (e) => {
      e.stopPropagation();
      U.menu(e.currentTarget, [
        { icon: 'edit', label: 'Renommer', onClick: async () => { const n = await U.prompt('Renommer le dossier', f.name, '', 'Enregistrer'); if (n) { Store.updateFolder(f.id, { name: n }); App.route(); } } },
        { icon: 'edit', label: 'Modifier la description', onClick: async () => { const n = await U.prompt('Description', f.description, '', 'Enregistrer'); if (n != null) { Store.updateFolder(f.id, { description: n }); App.route(); } } },
        '-',
        { icon: 'trash', label: 'Supprimer le dossier', danger: true, onClick: async () => { if (await U.confirm('Supprimer ce dossier ?', 'Les ensembles qu\'il contient ne seront pas supprimés.', 'Supprimer', true)) { Store.removeFolder(f.id); App.go('/library?tab=folders'); } } },
      ], { right: true });
    });
  };

  /* ---------------- Réglages ---------------- */
  V.settings = function (main) {
    const s = Store.settings();
    const usedLangs = Array.from(new Set(Store.sets().flatMap((x) => [x.termLang, x.defLang]))).filter((l) => l !== 'la');
    const voiceRows = Speech.supported ? usedLangs.map((l) => {
      const vs = Speech.voicesFor(l);
      return '<div class="opt-row"><div class="lbl">Voix — ' + U.esc(Store.langName(l)) + '</div><div class="row"><select class="select" data-voice="' + l + '" style="max-width:260px"><option value="">Automatique</option>' +
        vs.map((v) => '<option value="' + U.esc(v.voiceURI) + '" ' + (s.voices[l] === v.voiceURI ? 'selected' : '') + '>' + U.esc(v.name) + '</option>').join('') + '</select>' +
        '<button class="icon-btn outlined" data-test-voice="' + l + '" title="Tester">' + Icon('play') + '</button></div></div>';
    }).join('') : '<p class="muted" style="padding:12px 0">La synthèse vocale n\'est pas disponible dans ce navigateur.</p>';

    const logged = !!Cloud.uid();
    main.innerHTML = '<div class="page page-narrow"><h1 class="page-title" style="margin-bottom:22px">Réglages</h1>' +
      '<div class="card settings-sec"><h2>Compte et sauvegarde en ligne</h2><div class="opt-row"><div class="lbl">' +
      (logged ? 'Connecté : ' + U.esc(Cloud.pseudo()) + '<small>' + U.esc(Views.syncText(Cloud.state)) + '</small>' : 'Pas connecté<small>Connecte-toi avec ton compte LaTeX Home Edition pour retrouver ta progression partout</small>') +
      '</div><a class="btn btn-sm ' + (logged ? '' : 'btn-primary') + '" href="#/account">' + (logged ? 'Mon compte' : 'Se connecter') + '</a></div></div>' +
      '<div class="card settings-sec"><h2>Profil</h2><div class="opt-row"><div class="lbl">Ton prénom<small>Affiché sur l\'accueil</small></div><input class="input" data-name value="' + U.esc(s.name) + '" placeholder="Facultatif"></div>' +
      '<div class="opt-row"><div class="lbl">Objectif quotidien<small>Nombre de réponses par jour</small></div><input class="input" type="number" min="1" max="1000" style="width:100px" data-goal value="' + (s.dailyGoal || 30) + '"></div></div>' +
      '<div class="card settings-sec"><h2>Apparence</h2><div class="opt-row"><div class="lbl">Thème</div><div class="seg" data-theme-seg>' +
      [['light', 'Clair'], ['dark', 'Sombre'], ['system', 'Système']].map((t) => '<button data-v="' + t[0] + '" class="' + (s.theme === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div></div></div>' +
      '<div class="card settings-sec"><h2>Sons</h2><div class="opt-row"><div class="lbl">Effets sonores<small>Bonne réponse, erreur, jeux…</small></div><label class="switch"><input type="checkbox" data-sound ' + (s.sound ? 'checked' : '') + '><span></span></label></div>' +
      '<div class="opt-row"><div class="lbl">Volume</div><div class="row"><input type="range" min="0" max="1" step="0.05" data-volume value="' + s.volume + '"><button class="icon-btn outlined" data-test-sound title="Tester">' + Icon('play') + '</button></div></div></div>' +
      '<div class="card settings-sec"><h2>Voix (lecture des mots)</h2><div class="opt-row"><div class="lbl">Vitesse de lecture</div><input type="range" min="0.5" max="1.4" step="0.05" data-rate value="' + s.ttsRate + '"></div>' + voiceRows + '</div>' +
      '<div class="card settings-sec"><h2>Correction</h2><div class="opt-row"><div class="lbl">Ignorer les accents<small>« ecole » sera accepté pour « école » dans les réponses écrites</small></div><label class="switch"><input type="checkbox" data-accents ' + (s.ignoreAccents ? 'checked' : '') + '><span></span></label></div></div>' +
      '<div class="card settings-sec"><h2>Données</h2>' +
      (Store.isPersistent() ? '' : '<p style="color:var(--bad);padding:8px 0">⚠ Ce navigateur bloque l\'enregistrement local. Exporte tes données avant de fermer la page.</p>') +
      '<div class="opt-row"><div class="lbl">Sauvegarde complète<small>Tous tes ensembles, dossiers et ta progression</small></div><div class="row"><button class="btn btn-sm" data-export>' + Icon('download') + 'Exporter</button><button class="btn btn-sm" data-import>' + Icon('upload') + 'Importer</button></div></div>' +
      '<div class="opt-row"><div class="lbl">Ensembles d\'exemple</div><button class="btn btn-sm" data-samples>Ajouter</button></div>' +
      '<div class="opt-row"><div class="lbl">Tout effacer<small>' + (logged ? 'Supprime définitivement tous tes ensembles, ici ET dans ton compte en ligne' : 'Supprime définitivement toutes les données de ce navigateur') + '</small></div><button class="btn btn-sm btn-danger" data-wipe>' + Icon('trash') + 'Effacer</button></div></div>' +
      '<div class="card settings-sec"><h2>Raccourcis clavier</h2><div class="small" style="padding:6px 0 18px;line-height:2.1">' +
      '<kbd>/</kbd> rechercher · <kbd>Espace</kbd> retourner une carte · <kbd>←</kbd> <kbd>→</kbd> carte précédente / suivante · <kbd>1</kbd>–<kbd>4</kbd> choisir une réponse · <kbd>Entrée</kbd> valider / continuer · <kbd>Échap</kbd> quitter un mode</div></div>' +
      '</div>';

    main.querySelector('[data-name]').addEventListener('change', (e) => Store.set('name', e.target.value.trim()));
    main.querySelector('[data-goal]').addEventListener('change', (e) => { const n = parseInt(e.target.value, 10); if (n > 0) Store.set('dailyGoal', n); });
    main.querySelector('[data-theme-seg]').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      Store.set('theme', b.getAttribute('data-v')); App.applyTheme();
      main.querySelectorAll('[data-theme-seg] button').forEach((x) => x.classList.toggle('on', x === b));
    });
    main.querySelector('[data-sound]').addEventListener('change', (e) => { Store.set('sound', e.target.checked); App.updateTopButtons(); });
    main.querySelector('[data-volume]').addEventListener('change', (e) => { Store.set('volume', parseFloat(e.target.value)); Sound.play('correct'); });
    main.querySelector('[data-test-sound]').addEventListener('click', () => { Sound.play('correct'); setTimeout(() => Sound.play('wrong'), 600); setTimeout(() => Sound.play('win'), 1300); });
    main.querySelector('[data-rate]').addEventListener('change', (e) => { Store.set('ttsRate', parseFloat(e.target.value)); Speech.speak('Bonjour, voici la vitesse de lecture.', 'fr-FR'); });
    main.querySelectorAll('[data-voice]').forEach((sel) => sel.addEventListener('change', () => {
      const v = Object.assign({}, Store.settings().voices); v[sel.getAttribute('data-voice')] = sel.value; Store.set('voices', v);
    }));
    const samples = { en: 'Hello, how are you today?', fr: 'Bonjour, comment vas-tu ?', es: 'Hola, ¿qué tal?', de: 'Hallo, wie geht es dir?', it: 'Ciao, come stai?', pt: 'Olá, tudo bem?' };
    main.querySelectorAll('[data-test-voice]').forEach((b) => b.addEventListener('click', () => {
      const l = b.getAttribute('data-test-voice');
      Speech.speak(samples[l.slice(0, 2)] || 'Hello', l);
    }));
    main.querySelector('[data-accents]').addEventListener('change', (e) => Store.set('ignoreAccents', e.target.checked));
    main.querySelector('[data-export]').addEventListener('click', () => U.download('mnemo-sauvegarde-' + U.dayKey() + '.json', Store.exportAll(), 'application/json'));
    main.querySelector('[data-import]').addEventListener('click', importFile);
    main.querySelector('[data-samples]').addEventListener('click', () => { Store.restoreSamples(); U.toast('Ensembles d\'exemple ajoutés', 'ok'); });
    main.querySelector('[data-wipe]').addEventListener('click', async () => {
      if (await U.confirm('Tout effacer ?', 'Tous tes ensembles, dossiers et ta progression seront supprimés ' + (logged ? 'de ce navigateur et de ton compte en ligne (sur tous tes appareils)' : 'de ce navigateur') + '. Cette action est irréversible.', 'Tout effacer', true)) {
        Store.wipe(); U.toast('Données effacées'); App.go('/');
      }
    });
    if (Speech.supported && !Speech.voices().length) {
      const t = setTimeout(() => { if (Speech.voices().length && location.hash === '#/settings') App.route(); }, 900);
      return () => clearTimeout(t);
    }
  };

  /* ---------------- Ensemble partagé ---------------- */
  V.shared = function (main, payload) {
    main.innerHTML = '<div class="page page-narrow"><p class="muted">Chargement de l\'ensemble partagé…</p></div>';
    U.unpackShare(payload).then((o) => {
      const cards = (o.c || []).filter((c) => Array.isArray(c));
      main.innerHTML = '<div class="page page-narrow"><div class="card card-pad"><span class="chip primary">' + Icon('share') + 'Ensemble partagé</span>' +
        '<h1 class="page-title" style="margin-top:12px">' + U.esc(o.t || 'Sans titre') + '</h1>' + (o.d ? '<p class="muted" style="margin-top:6px">' + U.esc(o.d) + '</p>' : '') +
        '<p class="muted small" style="margin-top:8px">' + U.plural(cards.length, 'terme') + ' · ' + U.esc(Store.langName(o.tl || 'en-US')) + ' → ' + U.esc(Store.langName(o.dl || 'fr-FR')) + '</p>' +
        '<div class="row" style="margin-top:18px"><button class="btn btn-primary" data-add>' + Icon('plus') + 'Ajouter à ma bibliothèque</button></div></div>' +
        '<div class="terms" style="margin-top:20px">' + cards.map((c) => '<div class="term-row"><div class="t">' + U.esc(c[0]) + '</div><div class="d">' + U.esc(c[1]) + '</div><div></div></div>').join('') + '</div></div>';
      main.querySelector('[data-add]').addEventListener('click', () => {
        const s = Store.create({ title: o.t, description: o.d, termLang: o.tl, defLang: o.dl, cards: cards.map((c) => [c[0], c[1]]) });
        U.toast('Ensemble ajouté à ta bibliothèque', 'ok');
        App.go('/set/' + s.id);
      });
      hydrateIcons(main);
    }).catch(() => {
      main.innerHTML = '<div class="page page-narrow"><div class="empty"><h3>Lien invalide</h3><p>Ce lien de partage est incomplet ou abîmé.</p><a class="btn btn-primary" href="#/">Retour à l\'accueil</a></div></div>';
    });
  };
})();
