/* Mode Test : vrai/faux, QCM, association et questions écrites, puis correction notée. */
(function () {
  const V = window.Views;
  const TYPE_LABEL = { tf: 'Vrai ou faux', mc: 'Choix multiples', match: 'Association', written: 'Question écrite' };

  V.test = function (main, set, query) {
    const opts = Store.modeOpts('test', { count: 20, answerWith: 'def', tf: true, mc: true, match: true, written: true, starredOnly: false });
    let questions = [], answers = [], startTime = 0, clockTimer = null, graded = null, onlyCards = null;

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'test', { count: '', options: false, bordered: true }) +
      '<div class="study-body"><div class="test-wrap" data-body></div></div></div>';
    const body = main.querySelector('[data-body]');
    App.bindStudyHeader(main, set, 'test');

    /* ---------- Configuration ---------- */
    function setup() {
      clearInterval(clockTimer);
      graded = null;
      const pool = onlyCards || App.filterCards(set, opts.starredOnly);
      const max = pool.length;
      const hasStar = set.cards.some((c) => c.starred);
      App.setHeadCount(main, 'Test');
      body.innerHTML = '<div class="card card-pad test-setup" style="animation:rise .3s ease-out"><div class="row"><span class="mode-ico m-test" style="background:#F28A1E;color:#fff;width:46px;height:46px;border-radius:14px;display:grid;place-items:center">' + Icon('test') + '</span><div><h2 style="font-size:24px">Configure ton test</h2><div class="muted small">' + U.esc(set.title) + (onlyCards ? ' · termes manqués uniquement' : '') + '</div></div></div>' +
        '<div style="margin-top:16px">' +
        '<div class="opt-row"><div class="lbl">Questions<small>Maximum ' + max + '</small></div><input class="input" type="number" min="1" max="' + max + '" value="' + Math.min(opts.count, max) + '" style="width:90px" data-count></div>' +
        '<div class="opt-row"><div class="lbl">Répondre avec</div><div class="seg" data-aw>' + [['term', 'Terme'], ['def', 'Définition'], ['both', 'Les deux']].map((c) => '<button data-v="' + c[0] + '" class="' + (opts.answerWith === c[0] ? 'on' : '') + '">' + c[1] + '</button>').join('') + '</div></div>' +
        ['tf', 'mc', 'match', 'written'].map((t) => '<div class="opt-row"><div class="lbl">' + TYPE_LABEL[t] + '</div><label class="switch"><input type="checkbox" data-type="' + t + '" ' + (opts[t] ? 'checked' : '') + '><span></span></label></div>').join('') +
        (onlyCards ? '' : '<div class="opt-row"><div class="lbl">Favoris uniquement' + (hasStar ? '' : '<small>Aucun favori dans cet ensemble</small>') + '</div><label class="switch"><input type="checkbox" data-star ' + (opts.starredOnly ? 'checked' : '') + (hasStar ? '' : ' disabled') + '><span></span></label></div>') +
        '</div><div class="row" style="justify-content:flex-end;margin-top:18px">' + (onlyCards ? '<button class="btn btn-ghost" data-all>Tous les termes</button>' : '') + '<button class="btn btn-primary btn-lg" data-go>Commencer le test</button></div></div>';
      body.querySelector('[data-aw]').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        opts.answerWith = b.getAttribute('data-v');
        body.querySelectorAll('[data-aw] button').forEach((x) => x.classList.toggle('on', x === b));
      });
      body.querySelectorAll('[data-type]').forEach((i) => i.addEventListener('change', () => { opts[i.getAttribute('data-type')] = i.checked; }));
      const st = body.querySelector('[data-star]');
      if (st) st.addEventListener('change', () => { opts.starredOnly = st.checked; Store.saveModeOpts('test', opts); setup(); });
      const all = body.querySelector('[data-all]');
      if (all) all.addEventListener('click', () => { onlyCards = null; setup(); });
      body.querySelector('[data-go]').addEventListener('click', () => {
        const n = parseInt(body.querySelector('[data-count]').value, 10);
        if (!(opts.tf || opts.mc || opts.match || opts.written)) { U.toast('Choisis au moins un type de question', 'bad'); return; }
        opts.count = U.clamp(n || max, 1, max);
        Store.saveModeOpts('test', opts);
        build(pool);
      });
    }

    /* ---------- Génération ---------- */
    function build(pool) {
      const cards = U.shuffle(pool).slice(0, opts.count);
      let types = ['tf', 'mc', 'match', 'written'].filter((t) => opts[t]);
      if (set.cards.length < 2) types = types.filter((t) => t !== 'tf' && t !== 'match').concat(types.length ? [] : ['written']);
      if (!types.length) types = ['written'];
      const counts = {};
      types.forEach((t, i) => { counts[t] = Math.floor(cards.length / types.length) + (i < cards.length % types.length ? 1 : 0); });
      if (counts.match === 1) {
        const alt = types.find((t) => t !== 'match');
        if (alt) { counts[alt]++; counts.match = 0; } else { counts.written = 1; counts.match = 0; types.push('written'); }
      }
      questions = [];
      let k = 0;
      ['tf', 'mc', 'match', 'written'].forEach((t) => {
        const n = counts[t] || 0;
        const slice = cards.slice(k, k + n);
        k += n;
        if (t === 'match') {
          for (let i = 0; i < slice.length; i += 6) {
            let chunk = slice.slice(i, i + 6);
            if (chunk.length === 1 && questions.length && questions[questions.length - 1].type === 'match') { questions[questions.length - 1].items.push(chunk[0]); questions[questions.length - 1].options.push(chunk[0]); continue; }
            const sides = App.pickSides(opts.answerWith);
            questions.push({ type: 'match', items: chunk, options: U.shuffle(chunk), sides });
          }
          questions.filter((q) => q.type === 'match').forEach((q) => { q.options = U.shuffle(q.options); });
          return;
        }
        slice.forEach((c) => {
          const sides = App.pickSides(opts.answerWith);
          const q = { type: t, card: c, sides };
          if (t === 'tf') {
            const d = App.distractors(set, c, sides.answer, 1)[0];
            q.truth = !d || Math.random() < 0.5;
            q.shown = q.truth ? c : d;
          }
          if (t === 'mc') q.options = V.Q.options(set, c, sides.answer, 4);
          questions.push(q);
        });
      });
      answers = questions.map((q) => (q.type === 'match' ? {} : null));
      startTime = Date.now();
      renderTest();
    }
    const qCount = () => questions.reduce((s, q) => s + (q.type === 'match' ? q.items.length : 1), 0);
    const answeredCount = () => questions.reduce((s, q, i) => s + (q.type === 'match' ? Object.keys(answers[i]).length : (answers[i] != null && answers[i] !== '' ? 1 : 0)), 0);

    function updateHead() {
      App.setHeadCount(main, answeredCount() + ' / ' + qCount() + ' <span class="muted small" style="font-weight:500;margin-left:6px">' + U.fmtClock(Date.now() - startTime) + '</span>');
    }

    /* ---------- Affichage du test ---------- */
    function renderTest() {
      let num = 0;
      const parts = questions.map((q, i) => {
        const start = num + 1;
        num += q.type === 'match' ? q.items.length : 1;
        return '<div class="q-card test-q" data-q="' + i + '">' + qBody(q, i, start) + '</div>';
      });
      body.innerHTML = parts.join('') +
        '<div class="card test-submit"><h3 style="font-size:20px">Tout est prêt ?</h3><p class="muted">Tu peux envoyer ton test pour voir tes résultats.</p><button class="btn btn-primary btn-lg" data-submit>Envoyer le test</button></div>';
      bind();
      updateHead();
      clearInterval(clockTimer);
      clockTimer = setInterval(updateHead, 1000);
      window.scrollTo({ top: 0 });
    }

    function header(q, i, n) {
      const card = q.card || q.items[0];
      return '<div class="q-top"><span>' + TYPE_LABEL[q.type] + '</span>' + (q.type !== 'match' ? App.speakBtn(set, q.sides.prompt, card) : '') + '<span class="spacer"></span><span class="num">' + (q.type === 'match' ? n + '–' + (n + q.items.length - 1) : n) + ' sur ' + qCount() + '</span></div>';
    }

    function qBody(q, i, n) {
      if (q.type === 'tf') {
        return header(q, i, n) + V.Q.prompt(q.card, q.sides.prompt) +
          '<div class="tf-candidate">' + App.sideHtml(q.shown, q.sides.answer, { inline: true }) + '</div>' +
          '<div class="q-sub">Choisis la bonne réponse</div><div class="tf-grid"><button class="mc-opt" data-tf="1"><span class="k">' + Icon('check') + '</span>Vrai</button><button class="mc-opt" data-tf="0"><span class="k">' + Icon('x') + '</span>Faux</button></div>';
      }
      if (q.type === 'mc') {
        return header(q, i, n) + V.Q.prompt(q.card, q.sides.prompt) + '<div class="q-sub">Choisis la bonne réponse</div><div class="mc-grid">' + q.options.map((c, j) => V.Q.optionHtml(c, q.sides.answer, j)).join('') + '</div>';
      }
      if (q.type === 'written') {
        const lang = App.sideLang(set, q.sides.answer);
        return header(q, i, n) + V.Q.prompt(q.card, q.sides.prompt) + '<div class="q-sub">Ta réponse</div>' +
          '<div class="write-row"><input class="answer-input" data-w lang="' + lang + '" placeholder="Saisis la réponse" spellcheck="false" autocapitalize="off" autocomplete="off"></div>' + App.accentsBar(lang);
      }
      const letters = 'ABCDEFGHIJ';
      return header(q, i, n) + '<div class="q-sub">Clique sur une case puis sur la réponse qui correspond</div><div class="match-test"><div class="mt-prompts">' +
        q.items.map((c, j) => '<div class="mt-prompt"><div class="p">' + App.sideHtml(c, q.sides.prompt, { inline: true }) + '</div><button class="mt-slot" data-slot="' + j + '">Choisir une réponse</button></div>').join('') +
        '</div><div class="mt-options">' + q.options.map((c, j) => '<button class="mt-opt" data-mopt="' + c.id + '"><b>' + letters[j] + '</b><span>' + App.sideHtml(c, q.sides.answer, { inline: true }) + '</span></button>').join('') + '</div></div>';
    }

    function scrollToNext(i) {
      const next = body.querySelector('[data-q="' + (i + 1) + '"]') || body.querySelector('.test-submit');
      if (next) setTimeout(() => next.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    }

    function bind() {
      body.querySelectorAll('[data-q]').forEach((el) => {
        const i = Number(el.getAttribute('data-q'));
        const q = questions[i];
        const card = q.card || q.items[0];
        V.Q.bindSpeak(el, set, card);
        if (q.type === 'tf') el.querySelectorAll('[data-tf]').forEach((b) => b.addEventListener('click', () => {
          answers[i] = b.getAttribute('data-tf') === '1';
          el.querySelectorAll('[data-tf]').forEach((x) => x.classList.toggle('selected', x === b));
          Sound.play('select'); updateHead(); scrollToNext(i);
        }));
        if (q.type === 'mc') el.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
          answers[i] = b.getAttribute('data-opt');
          el.querySelectorAll('[data-opt]').forEach((x) => x.classList.toggle('selected', x === b));
          Sound.play('select'); updateHead(); scrollToNext(i);
        }));
        if (q.type === 'written') {
          const inp = el.querySelector('[data-w]');
          App.bindAccents(el, inp);
          inp.addEventListener('input', () => { answers[i] = inp.value; updateHead(); });
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const nx = body.querySelector('[data-q="' + (i + 1) + '"]');
              const ni = nx && nx.querySelector('[data-w]');
              if (ni) { ni.focus(); ni.scrollIntoView({ behavior: 'smooth', block: 'center' }); } else scrollToNext(i);
            }
          });
        }
        if (q.type === 'match') {
          let active = 0;
          const paint = () => {
            el.querySelectorAll('[data-slot]').forEach((s) => {
              const j = Number(s.getAttribute('data-slot'));
              const id = answers[i][j];
              const c = id && q.options.find((x) => x.id === id);
              s.classList.toggle('filled', !!c);
              s.classList.toggle('active', j === active);
              s.innerHTML = c ? App.sideHtml(c, q.sides.answer, { inline: true }) : (j === active ? 'Clique sur une réponse →' : 'Choisir une réponse');
            });
            const used = new Set(Object.values(answers[i]));
            el.querySelectorAll('[data-mopt]').forEach((o) => o.classList.toggle('used', used.has(o.getAttribute('data-mopt'))));
          };
          el.querySelectorAll('[data-slot]').forEach((s) => s.addEventListener('click', () => {
            const j = Number(s.getAttribute('data-slot'));
            if (answers[i][j] && active === j) { delete answers[i][j]; updateHead(); }
            active = j; paint();
          }));
          el.querySelectorAll('[data-mopt]').forEach((o) => o.addEventListener('click', () => {
            const id = o.getAttribute('data-mopt');
            Object.keys(answers[i]).forEach((k) => { if (answers[i][k] === id) delete answers[i][k]; });
            if (active == null || active >= q.items.length) active = 0;
            answers[i][active] = id;
            Sound.play('select');
            let nextEmpty = -1;
            for (let t = 1; t <= q.items.length; t++) { const j = (active + t) % q.items.length; if (!answers[i][j]) { nextEmpty = j; break; } }
            active = nextEmpty === -1 ? null : nextEmpty;
            paint(); updateHead();
            if (nextEmpty === -1) scrollToNext(i);
          }));
          paint();
        }
      });
      body.querySelector('[data-submit]').addEventListener('click', async () => {
        const left = qCount() - answeredCount();
        if (left > 0 && !(await U.confirm('Envoyer le test ?', 'Il reste ' + U.plural(left, 'question') + ' sans réponse. Elles seront comptées comme fausses.', 'Envoyer'))) return;
        grade();
      });
    }

    /* ---------- Correction ---------- */
    const sameText = (a, b, side) => a && b && (a.id === b.id || U.normalize(App.sideText(a, side)) === U.normalize(App.sideText(b, side)));

    function grade() {
      clearInterval(clockTimer);
      const duration = Date.now() - startTime;
      const items = [];
      questions.forEach((q, i) => {
        if (q.type === 'tf') items.push({ q, i, ok: answers[i] === q.truth, given: answers[i] });
        else if (q.type === 'mc') { const g = q.options.find((c) => c.id === answers[i]); items.push({ q, i, ok: sameText(g, q.card, q.sides.answer), given: g }); }
        else if (q.type === 'written') {
          const r = answers[i] ? U.check(answers[i], App.sideText(q.card, q.sides.answer), { ignoreAccents: Store.settings().ignoreAccents }) : { result: 'wrong' };
          items.push({ q, i, ok: r.result === 'correct', almost: r.result === 'almost', given: answers[i] || '' });
        } else q.items.forEach((c, j) => {
          const g = q.options.find((x) => x.id === answers[i][j]);
          items.push({ q, i, j, card: c, ok: sameText(g, c, q.sides.answer), given: g });
        });
      });
      items.forEach((it) => {
        const card = it.card || it.q.card;
        Store.record(set, card.id, it.ok, it.q.type === 'written' ? 'written' : 'mc');
      });
      graded = { items, duration };
      renderResults(true);
    }

    function renderResults(first) {
      const { items, duration } = graded;
      const okN = items.filter((x) => x.ok).length;
      const pct = Math.round((okN / items.length) * 100);
      if (first) {
        Sound.play(pct >= 80 ? 'win' : 'round');
        if (pct >= 90) U.confetti();
      }
      App.setHeadCount(main, 'Résultats');
      const msg = pct === 100 ? 'Parfait, tu maîtrises tout !' : pct >= 80 ? 'Excellent travail !' : pct >= 60 ? 'Pas mal, encore un petit effort !' : 'Continue de t\'entraîner, ça va venir !';
      const wrongCards = Array.from(new Set(items.filter((x) => !x.ok).map((x) => (x.card || x.q.card).id)));
      let html = '<div class="card card-pad"><div class="result-head">' +
        U.donut([{ value: okN, color: pct >= 60 ? 'var(--ok)' : 'var(--warn)' }, { value: items.length - okN, color: 'var(--bad)' }], 150, pct + ' %') +
        '<div style="flex:1;min-width:240px"><h2 style="font-size:26px">' + msg + '</h2>' +
        '<div class="row" style="margin-top:12px"><span class="test-badge ok">' + okN + ' correctes</span><span class="test-badge bad">' + (items.length - okN) + ' incorrectes</span><span class="chip">' + Icon('clock') + U.fmtClock(duration) + '</span></div>' +
        '<div class="row" style="margin-top:18px"><button class="btn btn-primary" data-new>' + Icon('refresh') + 'Nouveau test</button>' +
        (wrongCards.length ? '<button class="btn" data-retry>Retester les ' + U.plural(wrongCards.length, 'terme manqué', 'termes manqués') + '</button>' : '') +
        '<a class="btn" href="#/set/' + set.id + '/learn">' + Icon('learn') + 'Apprendre</a></div></div></div></div>' +
        '<h3 style="font-size:18px;margin-top:8px">Tes réponses</h3>';
      let n = 0;
      html += items.map((it, idx) => {
        n++;
        const q = it.q, card = it.card || q.card;
        const right = App.sideHtml(card, q.sides.answer, { inline: true });
        let you;
        if (q.type === 'tf') you = it.given == null ? '<span class="muted">Pas de réponse</span>' : (it.given ? 'Vrai' : 'Faux');
        else if (q.type === 'written') you = it.given ? U.esc(it.given) : '<span class="muted">Pas de réponse</span>';
        else you = it.given ? App.sideHtml(it.given, q.sides.answer, { inline: true }) : '<span class="muted">Pas de réponse</span>';
        return '<div class="q-card" style="animation:none"><div class="q-top"><span>' + TYPE_LABEL[q.type] + '</span><span class="spacer"></span><span class="test-badge ' + (it.ok ? 'ok' : 'bad') + '">' + (it.ok ? 'Correct' : 'Incorrect') + '</span><span class="num" style="margin-left:10px;color:var(--text-3)">' + n + '</span></div>' +
          '<div class="q-prompt" style="min-height:0;margin:10px 0 14px;font-size:20px"><div>' + U.esc(App.sideText(card, q.sides.prompt)) + '</div>' + (q.sides.prompt === 'def' && card.img ? '<img src="' + card.img + '" alt="">' : '') + '</div>' +
          (q.type === 'tf' ? '<div class="tf-candidate" style="font-size:16px;margin-bottom:10px">Proposition : ' + App.sideHtml(q.shown, q.sides.answer, { inline: true }) + '</div>' : '') +
          '<div class="review-ans"><div class="line ' + (it.ok ? 'you-ok' : 'you-bad') + '">' + Icon(it.ok ? 'check' : 'x') + '<div><small>Ta réponse</small>' + you + '</div></div>' +
          (!it.ok ? '<div class="line right">' + Icon('check') + '<div><small>Bonne réponse</small>' + (q.type === 'tf' ? (q.truth ? 'Vrai' : 'Faux') + ' — ' : '') + right + '</div></div>' : '') +
          (!it.ok && q.type === 'written' && it.given ? '<div><button class="link-btn" data-override="' + idx + '">' + (it.almost ? 'Presque ! ' : '') + 'J\'avais raison</button></div>' : '') +
          '</div></div>';
      }).join('');
      body.innerHTML = html;
      body.querySelector('[data-new]').addEventListener('click', () => { onlyCards = null; setup(); window.scrollTo(0, 0); });
      const rt = body.querySelector('[data-retry]');
      if (rt) rt.addEventListener('click', () => { onlyCards = set.cards.filter((c) => wrongCards.includes(c.id)); setup(); window.scrollTo(0, 0); });
      body.querySelectorAll('[data-override]').forEach((b) => b.addEventListener('click', () => {
        const it = items[Number(b.getAttribute('data-override'))];
        it.ok = true;
        Store.record(set, it.q.card.id, true, 'written');
        Sound.play('correct');
        const y = window.scrollY;
        renderResults(false);
        window.scrollTo(0, y);
      }));
      if (first) window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function onKey(e) {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Escape') App.go('/set/' + set.id);
    }
    document.addEventListener('keydown', onKey);
    setup();
    return () => { clearInterval(clockTimer); document.removeEventListener('keydown', onKey); };
  };
})();
