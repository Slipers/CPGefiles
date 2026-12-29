/* Jeu Associer : relier chaque terme à sa définition le plus vite possible (+1 s par erreur). */
(function () {
  const V = window.Views;

  V.match = function (main, set) {
    const opts = Store.modeOpts('match', { pairs: 6, starredOnly: false });
    let tiles = [], selected = null, remaining = 0, startT = 0, penalty = 0, raf = null, state = 'start';

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'match', { count: '' }) +
      '<div class="study-body" style="padding-top:10px"><div class="study-inner" style="max-width:1040px" data-body></div></div></div>';
    const body = main.querySelector('[data-body]');
    App.bindStudyHeader(main, set, 'match', openOptions);

    const bests = () => (set.best && Array.isArray(set.best.match) ? set.best.match : []);
    const cardsPool = () => App.filterCards(set, opts.starredOnly).filter((c) => (c.term && (c.def || c.img)));

    function startScreen() {
      state = 'start';
      cancelAnimationFrame(raf);
      App.setHeadCount(main, 'Associer');
      const b = bests();
      const n = Math.min(opts.pairs, cardsPool().length);
      body.innerHTML = '<div class="card game-start"><div class="big-ico" style="background:#18A85A">' + Icon('match') + '</div>' +
        '<h2>Prêt à jouer ?</h2><p>Associe les ' + n + ' termes à leur définition le plus vite possible. Clique sur deux cases, ou fais glisser une case sur l\'autre. Attention : chaque erreur ajoute 1 seconde !</p>' +
        (b.length ? '<p style="margin-top:14px;font-weight:600;color:var(--text)">' + Icon('trophy') + ' Ton record : ' + U.fmtSec(b[0]) + '</p>' : '') +
        '<div class="row"><button class="btn btn-primary btn-lg" data-go>Commencer la partie</button></div></div>';
      body.querySelector('[data-go]').addEventListener('click', play);
    }

    function play() {
      const pool = cardsPool();
      if (pool.length < 2) { U.toast('Il faut au moins 2 cartes complètes', 'bad'); return; }
      const cards = U.shuffle(pool).slice(0, opts.pairs);
      tiles = U.shuffle(cards.flatMap((c) => [{ card: c, side: 'term' }, { card: c, side: 'def' }]));
      remaining = cards.length; selected = null; penalty = 0; state = 'play';
      const cols = tiles.length <= 8 ? 4 : tiles.length <= 12 ? 4 : 4;
      body.innerHTML = '<div class="row" style="justify-content:center;margin-bottom:14px"><span class="timer" data-timer>0,0 s</span></div>' +
        '<div class="match-board" data-board style="grid-template-columns:repeat(' + cols + ',1fr)">' + tiles.map((t, i) => {
          const txt = App.sideText(t.card, t.side);
          const len = (txt || '').length;
          return '<div class="tile ' + (len > 70 ? 'tiny-text' : len > 34 ? 'small-text' : '') + '" data-i="' + i + '" style="animation-delay:' + (i * 0.03) + 's">' +
            (t.side === 'def' && t.card.img ? '<div>' + (txt ? '<div>' + U.esc(txt) + '</div>' : '') + '<img src="' + t.card.img + '" alt=""></div>' : U.esc(txt)) + '</div>';
        }).join('') + '</div>';
      const board = body.querySelector('[data-board]');
      bindBoard(board);
      startT = performance.now();
      Sound.play('countdown', true);
      const timerEl = body.querySelector('[data-timer]');
      const loop = () => {
        if (state !== 'play') return;
        timerEl.textContent = U.fmtSec(performance.now() - startT + penalty);
        raf = requestAnimationFrame(loop);
      };
      loop();
    }

    const tileEl = (i) => body.querySelector('.tile[data-i="' + i + '"]');
    const isPair = (a, b) => a.side !== b.side && (a.card.id === b.card.id ||
      U.normalize(App.sideText(a.card, b.side)) === U.normalize(App.sideText(b.card, b.side)) && U.normalize(App.sideText(a.card, a.side)) === U.normalize(App.sideText(b.card, a.side)));

    function tryMatch(ia, ib) {
      const a = tiles[ia], b = tiles[ib];
      const ea = tileEl(ia), eb = tileEl(ib);
      selected = null;
      ea.classList.remove('selected'); eb.classList.remove('selected');
      if (isPair(a, b)) {
        a.done = b.done = true;
        ea.classList.add('matched'); eb.classList.add('matched');
        Sound.play('pop');
        Store.logActivity(1);
        remaining--;
        if (remaining === 0) setTimeout(win, 380);
      } else {
        ea.classList.add('wrong'); eb.classList.add('wrong');
        Sound.play('buzz');
        penalty += 1000;
        const r = eb.getBoundingClientRect(), br = body.getBoundingClientRect();
        const p = U.html('<div class="penalty">+1 s</div>');
        p.style.left = (r.left - br.left + r.width / 2 - 16) + 'px';
        p.style.top = (r.top - br.top + 8) + 'px';
        body.style.position = 'relative';
        body.appendChild(p);
        setTimeout(() => p.remove(), 900);
        setTimeout(() => { ea.classList.remove('wrong'); eb.classList.remove('wrong'); }, 420);
      }
    }

    function bindBoard(board) {
      let drag = null;
      board.addEventListener('pointerdown', (e) => {
        const el = e.target.closest('.tile');
        if (!el || state !== 'play') return;
        const i = Number(el.getAttribute('data-i'));
        if (tiles[i].done) return;
        drag = { i, el, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId };
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      });
      board.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) > 8) { drag.moved = true; drag.el.classList.add('drag'); if (selected != null && selected !== drag.i) { tileEl(selected).classList.remove('selected'); selected = null; } }
        if (drag.moved) {
          drag.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.04)';
          drag.el.style.pointerEvents = 'none';
          const under = document.elementFromPoint(e.clientX, e.clientY);
          board.querySelectorAll('.drop-target').forEach((x) => x.classList.remove('drop-target'));
          const t = under && under.closest('.tile');
          if (t && t !== drag.el && !t.classList.contains('matched')) t.classList.add('drop-target');
        }
      });
      const end = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag; drag = null;
        board.querySelectorAll('.drop-target').forEach((x) => x.classList.remove('drop-target'));
        if (d.moved) {
          const under = document.elementFromPoint(e.clientX, e.clientY);
          const t = under && under.closest('.tile');
          d.el.classList.remove('drag');
          d.el.style.transform = ''; d.el.style.pointerEvents = '';
          if (t && t !== d.el && state === 'play') {
            const j = Number(t.getAttribute('data-i'));
            if (!tiles[j].done) tryMatch(d.i, j);
          }
          return;
        }
        if (selected == null) { selected = d.i; d.el.classList.add('selected'); Sound.play('tap'); }
        else if (selected === d.i) { selected = null; d.el.classList.remove('selected'); }
        else tryMatch(selected, d.i);
      };
      board.addEventListener('pointerup', end);
      board.addEventListener('pointercancel', (e) => { if (drag) { drag.el.classList.remove('drag'); drag.el.style.transform = ''; drag.el.style.pointerEvents = ''; drag = null; } });
    }

    function win() {
      state = 'end';
      cancelAnimationFrame(raf);
      const time = Math.round(performance.now() - startT + penalty);
      const prev = bests();
      const isRecord = !prev.length || time < prev[0];
      const list = prev.concat([time]).sort((a, b) => a - b).slice(0, 5);
      Store.setBest(set.id, 'match', list);
      Sound.play('win');
      if (isRecord) U.confetti();
      App.setHeadCount(main, U.fmtSec(time));
      let marked = false;
      body.innerHTML = '<div class="card game-start"><div class="big-ico" style="background:' + (isRecord ? '#F2B01E' : '#18A85A') + '">' + Icon(isRecord ? 'trophy' : 'check') + '</div>' +
        '<h2>' + (isRecord ? 'Nouveau record !' : 'Bien joué !') + '</h2><p>Tu as tout associé en <b style="color:var(--text)">' + U.fmtSec(time) + '</b>' + (penalty ? ' (dont ' + (penalty / 1000) + ' s de pénalité)' : '') + '.</p>' +
        (!isRecord ? '<p>Ton record : ' + U.fmtSec(prev[0]) + '. Essaie de le battre !</p>' : '') +
        '<div class="leader"><b>Tes meilleurs temps</b><ol>' + list.map((t, i) => { const me = t === time && !marked; if (me) marked = true; return '<li class="' + (me ? 'me' : '') + '"><span>' + (i + 1) + '.</span><span>' + U.fmtSec(t) + '</span></li>'; }).join('') + '</ol></div>' +
        '<div class="row"><button class="btn btn-primary btn-lg" data-again>' + Icon('refresh') + 'Rejouer</button><a class="btn btn-lg" href="#/set/' + set.id + '">Retour à l\'ensemble</a></div></div>';
      body.querySelector('[data-again]').addEventListener('click', play);
      body.querySelector('[data-again]').focus();
    }

    function openOptions() {
      const hasStar = set.cards.some((c) => c.starred);
      App.optionsModal('Options', [
        { type: 'seg', key: 'pairs', label: 'Nombre de paires', value: opts.pairs, choices: [[4, '4'], [6, '6'], [8, '8']] },
        { type: 'switch', key: 'starredOnly', label: 'Favoris uniquement', value: opts.starredOnly, disabled: !hasStar, hint: hasStar ? '' : 'Aucun favori dans cet ensemble' },
        { type: 'button', label: 'Effacer mes meilleurs temps', button: 'Effacer', cls: 'btn-danger', onClick: (m) => { Store.setBest(set.id, 'match', []); m.close(); startScreen(); U.toast('Records effacés'); } },
      ], (k, v) => { opts[k] = v; Store.saveModeOpts('match', opts); startScreen(); });
    }

    function onKey(e) {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Escape') App.go('/set/' + set.id);
      if (e.key === 'Enter' && state === 'start') { e.preventDefault(); play(); }
    }
    document.addEventListener('keydown', onKey);
    startScreen();
    return () => { state = 'gone'; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); };
  };
})();
