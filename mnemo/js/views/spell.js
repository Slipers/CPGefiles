/* Mode Orthographe : on entend le mot, on l'écrit, correction lettre par lettre. */
(function () {
  const V = window.Views;

  V.spell = function (main, set) {
    const opts = Store.modeOpts('spell', { spellSide: 'term', starredOnly: false, shuffle: true });
    let queue = [], total = 0, firstTry = 0, doneCount = 0, missed = new Set(), current = null, state = 'idle', timer = null;

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'spell', { count: '' }) +
      '<div class="study-body"><div class="study-inner" style="max-width:760px" data-body></div></div></div>';
    const body = main.querySelector('[data-body]');
    App.bindStudyHeader(main, set, 'spell', openOptions);

    const spellLang = () => App.sideLang(set, opts.spellSide);

    if (!Speech.supported || spellLang() === 'la') {
      body.innerHTML = '<div class="empty" style="margin-top:40px"><h3>Synthèse vocale indisponible</h3><p>Le mode Orthographe a besoin de la lecture à voix haute. Essaie avec Chrome, Edge ou Safari' + (spellLang() === 'la' ? ', et choisis une langue parlée pour cet ensemble' : '') + '.</p><a class="btn btn-primary" href="#/set/' + set.id + '/write">Utiliser le mode Écrire</a></div>';
      return;
    }

    function start() {
      const cards = App.filterCards(set, opts.starredOnly).filter((c) => App.sideText(c, opts.spellSide));
      queue = opts.shuffle ? U.shuffle(cards) : cards;
      total = queue.length; firstTry = 0; doneCount = 0; missed = new Set();
      ask();
    }
    function say(rate) {
      const btn = body.querySelector('[data-say]');
      if (btn) btn.classList.add('speaking');
      return Speech.speak(App.sideText(current.card, opts.spellSide), spellLang(), { rate: rate || 1 }).then(() => { if (btn) btn.classList.remove('speaking'); });
    }

    function ask() {
      clearTimeout(timer);
      doneCount = total - new Set(queue.map((x) => x.id)).size;
      App.setHeadCount(main, Math.min(doneCount + 1, total) + ' / ' + total);
      if (!queue.length) return finish();
      const c = queue[0];
      current = { card: c, retype: false };
      const other = App.other(opts.spellSide);
      const lang = spellLang();
      body.innerHTML = '<div class="progress-line" style="margin-bottom:22px"><i style="width:' + (doneCount / total * 100) + '%"></i></div>' +
        '<div class="q-card"><div class="spell-big"><button class="speak-btn" data-say title="Réécouter (Ctrl+Espace)">' + Icon('volume') + '</button>' +
        '<div class="row"><button class="btn btn-sm btn-ghost" data-slow>' + Icon('snail') + 'Plus lentement</button></div></div>' +
        '<div class="q-sub" style="text-align:center">' + App.sideLabel(other) + ' : <span style="color:var(--text);font-weight:500">' + U.esc(App.sideText(c, other)) + '</span></div>' +
        (other === 'def' && c.img ? '<img src="' + c.img + '" alt="" style="max-height:140px;margin:0 auto 14px;border-radius:12px">' : '') +
        '<div data-fb></div>' +
        '<form class="write-row" data-form autocomplete="off"><input class="answer-input" data-input lang="' + lang + '" placeholder="Écris ce que tu entends" spellcheck="false" autocapitalize="off" autocorrect="off"><button class="btn btn-primary btn-lg">Vérifier</button></form>' +
        App.accentsBar(lang) +
        '<div class="q-foot"><button class="link-btn" data-dunno>Je ne sais pas</button></div></div>';
      const input = body.querySelector('[data-input]');
      App.bindAccents(body, input);
      body.querySelector('[data-say]').addEventListener('click', () => { say(); input.focus(); });
      body.querySelector('[data-slow]').addEventListener('click', () => { say(0.55); input.focus(); });
      body.querySelector('[data-form]').addEventListener('submit', (e) => { e.preventDefault(); check(input.value, false); });
      body.querySelector('[data-dunno]').addEventListener('click', () => check('', true));
      state = 'question';
      setTimeout(() => { input.focus(); say(); }, 250);
    }

    function check(value, dunno) {
      if (state !== 'question') return;
      const answer = App.sideText(current.card, opts.spellSide);
      if (!dunno && !value.trim()) { say(); return; }
      const res = dunno ? 'wrong' : U.check(value, answer, { ignoreAccents: false }).result;
      const input = body.querySelector('[data-input]');
      const fb = body.querySelector('[data-fb]');
      if (res === 'correct') {
        state = 'auto';
        input.classList.add('ok'); input.disabled = true;
        Sound.play('correct');
        if (!current.retype && !missed.has(current.card.id)) { firstTry++; Store.record(set, current.card.id, true, 'written'); }
        fb.innerHTML = '<div class="q-feedback ok" style="justify-content:center">' + Icon('check') + (current.retype ? 'C\'est ça !' : App.praise()) + '</div>';
        hydrateIcons(fb);
        timer = setTimeout(() => { queue.shift(); ask(); }, 900);
        return;
      }
      Sound.play('wrong');
      if (!missed.has(current.card.id)) { missed.add(current.card.id); Store.record(set, current.card.id, false, 'written'); }
      const ops = U.diffChars(U.normalize(value) ? value.trim() : '', answer);
      const typedLine = ops.filter((o) => o.t !== 'miss').map((o) => o.t === 'same' ? '<span class="same">' + U.esc(o.c) + '</span>' : o.t === 'sub' ? '<span class="sub">' + U.esc(o.y) + '</span>' : '<span class="extra">' + U.esc(o.c) + '</span>').join('');
      const rightLine = ops.filter((o) => o.t !== 'extra').map((o) => o.t === 'same' ? '<span class="same">' + U.esc(o.c) + '</span>' : '<span class="miss">' + U.esc(o.c === ' ' ? '·' : o.c) + '</span>').join('');
      fb.innerHTML = '<div class="compare" style="margin-bottom:16px">' +
        (dunno ? '' : '<div class="box you"><small>Ta réponse</small><div class="diff">' + (typedLine || '<span class="muted">—</span>') + '</div></div>') +
        '<div class="box right"><small>Orthographe correcte</small><div class="diff">' + rightLine + '</div></div></div>' +
        '<div class="q-sub">Écoute bien, puis recopie le mot</div>';
      input.value = '';
      input.classList.remove('bad'); void input.offsetWidth; input.classList.add('bad');
      current.retype = true;
      if (!queue.slice(1).includes(current.card)) queue.push(current.card);
      say(0.6);
      input.focus();
      state = 'question';
      queue.shift(); queue.unshift(current.card);
      const q = body.querySelector('.q-foot'); if (q) q.innerHTML = '<button class="link-btn" data-skip style="color:var(--text-2)">Passer</button>';
      body.querySelector('[data-skip]').addEventListener('click', () => { queue.shift(); ask(); });
    }

    function finish() {
      state = 'done';
      const pct = total ? Math.round(firstTry / total * 100) : 0;
      Sound.play(pct === 100 ? 'win' : 'round');
      if (pct === 100) U.confetti();
      App.setHeadCount(main, 'Terminé');
      body.innerHTML = '<div class="end-screen"><h2>' + (pct === 100 ? 'Orthographe parfaite !' : 'Bien joué, tu as tout épelé !') + '</h2>' +
        '<div class="donut-wrap" style="margin-top:22px">' + U.donut([{ value: firstTry, color: 'var(--ok)' }, { value: total - firstTry, color: 'var(--warn)' }], 130, pct + ' %', 'du 1er coup') +
        '<div class="legend"><span><i style="background:var(--ok)"></i>Du premier coup<b>' + firstTry + '</b></span><span><i style="background:var(--warn)"></i>Avec une erreur<b>' + (total - firstTry) + '</b></span></div></div>' +
        (missed.size ? '<h3 style="font-size:16px;margin-top:26px">Mots à retravailler</h3><div class="round-list">' + set.cards.filter((c) => missed.has(c.id)).map((c) => '<div class="round-item"><span class="st bad">' + Icon('refresh') + '</span><span class="tt">' + U.esc(App.sideText(c, opts.spellSide)) + '</span><span class="dd">' + U.esc(App.sideText(c, App.other(opts.spellSide))) + '</span></div>').join('') + '</div>' : '') +
        '<div class="row" style="margin-top:26px"><button class="btn btn-primary btn-lg" data-restart>' + Icon('refresh') + 'Recommencer</button><a class="btn btn-lg" href="#/set/' + set.id + '/learn">Mode Apprendre</a></div></div>';
      body.querySelector('[data-restart]').addEventListener('click', start);
    }

    function openOptions() {
      const hasStar = set.cards.some((c) => c.starred);
      App.optionsModal('Options', [
        { type: 'seg', key: 'spellSide', label: 'Mot à épeler', value: opts.spellSide, choices: [['term', 'Terme (' + Store.langShort(set.termLang) + ')'], ['def', 'Définition (' + Store.langShort(set.defLang) + ')']] },
        { type: 'switch', key: 'shuffle', label: 'Mélanger', value: opts.shuffle },
        { type: 'switch', key: 'starredOnly', label: 'Favoris uniquement', value: opts.starredOnly, disabled: !hasStar, hint: hasStar ? '' : 'Aucun favori dans cet ensemble' },
      ], (k, v) => { opts[k] = v; Store.saveModeOpts('spell', opts); App.route(); });
    }

    function onKey(e) {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Escape') { App.go('/set/' + set.id); return; }
      if (e.key === ' ' && e.ctrlKey) { e.preventDefault(); say(); }
      if (state === 'auto' && e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); queue.shift(); ask(); }
    }
    document.addEventListener('keydown', onKey);
    start();
    return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); };
  };
})();
