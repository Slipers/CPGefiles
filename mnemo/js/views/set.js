/* Page d'un ensemble : modes, aperçu des cartes, progression, liste des termes, actions. */
(function () {
  const V = window.Views;

  V.fcCardHtml = function (set, card, front) {
    const back = App.other(front);
    const face = (side, cls) => '<div class="fc-face ' + cls + '"><div class="fc-face-top"><span class="side-lbl">' + App.sideLabel(side) + '</span>' +
      App.speakBtn(set, side, card) + App.starBtn(card) + '</div>' +
      '<div class="fc-content ' + U.fontClass(App.sideText(card, side)) + '">' + App.sideHtml(card, side) + '</div></div>';
    return '<div class="fc-card">' + face(front, 'front') + face(back, 'back') + '</div>';
  };

  V.set = function (main, id) {
    const set = Store.get(id);
    if (!set) return App.notFound(main);
    let idx = 0, flipped = false;
    let filter = 'all', sort = 'original';
    let editingId = null;

    const folders = Store.foldersOf(set.id);
    main.innerHTML = '<div class="page">' +
      '<div class="set-head"><h1>' + U.esc(set.title) + '</h1>' +
      (set.description ? '<p class="desc">' + U.esc(set.description) + '</p>' : '') +
      '<div class="meta no-print"><span class="chip primary">' + U.plural(set.cards.length, 'terme') + '</span><span class="chip">' + Icon('globe') + U.esc(Store.langName(set.termLang)) + ' → ' + U.esc(Store.langName(set.defLang)) + '</span>' +
      folders.map((f) => '<a class="chip" href="#/folder/' + f.id + '">' + Icon('folder') + U.esc(f.name) + '</a>').join('') + '</div></div>' +
      '<div class="mode-grid no-print">' + App.MODES.map((m) => '<a class="mode-btn m-' + m.id + '" href="#/set/' + set.id + '/' + m.id + '"><span class="mode-ico">' + Icon(m.icon) + '</span><span>' + m.label + '<small>' + m.desc + '</small></span></a>').join('') + '</div>' +
      '<div class="preview no-print"><div class="fc-stage" data-stage></div>' +
      '<div class="preview-nav"><button class="nav-circle" data-prev aria-label="Précédente">' + Icon('arrowLeft') + '</button><span class="count" data-count></span><button class="nav-circle" data-next aria-label="Suivante">' + Icon('arrowRight') + '</button>' +
      '<div class="right"><button class="icon-btn" data-shuffle title="Mélanger">' + Icon('shuffle') + '</button><a class="icon-btn" href="#/set/' + set.id + '/flashcards" title="Plein écran">' + Icon('expand') + '</a></div></div></div>' +
      '<div class="author-row no-print"><span class="avatar">' + U.esc((Store.settings().name || 'M')[0].toUpperCase()) + '</span><div><div style="font-weight:600">' + U.esc(Store.settings().name || 'Toi') + '</div><div class="small muted">Créé ' + U.timeAgo(set.createdAt) + ' · modifié ' + U.timeAgo(set.updatedAt) + '</div></div>' +
      '<span class="spacer"></span><a class="btn btn-sm" href="#/set/' + set.id + '/edit">' + Icon('edit') + 'Modifier</a><button class="btn btn-sm" data-share>' + Icon('share') + 'Partager</button>' +
      '<div class="dropdown"><button class="icon-btn outlined" data-more title="Plus d\'actions">' + Icon('more') + '</button></div></div>' +
      '<section class="section no-print"><div class="section-head"><h2>Ta progression</h2><span class="spacer"></span><button class="btn btn-sm btn-ghost" data-reset>' + Icon('refresh') + 'Réinitialiser</button></div><div class="buckets" data-buckets></div></section>' +
      '<section class="section"><div class="section-head"><h2>Termes de cet ensemble <span class="muted" data-terms-count></span></h2><span class="spacer"></span>' +
      '<div class="seg no-print" data-filter><button data-v="all" class="on">Tous</button><button data-v="starred">Favoris</button></div>' +
      '<select class="select no-print" data-sort style="height:36px"><option value="original">Ordre original</option><option value="alpha">Alphabétique</option><option value="level">Niveau de maîtrise</option></select></div>' +
      '<div class="terms" data-terms></div>' +
      '<div class="row no-print" style="justify-content:center;margin-top:24px"><a class="btn btn-lg btn-primary" href="#/set/' + set.id + '/edit">Ajouter ou supprimer des termes</a></div></section></div>';
    hydrateIcons(main);

    const stage = main.querySelector('[data-stage]');
    let order = set.cards.slice();

    function renderPreview(dir) {
      if (!order.length) { stage.innerHTML = '<div class="empty">Aucune carte</div>'; return; }
      idx = (idx + order.length) % order.length;
      flipped = false;
      const c = order[idx];
      stage.innerHTML = '<div class="fc-motion ' + (dir ? 'enter-' + dir : '') + '">' + V.fcCardHtml(set, c, 'term') + '</div>';
      main.querySelector('[data-count]').textContent = (idx + 1) + ' / ' + order.length;
      const card = stage.querySelector('.fc-card');
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-speak]')) { e.stopPropagation(); const side = e.target.closest('[data-speak]').getAttribute('data-speak'); Speech.speak(App.sideText(c, side), App.sideLang(set, side)); return; }
        if (e.target.closest('[data-star]')) { e.stopPropagation(); App.toggleStarBtn(e.target.closest('[data-star]'), set, c); stage.querySelectorAll('[data-star]').forEach((b) => { b.classList.toggle('starred', c.starred); b.innerHTML = Icon(c.starred ? 'starFill' : 'star'); }); renderTerms(); return; }
        flip();
      });
    }
    function flip() {
      flipped = !flipped;
      stage.querySelector('.fc-card').classList.toggle('flipped', flipped);
      Sound.play('flip');
    }
    main.querySelector('[data-prev]').addEventListener('click', () => { idx--; renderPreview('prev'); });
    main.querySelector('[data-next]').addEventListener('click', () => { idx++; renderPreview('next'); });
    main.querySelector('[data-shuffle]').addEventListener('click', (e) => {
      const b = e.currentTarget;
      const on = !b.classList.contains('on');
      b.classList.toggle('on', on);
      order = on ? U.shuffle(set.cards) : set.cards.slice();
      idx = 0; renderPreview('next');
      U.toast(on ? 'Cartes mélangées' : 'Ordre original');
    });

    function renderBuckets() {
      const st = Store.stats(set);
      const b = [['notStudied', 'Pas encore étudiés', 'b-new'], ['learning', 'En cours d\'apprentissage', 'b-learning'], ['mastered', 'Maîtrisés', 'b-mastered']];
      main.querySelector('[data-buckets]').innerHTML = b.map((x) => '<button class="bucket ' + x[2] + (filter === x[0] ? ' active' : '') + '" data-bucket="' + x[0] + '"><span class="n">' + st[x[0]] + '</span><span class="t">' + x[1] + '</span></button>').join('');
      main.querySelectorAll('[data-bucket]').forEach((el) => el.addEventListener('click', () => {
        const v = el.getAttribute('data-bucket');
        filter = filter === v ? 'all' : v;
        main.querySelectorAll('[data-filter] button').forEach((x) => x.classList.toggle('on', x.getAttribute('data-v') === filter));
        renderBuckets(); renderTerms();
        main.querySelector('[data-terms]').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
    }

    const lvlName = ['Nouveau', 'En cours', 'Familier', 'Maîtrisé'];
    function renderTerms() {
      let list = set.cards.slice();
      if (filter === 'starred') list = list.filter((c) => c.starred);
      if (filter === 'notStudied') list = list.filter((c) => Store.level(set, c.id) === 0);
      if (filter === 'learning') list = list.filter((c) => { const l = Store.level(set, c.id); return l === 1 || l === 2; });
      if (filter === 'mastered') list = list.filter((c) => Store.level(set, c.id) === 3);
      if (sort === 'alpha') list.sort((a, b) => a.term.localeCompare(b.term, 'fr'));
      if (sort === 'level') list.sort((a, b) => Store.level(set, a.id) - Store.level(set, b.id));
      main.querySelector('[data-terms-count]').textContent = '(' + list.length + ')';
      const box = main.querySelector('[data-terms]');
      if (!list.length) { box.innerHTML = '<div class="empty">' + (filter === 'starred' ? 'Aucun favori. Clique sur l\'étoile d\'un terme pour l\'ajouter.' : 'Aucun terme dans cette catégorie.') + '</div>'; return; }
      box.innerHTML = list.map((c) => {
        const l = Store.level(set, c.id);
        if (c.id === editingId) {
          return '<div class="term-row editing" data-id="' + c.id + '"><div class="t"><textarea rows="1" data-e="term">' + U.esc(c.term) + '</textarea></div><div class="d"><textarea rows="1" data-e="def">' + U.esc(c.def) + '</textarea></div>' +
            '<div class="acts"><button class="icon-btn sm on" data-save title="Enregistrer">' + Icon('check') + '</button></div></div>';
        }
        return '<div class="term-row" data-id="' + c.id + '"><div class="t">' + U.esc(c.term) + '</div><div class="d"><span>' + U.esc(c.def) + '</span>' + (c.img ? '<img src="' + c.img + '" alt="">' : '') + '</div>' +
          '<div class="acts no-print"><span class="term-badge lvl-' + l + '" title="Niveau de maîtrise">' + lvlName[l] + '</span>' + App.starBtn(c) +
          (Speech.supported ? '<button class="icon-btn sm" data-say title="Écouter">' + Icon('volume') + '</button>' : '') +
          '<button class="icon-btn sm" data-edit title="Modifier">' + Icon('edit') + '</button></div></div>';
      }).join('');
      const ed = box.querySelector('.editing');
      if (ed) {
        const tas = ed.querySelectorAll('textarea');
        const grow = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
        tas.forEach((t) => { grow(t); t.addEventListener('input', () => grow(t)); t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(); } if (e.key === 'Escape') { editingId = null; renderTerms(); } }); });
        tas[0].focus();
      }
    }
    function saveEdit() {
      const ed = main.querySelector('.term-row.editing');
      if (!ed) return;
      const term = ed.querySelector('[data-e="term"]').value.trim();
      const def = ed.querySelector('[data-e="def"]').value.trim();
      if (term || def) Store.updateCard(set.id, editingId, { term, def });
      editingId = null;
      renderTerms(); renderPreview();
      U.toast('Terme enregistré', 'ok');
    }
    main.querySelector('[data-terms]').addEventListener('click', (e) => {
      const row = e.target.closest('.term-row'); if (!row) return;
      const c = set.cards.find((x) => x.id === row.getAttribute('data-id'));
      if (e.target.closest('[data-star]')) { App.toggleStarBtn(e.target.closest('[data-star]'), set, c); if (filter === 'starred') renderTerms(); renderPreview(); }
      else if (e.target.closest('[data-say]')) { Speech.speak(c.term, set.termLang).then(() => Speech.speak(c.def, set.defLang)); }
      else if (e.target.closest('[data-edit]')) { editingId = c.id; renderTerms(); }
      else if (e.target.closest('[data-save]')) saveEdit();
    });
    main.querySelector('[data-filter]').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      filter = b.getAttribute('data-v');
      main.querySelectorAll('[data-filter] button').forEach((x) => x.classList.toggle('on', x === b));
      renderBuckets(); renderTerms();
    });
    main.querySelector('[data-sort]').addEventListener('change', (e) => { sort = e.target.value; renderTerms(); });
    main.querySelector('[data-reset]').addEventListener('click', async () => {
      if (await U.confirm('Réinitialiser la progression ?', 'Tous les termes repasseront en « Pas encore étudiés ».', 'Réinitialiser')) {
        Store.resetProgress(set.id); renderBuckets(); renderTerms(); U.toast('Progression réinitialisée');
      }
    });
    main.querySelector('[data-share]').addEventListener('click', () => V.shareModal(set));
    main.querySelector('[data-more]').addEventListener('click', (e) => {
      e.stopPropagation();
      U.menu(e.currentTarget, [
        { icon: 'folder', label: 'Ajouter à un dossier', onClick: () => folderModal(set) },
        { icon: 'duplicate', label: 'Dupliquer', onClick: () => { const c = Store.duplicate(set.id); U.toast('Copie créée', 'ok'); App.go('/set/' + c.id); } },
        { icon: 'swap', label: 'Créer une copie inversée', onClick: () => { const c = Store.duplicate(set.id, { swap: true }); U.toast('Copie inversée créée', 'ok'); App.go('/set/' + c.id); } },
        { icon: 'download', label: 'Exporter', onClick: () => exportModal(set) },
        { icon: 'print', label: 'Imprimer', onClick: () => window.print() },
        '-',
        { icon: 'trash', label: 'Supprimer l\'ensemble', danger: true, onClick: async () => {
          if (await U.confirm('Supprimer « ' + set.title + ' » ?', 'L\'ensemble et ta progression seront supprimés définitivement.', 'Supprimer', true)) { Store.remove(set.id); U.toast('Ensemble supprimé'); App.go('/library'); }
        } },
      ], { right: true });
    });

    function onKey(e) {
      if (U.isTyping(e) || document.querySelector('.modal-back')) return;
      if (e.key === 'ArrowRight') { idx++; renderPreview('next'); }
      else if (e.key === 'ArrowLeft') { idx--; renderPreview('prev'); }
      else if (e.key === ' ' && document.activeElement === document.body) { e.preventDefault(); flip(); }
    }
    document.addEventListener('keydown', onKey);

    renderPreview(); renderBuckets(); renderTerms();
    return () => document.removeEventListener('keydown', onKey);
  };

  /* ---------------- Partage ---------------- */
  V.shareModal = async function (set) {
    const payload = await U.packShare({ t: set.title, d: set.description, tl: set.termLang, dl: set.defLang, c: set.cards.map((c) => [c.term, c.def]) });
    // Dans l'application CPGefiles, la page est un fichier local : le lien mène à la version en ligne
    const url = (location.protocol === 'file:' ? 'https://slipers.github.io/CPGefiles/mnemo/' : location.href.split('#')[0]) + '#/shared/' + payload;
    const local = false;
    const hasImg = set.cards.some((c) => c.img);
    U.modal({
      title: 'Partager cet ensemble',
      body: '<p class="muted">Toute personne qui ouvre ce lien pourra ajouter une copie de l\'ensemble à sa bibliothèque. Le lien contient tout l\'ensemble : aucun compte ni serveur n\'est nécessaire.</p>' +
        '<div class="row" style="margin-top:16px;flex-wrap:nowrap"><input class="input" style="flex:1;min-width:0" readonly value="' + U.esc(url) + '" data-url><button class="btn btn-primary" data-copy>' + Icon('copy') + 'Copier</button></div>' +
        (local ? '<p class="small" style="margin-top:12px;color:var(--warn)">L\'appli est ouverte depuis un fichier de ton ordinateur : ce lien ne fonctionnera que sur cet ordinateur. Pour partager avec d\'autres, mets l\'appli en ligne ou utilise « Exporter » puis « Importer ».</p>' : '') +
        (hasImg ? '<p class="small muted" style="margin-top:8px">Les images ne sont pas incluses dans le lien.</p>' : '') +
        '<p class="small muted" style="margin-top:8px">Longueur du lien : ' + url.length + ' caractères.</p>',
      onMount: (m) => {
        const inp = m.body.querySelector('[data-url]');
        inp.addEventListener('focus', () => inp.select());
        m.body.querySelector('[data-copy]').addEventListener('click', async () => { if (await U.copy(url)) U.toast('Lien copié', 'ok'); });
      },
    });
  };

  /* ---------------- Export ---------------- */
  function exportModal(set) {
    let ts = '\t', rs = '\n';
    const body = document.createElement('div');
    body.innerHTML = '<span class="field-label">Entre le terme et la définition</span><div class="radio-line" data-ts>' +
      '<label><input type="radio" name="ts" value="\t" checked>Tabulation</label><label><input type="radio" name="ts" value=",">Virgule</label><label><input type="radio" name="ts" value=" - ">Tiret</label>' +
      '<label><input type="radio" name="ts" value="custom">Autre <input class="input" data-ts-custom placeholder="ex. :"></label></div>' +
      '<span class="field-label">Entre les cartes</span><div class="radio-line" data-rs>' +
      '<label><input type="radio" name="rs" value="\n" checked>Nouvelle ligne</label><label><input type="radio" name="rs" value=";">Point-virgule</label>' +
      '<label><input type="radio" name="rs" value="custom">Autre <input class="input" data-rs-custom placeholder="ex. |"></label></div>' +
      '<textarea class="textarea" style="width:100%;margin-top:16px;height:200px;font-family:ui-monospace,Consolas,monospace;font-size:13px" readonly data-out></textarea>';
    const out = body.querySelector('[data-out]');
    function upd() {
      const tv = body.querySelector('input[name="ts"]:checked').value;
      const rv = body.querySelector('input[name="rs"]:checked').value;
      ts = tv === 'custom' ? body.querySelector('[data-ts-custom]').value : tv;
      rs = rv === 'custom' ? body.querySelector('[data-rs-custom]').value : rv;
      out.value = set.cards.map((c) => c.term + ts + c.def).join(rs);
    }
    body.addEventListener('input', upd);
    body.addEventListener('change', upd);
    upd();
    const csv = () => '﻿' + 'terme;définition\n' + set.cards.map((c) => [c.term, c.def].map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\n');
    const fname = set.title.replace(/[^\w\-àâçéèêëîïôûùüÿñæœ ]+/gi, '').trim() || 'ensemble';
    U.modal({
      title: 'Exporter', body, wide: true,
      actions: [
        { label: 'JSON (avec images)', onClick: () => { U.download(fname + '.json', JSON.stringify({ title: set.title, description: set.description, termLang: set.termLang, defLang: set.defLang, cards: set.cards.map((c) => ({ term: c.term, def: c.def, img: c.img, starred: c.starred })) }, null, 2), 'application/json'); return false; } },
        { label: 'CSV (tableur)', onClick: () => { U.download(fname + '.csv', csv(), 'text/csv;charset=utf-8'); return false; } },
        { label: 'Copier le texte', primary: true, onClick: () => { U.copy(out.value).then((ok) => ok && U.toast('Texte copié', 'ok')); return false; } },
      ],
    });
  }

  /* ---------------- Dossiers ---------------- */
  function folderModal(set) {
    const render = () => '<div class="stack">' + (Store.folders().length ? Store.folders().map((f) => '<label class="check"><input type="checkbox" value="' + f.id + '" ' + (f.setIds.includes(set.id) ? 'checked' : '') + '>' + Icon('folder') + U.esc(f.name) + '</label>').join('') : '<p class="muted">Tu n\'as pas encore de dossier.</p>') +
      '</div><button class="btn btn-sm btn-soft" style="margin-top:16px" data-new>' + Icon('plus') + 'Nouveau dossier</button>';
    U.modal({
      title: 'Ajouter à un dossier', body: render(),
      onMount: (m) => {
        const bind = () => {
          m.body.querySelectorAll('input[type=checkbox]').forEach((i) => i.addEventListener('change', () => Store.toggleInFolder(i.value, set.id)));
          m.body.querySelector('[data-new]').addEventListener('click', async () => {
            const name = await U.prompt('Nouveau dossier', '', 'Nom du dossier', 'Créer');
            if (name) { const f = Store.createFolder(name); Store.toggleInFolder(f.id, set.id); m.body.innerHTML = render(); bind(); }
          });
        };
        bind();
      },
      actions: [{ label: 'Terminé', primary: true, onClick: () => App.route() }],
    });
  }
})();
