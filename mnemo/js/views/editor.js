/* Création et modification d'un ensemble. */
(function () {
  const V = window.Views;
  const DRAFT = 'mnemo:draft';

  function readDraft() { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch (e) { return null; } }
  function writeDraft(d) { try { localStorage.setItem(DRAFT, JSON.stringify(d)); } catch (e) { /* */ } }
  function clearDraft() { try { localStorage.removeItem(DRAFT); } catch (e) { /* */ } }

  V.editor = function (main, setId) {
    const existing = setId ? Store.get(setId) : null;
    if (setId && !existing) return App.notFound(main);
    const blank = () => ({ id: U.uid(), term: '', def: '', img: null });
    let st, restored = false;
    if (existing) {
      st = { title: existing.title, description: existing.description, termLang: existing.termLang, defLang: existing.defLang,
        rows: existing.cards.map((c) => ({ id: c.id, term: c.term, def: c.def, img: c.img || null, starred: c.starred })) };
    } else {
      const d = readDraft();
      if (d && d.rows && d.rows.some((r) => r.term || r.def) ) { st = d; restored = true; }
      else {
        const last = Store.recent()[0];
        st = { title: '', description: '', termLang: last ? last.termLang : 'en-US', defLang: last ? last.defLang : 'fr-FR', rows: [blank(), blank(), blank(), blank(), blank()] };
      }
    }
    let dirty = false;
    const markDirty = () => { dirty = true; if (!existing) saveDraft(); };
    const saveDraft = U.debounce(() => writeDraft(st), 400);
    if (existing) App.setLeaveGuard(() => dirty);

    main.innerHTML = '<div class="page page-narrow editor">' +
      '<div class="editor-top"><h1>' + (existing ? 'Modifier l\'ensemble' : 'Créer un nouvel ensemble') + '</h1>' +
      (existing ? '<a class="btn" href="#/set/' + existing.id + '">Annuler</a>' : '') +
      '<button class="btn btn-primary" data-save>' + (existing ? 'Enregistrer' : 'Créer') + '</button></div>' +
      (restored ? '<div class="draft-note">' + Icon('info') + '<span style="flex:1">Ton brouillon a été restauré.</span><button class="btn btn-sm btn-ghost" data-discard>Effacer le brouillon</button></div>' : '') +
      '<input class="big-input" data-title placeholder="Saisis un titre, par exemple « Anglais — Chapitre 3 : les animaux »" value="' + U.esc(st.title) + '" maxlength="150">' +
      '<span class="big-label">Titre</span>' +
      '<textarea class="big-input desc-input" data-desc placeholder="Ajoute une description…" rows="2">' + U.esc(st.description) + '</textarea>' +
      '<span class="big-label">Description</span>' +
      '<div class="editor-tools">' +
      '<button class="btn btn-sm" data-import>' + Icon('upload') + 'Importer</button>' +
      '<div class="lang-pick"><span class="lbl">Terme</span>' + App.langSelect(st.termLang, 'data-tl') + '</div>' +
      '<button class="icon-btn outlined sm" data-swap-lang title="Échanger les langues">' + Icon('swap') + '</button>' +
      '<div class="lang-pick"><span class="lbl">Définition</span>' + App.langSelect(st.defLang, 'data-dl') + '</div>' +
      '<span class="spacer"></span>' +
      '<button class="btn btn-sm btn-ghost" data-flip-all title="Inverser termes et définitions">' + Icon('swap') + 'Inverser</button></div>' +
      '<div class="rows" data-rows></div>' +
      '<button class="add-row" data-add><span>+ Ajouter une carte</span></button>' +
      '<div class="editor-bottom"><button class="btn btn-lg btn-primary" data-save>' + (existing ? 'Enregistrer' : 'Créer') + '</button></div>' +
      '<p class="small muted" style="margin-top:14px;text-align:right"><kbd>Tab</kbd> dans la dernière définition ajoute une carte · <kbd>Ctrl</kbd> + <kbd>Entrée</kbd> pour enregistrer</p>' +
      '</div>';

    const rowsEl = main.querySelector('[data-rows]');
    const grow = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };

    function rowHtml(r, i) {
      return '<div class="ed-row" data-id="' + r.id + '">' +
        '<div class="ed-row-head"><span class="num">' + (i + 1) + '</span><span class="spacer"></span>' +
        '<span class="grip" data-grip title="Glisser pour déplacer">' + Icon('grip') + '</span>' +
        '<button class="icon-btn sm" data-del title="Supprimer la carte">' + Icon('trash') + '</button></div>' +
        '<div class="ed-row-body">' +
        '<div class="ed-field"><textarea rows="1" data-f="term" lang="' + st.termLang + '">' + U.esc(r.term) + '</textarea><label>Terme</label></div>' +
        '<div class="ed-field"><textarea rows="1" data-f="def" lang="' + st.defLang + '">' + U.esc(r.def) + '</textarea><label>Définition</label></div>' +
        '<button class="img-slot" data-img title="Ajouter une image">' + (r.img ? '<img src="' + r.img + '" alt=""><span class="rm" data-rmimg title="Retirer l\'image">' + Icon('x') + '</span>' : Icon('image') + '<span style="position:absolute;bottom:4px">Image</span>') + '</button>' +
        '</div></div>';
    }
    function renderRows(focusId, focusField) {
      rowsEl.innerHTML = st.rows.map(rowHtml).join('');
      rowsEl.querySelectorAll('textarea').forEach(grow);
      if (focusId) {
        const t = rowsEl.querySelector('[data-id="' + focusId + '"] [data-f="' + (focusField || 'term') + '"]');
        if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      }
    }
    const rowOf = (el) => { const r = el.closest('.ed-row'); return r ? st.rows.find((x) => x.id === r.getAttribute('data-id')) : null; };

    rowsEl.addEventListener('input', (e) => {
      const f = e.target.getAttribute('data-f');
      if (!f) return;
      const r = rowOf(e.target);
      r[f] = e.target.value;
      grow(e.target);
      e.target.closest('.ed-row').classList.remove('invalid');
      markDirty();
    });
    rowsEl.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.shiftKey && e.target.getAttribute('data-f') === 'def') {
        const r = rowOf(e.target);
        if (st.rows[st.rows.length - 1] === r) { e.preventDefault(); addRow(); }
      }
    });
    rowsEl.addEventListener('click', async (e) => {
      const r = rowOf(e.target);
      if (!r) return;
      if (e.target.closest('[data-rmimg]')) { e.stopPropagation(); r.img = null; markDirty(); renderRows(); return; }
      if (e.target.closest('[data-del]')) {
        if (st.rows.length <= 1) { r.term = r.def = ''; r.img = null; renderRows(); return; }
        const el = e.target.closest('.ed-row');
        el.style.opacity = '0'; el.style.transform = 'scale(.97)';
        setTimeout(() => { st.rows = st.rows.filter((x) => x !== r); markDirty(); renderRows(); }, 140);
        return;
      }
      if (e.target.closest('[data-img]')) {
        const f = await U.pickFile('image/*');
        if (!f) return;
        try { r.img = await U.resizeImage(f, 520); markDirty(); renderRows(); } catch (err) { U.toast('Image illisible', 'bad'); }
      }
    });

    /* Réorganisation par glisser-déposer */
    let dragId = null;
    rowsEl.addEventListener('mousedown', (e) => {
      const g = e.target.closest('[data-grip]');
      if (g) g.closest('.ed-row').setAttribute('draggable', 'true');
    });
    rowsEl.addEventListener('dragstart', (e) => {
      const row = e.target.closest('.ed-row'); if (!row) return;
      dragId = row.getAttribute('data-id');
      row.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* */ }
    });
    rowsEl.addEventListener('dragover', (e) => {
      if (!dragId) return;
      e.preventDefault();
      const row = e.target.closest('.ed-row');
      rowsEl.querySelectorAll('.drop-before,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
      if (!row || row.getAttribute('data-id') === dragId) return;
      const r = row.getBoundingClientRect();
      row.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
    });
    rowsEl.addEventListener('drop', (e) => {
      e.preventDefault();
      const row = rowsEl.querySelector('.drop-before, .drop-after');
      if (row && dragId) {
        const before = row.classList.contains('drop-before');
        const moving = st.rows.find((x) => x.id === dragId);
        st.rows = st.rows.filter((x) => x !== moving);
        let i = st.rows.findIndex((x) => x.id === row.getAttribute('data-id'));
        if (!before) i++;
        st.rows.splice(i, 0, moving);
        markDirty();
      }
      dragId = null;
      renderRows();
    });
    rowsEl.addEventListener('dragend', () => { dragId = null; rowsEl.querySelectorAll('.ed-row').forEach((x) => { x.classList.remove('dragging', 'drop-before', 'drop-after'); x.removeAttribute('draggable'); }); });

    function addRow() { const r = blank(); st.rows.push(r); markDirty(); renderRows(r.id, 'term'); }
    main.querySelector('[data-add]').addEventListener('click', addRow);

    main.querySelector('[data-title]').addEventListener('input', (e) => { st.title = e.target.value; markDirty(); });
    const desc = main.querySelector('[data-desc]');
    desc.addEventListener('input', (e) => { st.description = e.target.value; markDirty(); });
    const tl = main.querySelector('[data-tl]'), dl = main.querySelector('[data-dl]');
    tl.addEventListener('change', () => { st.termLang = tl.value; markDirty(); });
    dl.addEventListener('change', () => { st.defLang = dl.value; markDirty(); });
    main.querySelector('[data-swap-lang]').addEventListener('click', () => {
      [st.termLang, st.defLang] = [st.defLang, st.termLang];
      tl.value = st.termLang; dl.value = st.defLang; markDirty();
    });
    main.querySelector('[data-flip-all]').addEventListener('click', () => {
      st.rows.forEach((r) => { [r.term, r.def] = [r.def, r.term]; });
      [st.termLang, st.defLang] = [st.defLang, st.termLang];
      tl.value = st.termLang; dl.value = st.defLang;
      markDirty(); renderRows();
      U.toast('Termes et définitions inversés');
    });
    const disc = main.querySelector('[data-discard]');
    if (disc) disc.addEventListener('click', () => { clearDraft(); App.route(); });

    main.querySelector('[data-import]').addEventListener('click', () => importModal((cards) => {
      st.rows = st.rows.filter((r) => r.term.trim() || r.def.trim() || r.img);
      cards.forEach((c) => st.rows.push({ id: U.uid(), term: c.term, def: c.def, img: null }));
      if (!st.rows.length) st.rows.push(blank());
      markDirty(); renderRows();
      U.toast(U.plural(cards.length, 'carte importée', 'cartes importées'), 'ok');
    }));

    function save() {
      const title = st.title.trim();
      const rows = st.rows.filter((r) => r.term.trim() || r.def.trim() || r.img);
      if (!title) { U.toast('Ajoute un titre à ton ensemble', 'bad'); main.querySelector('[data-title]').focus(); return; }
      const bad = rows.filter((r) => !r.term.trim() || (!r.def.trim() && !r.img));
      if (bad.length) {
        bad.forEach((r) => { const el = rowsEl.querySelector('[data-id="' + r.id + '"]'); if (el) el.classList.add('invalid'); });
        const el = rowsEl.querySelector('.invalid');
        if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        U.toast('Complète le terme et la définition de chaque carte', 'bad');
        return;
      }
      if (rows.length < 2) { U.toast('Il faut au moins 2 cartes pour étudier', 'bad'); return; }
      const cards = rows.map((r) => ({ id: r.id, term: r.term.trim(), def: r.def.trim(), img: r.img || undefined, starred: !!r.starred }));
      let s;
      if (existing) s = Store.update(existing.id, { title, description: st.description.trim(), termLang: st.termLang, defLang: st.defLang, cards });
      else { s = Store.create({ title, description: st.description.trim(), termLang: st.termLang, defLang: st.defLang, cards }); clearDraft(); }
      dirty = false;
      Sound.play('round');
      U.toast(existing ? 'Modifications enregistrées' : 'Ensemble créé !', 'ok');
      App.go('/set/' + s.id);
    }
    main.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', save));
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key === 's')) { e.preventDefault(); save(); }
    }
    document.addEventListener('keydown', onKey);

    renderRows();
    setTimeout(() => grow(desc), 0);
    if (!existing && !st.title) main.querySelector('[data-title]').focus();
    return () => document.removeEventListener('keydown', onKey);
  };

  /* ---------------- Import depuis un texte ---------------- */
  function importModal(onDone) {
    const body = document.createElement('div');
    body.innerHTML = '<p class="muted small">Copie et colle tes données ici (depuis Word, Excel, Google Docs, etc.).</p>' +
      '<textarea class="textarea" style="width:100%;height:180px;margin-top:10px;font-size:15px" data-text autofocus placeholder="Mot 1\tDéfinition 1&#10;Mot 2\tDéfinition 2&#10;Mot 3\tDéfinition 3"></textarea>' +
      '<div class="row" style="margin-top:6px"><button class="btn btn-sm btn-ghost" data-file>' + Icon('upload') + 'Ouvrir un fichier (.txt, .csv)</button></div>' +
      '<span class="field-label">Entre le terme et la définition</span><div class="radio-line">' +
      '<label><input type="radio" name="its" value="\t" checked>Tabulation</label><label><input type="radio" name="its" value=",">Virgule</label>' +
      '<label><input type="radio" name="its" value=" - ">Tiret ( - )</label><label><input type="radio" name="its" value=" = ">Égal ( = )</label>' +
      '<label><input type="radio" name="its" value="custom">Autre <input class="input" data-its placeholder=":"></label></div>' +
      '<span class="field-label">Entre les cartes</span><div class="radio-line">' +
      '<label><input type="radio" name="irs" value="\n" checked>Nouvelle ligne</label><label><input type="radio" name="irs" value=";">Point-virgule</label>' +
      '<label><input type="radio" name="irs" value="custom">Autre <input class="input" data-irs placeholder="|"></label></div>' +
      '<span class="field-label" data-count>Aperçu</span><div class="import-preview" data-preview><p class="muted small" style="padding:12px">Rien à importer pour le moment.</p></div>';
    let parsed = [];
    let autoPicked = false;
    const ta = body.querySelector('[data-text]');
    function sep(name, custom) {
      const v = body.querySelector('input[name="' + name + '"]:checked').value;
      return v === 'custom' ? body.querySelector(custom).value : v;
    }
    function upd() {
      if (!autoPicked && ta.value.trim()) {
        autoPicked = true;
        const g = U.guessSeparator(ta.value);
        const radio = body.querySelector('input[name="its"][value="' + g.replace(/"/g, '\\"') + '"]');
        if (radio) radio.checked = true;
        else if (g) { body.querySelector('input[name="its"][value="custom"]').checked = true; body.querySelector('[data-its]').value = g; }
      }
      const ts = sep('its', '[data-its]') || '\t';
      const rs = sep('irs', '[data-irs]') || '\n';
      parsed = U.parseImport(ta.value, ts, rs);
      body.querySelector('[data-count]').textContent = 'Aperçu — ' + U.plural(parsed.length, 'carte');
      body.querySelector('[data-preview]').innerHTML = parsed.length ? '<table>' + parsed.slice(0, 100).map((c) => '<tr><td>' + U.esc(c.term) + '</td><td>' + (c.def ? U.esc(c.def) : '<span style="color:var(--bad)">définition manquante</span>') + '</td></tr>').join('') + '</table>' + (parsed.length > 100 ? '<p class="small muted" style="padding:8px 12px">… et ' + (parsed.length - 100) + ' autres</p>' : '') : '<p class="muted small" style="padding:12px">Rien à importer pour le moment.</p>';
    }
    body.addEventListener('input', upd);
    body.addEventListener('change', upd);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + '\t' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 1; upd(); }
    });
    body.querySelector('[data-file]').addEventListener('click', async () => {
      const f = await U.pickFile('.txt,.csv,.tsv');
      if (!f) return;
      ta.value = await U.readFile(f);
      autoPicked = false;
      upd();
    });
    U.modal({
      title: 'Importer tes données', body, wide: true,
      actions: [{ label: 'Annuler' }, { label: 'Importer', primary: true, onClick: () => {
        if (!parsed.length) { U.toast('Colle d\'abord du texte à importer', 'bad'); return false; }
        onDone(parsed);
      } }],
    });
  }
})();
