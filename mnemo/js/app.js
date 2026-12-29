/* Routeur, barre du haut, en-tête des modes d'étude et composants partagés. */
(function () {
  const MODES = [
    { id: 'flashcards', label: 'Cartes', icon: 'cards', desc: 'Retourne les cartes' },
    { id: 'learn', label: 'Apprendre', icon: 'learn', desc: 'Parcours adaptatif' },
    { id: 'write', label: 'Écrire', icon: 'write', desc: 'Tape les réponses' },
    { id: 'spell', label: 'Orthographe', icon: 'spell', desc: 'Écoute et écris' },
    { id: 'test', label: 'Test', icon: 'test', desc: 'Évalue-toi' },
    { id: 'match', label: 'Associer', icon: 'match', desc: 'Course contre la montre' },
    { id: 'gravity', label: 'Météores', icon: 'gravity', desc: 'Jeu de vitesse' },
  ];

  window.Views = window.Views || {};

  let cleanup = null;
  let leaveGuard = null;
  let lastHash = location.hash;

  const App = {
    MODES,
    mode(id) { return MODES.find((m) => m.id === id); },

    start() {
      Store.load();
      Cloud.readRedirect();
      App.applyTheme();
      hydrateIcons(document);
      App.updateTopButtons();
      Cloud.onChange(App.renderAccount);
      App.renderAccount();
      Cloud.init();
      document.getElementById('btn-theme').addEventListener('click', () => {
        const cur = document.documentElement.getAttribute('data-theme');
        Store.set('theme', cur === 'dark' ? 'light' : 'dark');
        App.applyTheme();
      });
      document.getElementById('btn-sound').addEventListener('click', () => {
        Store.set('sound', !Store.settings().sound);
        App.updateTopButtons();
        if (Store.settings().sound) Sound.play('select');
        U.toast(Store.settings().sound ? 'Sons activés' : 'Sons coupés');
      });
      const form = document.getElementById('topsearch');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = document.getElementById('topsearch-input').value.trim();
        if (q) App.go('/search?q=' + encodeURIComponent(q));
      });
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => App.applyTheme());
      document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
      document.addEventListener('keydown', (e) => {
        if (e.key === '/' && !U.isTyping(e) && !document.body.classList.contains('in-study') && !document.querySelector('.modal-back')) {
          e.preventDefault();
          document.getElementById('topsearch-input').focus();
        }
      });
      window.addEventListener('hashchange', App.route);
      window.addEventListener('beforeunload', (e) => {
        if (leaveGuard && leaveGuard()) { e.preventDefault(); e.returnValue = ''; }
      });
      // Dans CPGefiles, fermer l'onglet ne prévient pas la page : l'application demande d'abord
      window.addEventListener('message', (e) => {
        if (e.source !== window.parent || e.data !== 'mnemo-fermer') return;
        window.parent.postMessage(!(leaveGuard && leaveGuard()) || window.confirm('Tu as des modifications non enregistrées. Fermer quand même ?') ? 'mnemo-oui' : 'mnemo-non', '*');
      });
      App.route();
    },

    applyTheme() {
      const t = Store.settings().theme;
      const dark = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      const b = document.getElementById('btn-theme');
      if (b) b.innerHTML = Icon(dark ? 'sun' : 'moon');
    },
    updateTopButtons() {
      const b = document.getElementById('btn-sound');
      if (b) { b.innerHTML = Icon(Store.settings().sound ? 'volume' : 'volumeOff'); b.classList.toggle('on', Store.settings().sound); }
    },

    /* Bouton de compte dans la barre du haut */
    renderAccount() {
      const slot = document.getElementById('acct');
      if (!slot) return;
      const st = Cloud.state;
      if (!st.ready) { slot.innerHTML = ''; return; }
      if (!Cloud.uid()) {
        if (!slot.querySelector('.acct-login')) slot.innerHTML = '<a class="btn btn-sm btn-soft acct-login" href="#/account" title="Sauvegarder ta progression en ligne">' + Icon('user') + '<span class="lbl">Se connecter</span></a>';
        return;
      }
      const name = Cloud.pseudo() || '?';
      const dot = st.status === 'ok' ? 'ok' : st.status === 'syncing' ? 'busy' : st.status === 'offline' ? 'off' : st.status === 'off' ? 'busy' : 'bad';
      slot.innerHTML = '<button class="acct-btn" title="' + U.esc(name + ' — ' + Views.syncText(st)) + '"><span class="avatar">' + U.esc(name[0].toUpperCase()) + '</span><i class="sync-dot ' + dot + '"></i></button>';
      slot.querySelector('.acct-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (slot.querySelector('.menu')) { U.closeMenus(); return; }
        U.menu(e.currentTarget, [
          { html: '<span class="avatar" style="width:34px;height:34px;font-size:15px">' + U.esc(name[0].toUpperCase()) + '</span><span style="min-width:0"><b style="display:block">' + U.esc(name) + '</b><small class="muted" style="overflow-wrap:anywhere">' + U.esc(Cloud.email()) + '</small></span>', onClick: () => App.go('/account') },
          { html: '<span class="sync-dot inline ' + dot + '"></span><span class="small">' + U.esc(Views.syncText(st)) + '</span>', onClick: () => Cloud.sync() },
          '-',
          { icon: 'refresh', label: 'Synchroniser maintenant', onClick: () => Cloud.sync() },
          { icon: 'user', label: 'Mon compte', onClick: () => App.go('/account') },
          ...(Cloud.managed ? [] : ['-', { icon: 'logout', label: 'Se déconnecter', onClick: () => Views.logoutModal() }]),
        ], { right: true });
      });
    },
    /* Réaffiche la page après une synchronisation, sans perdre la position */
    refresh() {
      if (document.body.classList.contains('in-study') || /\/(edit|create)(\?|$)/.test(location.hash) || document.querySelector('.modal-back')) return;
      const y = window.scrollY;
      App.route();
      window.scrollTo(0, y);
    },

    go(path) { location.hash = '#' + path; },
    setLeaveGuard(fn) { leaveGuard = fn; },

    route() {
      if (leaveGuard && leaveGuard()) {
        if (!window.confirm('Tu as des modifications non enregistrées. Quitter quand même ?')) {
          history.replaceState(null, '', lastHash || '#/');
          return;
        }
      }
      leaveGuard = null;
      lastHash = location.hash;
      const raw = location.hash.replace(/^#/, '') || '/';
      const [path, qs] = raw.split('?');
      const query = Object.fromEntries(new URLSearchParams(qs || ''));
      if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
      Speech.stop();
      U.closeMenus();
      document.querySelectorAll('.modal-back, .continue-bar').forEach((m) => m.remove());
      document.body.classList.remove('in-study');
      const main = document.getElementById('app');
      main.innerHTML = '';
      window.scrollTo(0, 0);

      const routes = [
        [/^\/?$/, (m) => Views.home(main, query)],
        [/^\/library$/, () => Views.library(main, query)],
        [/^\/create$/, () => Views.editor(main, null, query)],
        [/^\/search$/, () => Views.search(main, query)],
        [/^\/settings$/, () => Views.settings(main, query)],
        [/^\/account$/, () => Views.account(main, query)],
        [/^\/folder\/([^/]+)$/, (m) => Views.folder(main, m[1])],
        [/^\/shared\/(.+)$/, (m) => Views.shared(main, m[1])],
        [/^\/set\/([^/]+)$/, (m) => Views.set(main, m[1])],
        [/^\/set\/([^/]+)\/edit$/, (m) => Views.editor(main, m[1], query)],
        [/^\/set\/([^/]+)\/(flashcards|learn|write|spell|test|match|gravity)$/, (m) => App.study(main, m[1], m[2], query)],
      ];
      let matched = false;
      for (const [re, fn] of routes) {
        const m = path.match(re);
        if (m) { matched = true; try { cleanup = fn(m) || null; } catch (e) { console.error(e); App.error(main, e); } break; }
      }
      if (!matched) App.notFound(main);
      document.querySelectorAll('.topnav a').forEach((a) => {
        const n = a.getAttribute('data-nav');
        a.classList.toggle('active', (n === 'home' && path === '/') || (n === 'library' && /^\/(library|folder)/.test(path)));
      });
      if (path !== '/search') document.getElementById('topsearch-input').value = '';
      hydrateIcons(main);
      Cloud.onRoute();
    },

    study(main, setId, mode, query) {
      const set = Store.get(setId);
      if (!set) return App.notFound(main);
      if (set.cards.length < 1) { App.go('/set/' + setId + '/edit'); return; }
      document.body.classList.add('in-study');
      Store.touch(setId);
      return Views[mode](main, set, query);
    },

    notFound(main) {
      main.innerHTML = '<div class="page"><div class="empty"><h3>Page introuvable</h3><p>Cet ensemble a peut-être été supprimé.</p><a class="btn btn-primary" href="#/">Retour à l\'accueil</a></div></div>';
    },
    error(main, e) {
      main.innerHTML = '<div class="page"><div class="empty"><h3>Oups, un problème est survenu</h3><p class="muted">' + U.esc(e && e.message) + '</p><a class="btn btn-primary" href="#/">Retour à l\'accueil</a></div></div>';
    },

    /* ---------- En-tête des modes d'étude ---------- */
    studyHeader(set, modeId, opts) {
      opts = opts || {};
      const m = App.mode(modeId);
      return '<header class="study-head ' + (opts.bordered ? 'bordered' : '') + '">' +
        '<div class="dropdown"><button class="mode-switch m-' + m.id + '" data-mode-switch><span class="mode-ico">' + Icon(m.icon) + '</span><span class="lbl">' + m.label + '</span>' + Icon('chevDown') + '</button></div>' +
        '<div class="study-center"><div class="count" data-head-count>' + (opts.count || '') + '</div><div class="title">' + U.esc(set.title) + '</div></div>' +
        '<div class="study-right">' + (opts.right || '') +
        (opts.options !== false ? '<button class="icon-btn outlined" data-options title="Options">' + Icon('sliders') + '</button>' : '') +
        '<a class="icon-btn outlined" href="#/set/' + set.id + '" title="Fermer (Échap)" data-close-study>' + Icon('x') + '</a></div>' +
        '</header>';
    },
    bindStudyHeader(root, set, modeId, onOptions) {
      const sw = root.querySelector('[data-mode-switch]');
      sw.addEventListener('click', (e) => {
        e.stopPropagation();
        if (sw.parentElement.querySelector('.menu')) { U.closeMenus(); return; }
        U.menu(sw, MODES.map((m) => ({
          html: '<span class="mode-ico m-' + m.id + '" style="display:grid">' + Icon(m.icon) + '</span><span>' + m.label + '</span>',
          current: m.id === modeId,
          onClick: () => App.go('/set/' + set.id + '/' + m.id),
        })).concat(['-', { icon: 'arrowLeft', label: "Retour à l'ensemble", onClick: () => App.go('/set/' + set.id) }]));
        sw.parentElement.querySelectorAll('.menu .mode-ico').forEach((el) => {
          const id = (el.className.match(/m-(\w+)/) || [])[1];
          const colors = { flashcards: '#6C47FF', learn: '#2E7DF6', write: '#12A594', spell: '#E5508F', test: '#F28A1E', match: '#18A85A', gravity: '#3B3B98' };
          el.style.background = colors[id]; el.style.color = '#fff'; el.style.placeItems = 'center';
        });
      });
      const ob = root.querySelector('[data-options]');
      if (ob && onOptions) ob.addEventListener('click', onOptions);
    },
    setHeadCount(root, html) { const el = root.querySelector('[data-head-count]'); if (el) el.innerHTML = html; },

    /* ---------- Contenu d'une face ---------- */
    sideText(card, side) { return side === 'term' ? card.term : card.def; },
    sideLang(set, side) { return side === 'term' ? set.termLang : set.defLang; },
    other(side) { return side === 'term' ? 'def' : 'term'; },
    sideLabel(side) { return side === 'term' ? 'Terme' : 'Définition'; },
    sideHtml(card, side, opts) {
      const txt = App.sideText(card, side);
      const img = side === 'def' && card.img ? '<img src="' + card.img + '" alt="">' : '';
      if (opts && opts.inline) return U.esc(txt) + img;
      return (txt ? '<div>' + U.esc(txt) + '</div>' : '') + img;
    },
    pickSides(answerWith) {
      const ans = answerWith === 'both' ? (Math.random() < 0.5 ? 'term' : 'def') : answerWith;
      return { prompt: App.other(ans), answer: ans };
    },
    speakBtn(set, side, card, extra) {
      if (!Speech.supported || App.sideLang(set, side) === 'la' || !App.sideText(card, side)) return '';
      return '<button class="icon-btn sm" data-speak="' + side + '" title="Écouter" aria-label="Écouter">' + Icon('volume') + '</button>' + (extra || '');
    },
    accentsBar(lang) {
      const list = U.accentsFor(lang);
      if (!list.length) return '';
      return '<div class="accents" data-accents>' + list.map((c) => '<button type="button" tabindex="-1" data-ch="' + U.esc(c) + '">' + U.esc(c) + '</button>').join('') + '</div>';
    },
    bindAccents(root, input) {
      root.querySelectorAll('[data-accents] button').forEach((b) => {
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => {
          const ch = b.getAttribute('data-ch');
          const s = input.selectionStart, en = input.selectionEnd;
          input.value = input.value.slice(0, s) + ch + input.value.slice(en);
          input.selectionStart = input.selectionEnd = s + ch.length;
          input.focus();
          input.dispatchEvent(new Event('input'));
        });
      });
    },
    /* Pioche des leurres pour un QCM */
    distractors(set, card, side, n) {
      const right = U.normalize(App.sideText(card, side));
      const seen = new Set([right]);
      const pool = U.shuffle(set.cards.filter((c) => c.id !== card.id));
      const out = [];
      for (const c of pool) {
        const k = U.normalize(App.sideText(c, side));
        if (!k || seen.has(k)) continue;
        seen.add(k);
        out.push(c);
        if (out.length >= n) break;
      }
      return out;
    },
    praise() { return U.pick(['Bien joué !', 'Excellent !', 'Parfait !', 'Bravo !', 'Super !', 'Tu gères !', 'Impeccable !', 'Exactement !']); },
    encourage() { return U.pick(['Pas tout à fait, tu apprends encore !', "Pas de souci, ça va rentrer !", "Presque… on la reverra bientôt.", "Ce n'est pas grave, continue !"]); },

    /* Boîte de dialogue d'options générique */
    optionsModal(title, rows, onChange, extraActions) {
      const body = document.createElement('div');
      rows.forEach((r) => {
        const row = document.createElement('div');
        row.className = 'opt-row';
        row.innerHTML = '<div class="lbl">' + U.esc(r.label) + (r.hint ? '<small>' + U.esc(r.hint) + '</small>' : '') + '</div>';
        if (r.type === 'switch') {
          const sw = U.html('<label class="switch"><input type="checkbox" ' + (r.value ? 'checked' : '') + (r.disabled ? ' disabled' : '') + '><span></span></label>');
          sw.querySelector('input').addEventListener('change', (e) => onChange(r.key, e.target.checked, api));
          row.appendChild(sw);
        } else if (r.type === 'seg') {
          const seg = U.html('<div class="seg">' + r.choices.map((c) => '<button data-v="' + U.esc(c[0]) + '" class="' + (String(r.value) === String(c[0]) ? 'on' : '') + '">' + U.esc(c[1]) + '</button>').join('') + '</div>');
          seg.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
            let v = b.getAttribute('data-v');
            if (typeof r.value === 'number') v = Number(v);
            onChange(r.key, v, api);
          });
          row.appendChild(seg);
        } else if (r.type === 'button') {
          const b = U.html('<button class="btn btn-sm ' + (r.cls || '') + '">' + U.esc(r.button) + '</button>');
          b.addEventListener('click', () => r.onClick(api));
          row.appendChild(b);
        }
        body.appendChild(row);
      });
      const api = U.modal({ title, body, actions: extraActions || [{ label: 'Terminé', primary: true }] });
      return api;
    },

    starBtn(card) {
      return '<button class="icon-btn sm ' + (card.starred ? 'starred' : '') + '" data-star title="' + (card.starred ? 'Retirer des favoris' : 'Ajouter aux favoris') + '">' + Icon(card.starred ? 'starFill' : 'star') + '</button>';
    },
    toggleStarBtn(btn, set, card) {
      const on = Store.toggleStar(set.id, card.id);
      btn.classList.toggle('starred', on);
      btn.innerHTML = Icon(on ? 'starFill' : 'star');
      btn.title = on ? 'Retirer des favoris' : 'Ajouter aux favoris';
      Sound.play(on ? 'star' : 'tap');
    },
    langSelect(value, attrs) {
      return '<select class="select" ' + (attrs || '') + '>' + Store.LANGS.map((l) => '<option value="' + l[0] + '" ' + (l[0] === value ? 'selected' : '') + '>' + U.esc(l[1]) + '</option>').join('') + '</select>';
    },
    filterCards(set, starredOnly) {
      const starred = set.cards.filter((c) => c.starred);
      if (starredOnly && starred.length) return starred;
      return set.cards.slice();
    },
  };

  window.App = App;
})();
