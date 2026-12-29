/* Mode Apprendre : manches de questions, QCM puis réponses écrites, jusqu'à la maîtrise. */
(function () {
  const V = window.Views;

  /* ---------- Briques réutilisées par Apprendre, Écrire et Test ---------- */
  V.Q = {
    top(set, card, side, extra) {
      return '<div class="q-top"><span>' + App.sideLabel(side) + '</span>' + App.speakBtn(set, side, card) + '<span class="spacer"></span>' + (extra || '') + '</div>';
    },
    prompt(card, side) {
      const txt = App.sideText(card, side);
      const img = side === 'def' && card.img ? '<img src="' + card.img + '" alt="">' : '';
      return '<div class="q-prompt"><div>' + U.esc(txt) + '</div>' + img + '</div>';
    },
    bindSpeak(root, set, card) {
      root.querySelectorAll('[data-speak]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const side = b.getAttribute('data-speak');
        Speech.speak(App.sideText(card, side), App.sideLang(set, side));
      }));
    },
    options(set, card, side, n) {
      const list = U.shuffle([card].concat(App.distractors(set, card, side, (n || 4) - 1)));
      return list;
    },
    optionHtml(c, side, i) {
      return '<button class="mc-opt" data-opt="' + c.id + '"><span class="k">' + (i + 1) + '</span><span>' + App.sideHtml(c, side, { inline: true }) + '</span></button>';
    },
    continueBar(html) {
      document.querySelectorAll('.continue-bar').forEach((x) => x.remove());
      const bar = U.html('<div class="continue-bar">' + html + '</div>');
      document.body.appendChild(bar);
      hydrateIcons(bar);
      return bar;
    },
    clearBar() { document.querySelectorAll('.continue-bar').forEach((x) => x.remove()); },
    compare(you, right, dunno) {
      return '<div class="compare">' + (dunno ? '<div class="box you"><small>Passée</small><div class="v muted">Tu n\'as pas répondu</div></div>' : '<div class="box you"><small>Ta réponse</small><div class="v">' + U.esc(you) + '</div></div>') +
        '<div class="box right"><small>Bonne réponse</small><div class="v">' + U.esc(right) + '</div></div></div>';
    },
  };

  V.learn = function (main, set) {
    const opts = Store.modeOpts('learn', { answerWith: 'def', mc: true, written: true, starredOnly: false, audio: false, roundSize: 7 });
    let pool = [], round = [], queue = [], results = new Map(), attempts = new Map();
    let roundNo = 0, streak = 0, state = 'idle', current = null, keyHandler = null, timer = null;

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'learn', { count: '' }) +
      '<div class="study-body"><div class="study-inner" data-body></div></div></div>';
    const body = main.querySelector('[data-body]');
    App.bindStudyHeader(main, set, 'learn', openOptions);

    const lvl = (c) => Store.level(set, c.id);
    const remaining = () => pool.filter((c) => lvl(c) < 3);
    const nextType = (c) => (!opts.mc ? 'written' : !opts.written ? 'mc' : (lvl(c) >= 2 ? 'written' : 'mc'));
    const accentOpts = () => ({ ignoreAccents: Store.settings().ignoreAccents });

    function progressHtml() {
      const m = pool.filter((c) => lvl(c) === 3).length;
      const f = pool.filter((c) => { const l = lvl(c); return l === 1 || l === 2; }).length;
      return '<div class="learn-progress"><span class="lbl0">' + m + '</span><div class="bar" title="' + m + ' maîtrisés, ' + f + ' en cours"><i class="m" style="width:' + (m / pool.length * 100) + '%"></i><i class="f" style="width:' + (f / pool.length * 100) + '%"></i></div><span class="lbl">' + pool.length + ' termes</span></div>';
    }

    function start() {
      pool = App.filterCards(set, opts.starredOnly);
      roundNo = 0;
      if (!remaining().length) return done(true);
      newRound();
    }
    function newRound() {
      roundNo++;
      const rem = remaining();
      const inProg = U.shuffle(rem.filter((c) => lvl(c) > 0));
      const fresh = rem.filter((c) => lvl(c) === 0);
      round = U.shuffle(inProg.concat(fresh).slice(0, opts.roundSize));
      queue = round.slice();
      results = new Map(); attempts = new Map();
      App.setHeadCount(main, 'Manche ' + roundNo);
      ask();
    }

    function ask() {
      V.Q.clearBar();
      clearTimeout(timer);
      if (!queue.length) return roundEnd();
      const c = queue[0];
      const type = nextType(c);
      const sides = App.pickSides(opts.answerWith);
      current = { card: c, type, sides, answered: false };
      if (type === 'mc') renderMC(); else renderWritten();
      if (opts.audio) Speech.speak(App.sideText(c, sides.prompt), App.sideLang(set, sides.prompt));
    }

    const streakHtml = () => (streak >= 3 ? '<span class="streak-pop">' + Icon('flame') + streak + '</span>' : '');

    function renderMC() {
      const { card, sides } = current;
      const optsList = V.Q.options(set, card, sides.answer, 4);
      current.optsList = optsList;
      body.innerHTML = progressHtml() + '<div class="q-card">' + streakHtml() + V.Q.top(set, card, sides.prompt) + V.Q.prompt(card, sides.prompt) +
        '<div data-fb></div><div class="q-sub">Choisis la bonne réponse</div>' +
        '<div class="mc-grid">' + optsList.map((c, i) => V.Q.optionHtml(c, sides.answer, i)).join('') + '</div>' +
        '<div class="q-foot"><button class="link-btn" data-dunno>Je ne sais pas</button></div></div>';
      V.Q.bindSpeak(body, set, card);
      body.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => chooseMC(b.getAttribute('data-opt'))));
      body.querySelector('[data-dunno]').addEventListener('click', () => chooseMC(null));
      state = 'question';
    }
    function chooseMC(id) {
      if (state !== 'question') return;
      state = 'feedback';
      const { card } = current;
      const ok = id === card.id || (id && U.normalize(App.sideText(current.optsList.find((x) => x.id === id), current.sides.answer)) === U.normalize(App.sideText(card, current.sides.answer)));
      body.querySelectorAll('[data-opt]').forEach((b) => {
        const bid = b.getAttribute('data-opt');
        b.disabled = true;
        if (bid === card.id) b.classList.add('correct');
        else if (bid === id) b.classList.add('wrong');
        else b.classList.add('dim');
      });
      body.querySelector('.q-foot').innerHTML = '';
      feedback(ok, id === null);
    }

    function renderWritten() {
      const { card, sides } = current;
      const lang = App.sideLang(set, sides.answer);
      body.innerHTML = progressHtml() + '<div class="q-card">' + streakHtml() + V.Q.top(set, card, sides.prompt) + V.Q.prompt(card, sides.prompt) +
        '<div data-fb></div><div class="q-sub">Ta réponse (' + U.esc(App.sideLabel(sides.answer).toLowerCase()) + ')</div>' +
        '<form class="write-row" data-form autocomplete="off"><input class="answer-input" data-input lang="' + lang + '" placeholder="Saisis la réponse" spellcheck="false" autocapitalize="off"><button class="btn btn-primary btn-lg">Répondre</button></form>' +
        App.accentsBar(lang) +
        '<div class="q-foot"><button class="link-btn" data-dunno>Je ne sais pas</button></div></div>';
      V.Q.bindSpeak(body, set, card);
      const input = body.querySelector('[data-input]');
      App.bindAccents(body, input);
      body.querySelector('[data-form]').addEventListener('submit', (e) => { e.preventDefault(); submitWritten(input.value, false); });
      body.querySelector('[data-dunno]').addEventListener('click', () => submitWritten('', true));
      setTimeout(() => input.focus(), 30);
      state = 'question';
    }
    function submitWritten(value, dunno) {
      if (state !== 'question') return;
      const { card, sides } = current;
      const answer = App.sideText(card, sides.answer);
      if (!dunno && !value.trim()) { body.querySelector('[data-input]').focus(); return; }
      state = 'feedback';
      const r = dunno ? { result: 'wrong' } : U.check(value, answer, accentOpts());
      const input = body.querySelector('[data-input]');
      input.disabled = true;
      body.querySelector('.q-foot').innerHTML = '';
      const acc = body.querySelector('[data-accents]'); if (acc) acc.remove();
      if (r.result === 'correct') { input.classList.add('ok'); feedback(true, false); return; }
      body.querySelector('[data-form]').outerHTML = V.Q.compare(value, answer, dunno);
      feedback(false, dunno, r, value);
    }

    function feedback(ok, dunno, r, typed) {
      const { card, type } = current;
      const fb = body.querySelector('[data-fb]');
      if (ok) {
        streak++;
        commit(true);
        Sound.play('correct', streak);
        fb.innerHTML = '<div class="q-feedback ok">' + Icon('check') + App.praise() + (streak >= 3 ? ' · série de ' + streak : '') + '</div>';
        const sp = body.querySelector('.streak-pop');
        if (sp) sp.outerHTML = streakHtml(); else if (streak >= 3) body.querySelector('.q-card').insertAdjacentHTML('afterbegin', streakHtml());
        hydrateIcons(fb);
        timer = setTimeout(next, type === 'mc' ? 900 : 1100);
        state = 'auto';
        return;
      }
      streak = 0;
      const almost = r && r.result === 'almost';
      Sound.play(almost ? 'almost' : 'wrong');
      const msg = dunno ? 'Pas de souci, voici la réponse. Tu la reverras bientôt.' : almost ? U.almostMsg(r) : App.encourage();
      fb.innerHTML = '<div class="q-feedback ' + (almost ? 'warn' : 'bad') + '">' + Icon(almost ? 'info' : 'x') + U.esc(msg) + '</div>';
      hydrateIcons(fb);
      const bar = V.Q.continueBar('<span>Appuie sur une touche pour continuer</span>' +
        (type === 'written' && !dunno ? '<button class="btn ' + (almost ? 'btn-soft' : 'btn-ghost') + '" data-override>J\'avais raison</button>' : '') +
        '<button class="btn btn-primary" data-continue>Continuer</button>');
      bar.querySelector('[data-continue]').addEventListener('click', () => { commit(false); next(); });
      const ov = bar.querySelector('[data-override]');
      if (ov) ov.addEventListener('click', () => { streak = 1; commit(true); Sound.play('correct'); U.toast('Réponse comptée comme juste', 'ok'); next(); });
      bar.querySelector('[data-continue]').focus();
      state = 'wrong';
    }

    function commit(ok) {
      const { card, type } = current;
      if (current.answered) return;
      current.answered = true;
      let level = null;
      if (ok) {
        const l = lvl(card);
        if (type === 'mc') level = opts.written ? Math.max(l, 2) : (l >= 2 ? 3 : 2);
        else level = 3;
        if (l === 3) level = 3;
      }
      Store.record(set, card.id, ok, type === 'mc' ? 'mc' : 'written', ok ? { level } : null);
      if (!results.has(card.id)) results.set(card.id, ok);
      queue.shift();
      const n = (attempts.get(card.id) || 0) + 1;
      attempts.set(card.id, n);
      if (!ok && n < 3) queue.push(card);
    }

    function next() {
      clearTimeout(timer);
      if (current && !current.answered) commit(false);
      ask();
    }

    function roundEnd() {
      V.Q.clearBar();
      state = 'round';
      const rem = remaining().length;
      if (!rem) return done(false);
      Sound.play('round');
      const m = pool.length - rem;
      const items = round.map((c) => {
        const ok = results.get(c.id);
        return '<div class="round-item"><span class="st ' + (ok ? 'ok' : 'bad') + '">' + Icon(ok ? 'check' : 'refresh') + '</span><span class="tt">' + U.esc(c.term) + '</span><span class="dd">' + U.esc(c.def) + '</span></div>';
      }).join('');
      const okCount = round.filter((c) => results.get(c.id)).length;
      body.innerHTML = '<div class="end-screen" style="margin-top:0">' + progressHtml() +
        '<h2>' + (okCount === round.length ? 'Sans faute, bravo !' : 'Beau travail, continue comme ça !') + '</h2>' +
        '<p class="muted" style="margin-top:6px">Manche ' + roundNo + ' terminée · ' + okCount + ' / ' + round.length + ' du premier coup · ' + m + ' / ' + pool.length + ' termes maîtrisés</p>' +
        '<div class="row" style="margin-top:20px"><button class="btn btn-primary btn-lg" data-next-round>Continuer ' + Icon('arrowRight') + '</button><span class="small muted">ou appuie sur <kbd>Entrée</kbd></span></div>' +
        '<h3 style="font-size:16px;margin-top:28px">Termes étudiés dans cette manche</h3><div class="round-list">' + items + '</div></div>';
      body.querySelector('[data-next-round]').addEventListener('click', newRound);
    }

    function done(already) {
      V.Q.clearBar();
      state = 'done';
      App.setHeadCount(main, 'Terminé');
      if (!already) { Sound.play('win'); U.confetti(); }
      body.innerHTML = '<div class="end-screen">' + (pool.length ? progressHtml() : '') +
        '<h2>' + (already ? 'Tu as déjà maîtrisé tous ces termes !' : 'Félicitations ! Tu as maîtrisé les ' + U.plural(pool.length, 'terme') + '. 🎉') + '</h2>' +
        '<p class="muted" style="margin-top:8px">Vérifie que tout est bien ancré avec un test, ou détends-toi avec un jeu.</p>' +
        '<div class="next-steps" style="margin-top:24px;max-width:540px">' +
        '<a class="step-btn primary m-test" href="#/set/' + set.id + '/test"><span class="mode-ico">' + Icon('test') + '</span><span>Faire un test<small>Questions variées, note sur 100</small></span></a>' +
        '<a class="step-btn m-match" href="#/set/' + set.id + '/match"><span class="mode-ico">' + Icon('match') + '</span><span>Jouer à Associer<small>Bats ton record de vitesse</small></span></a>' +
        '<button class="step-btn" data-restart>' + Icon('refresh') + '<span>Recommencer l\'apprentissage<small>Remet ces termes à zéro</small></span></button></div></div>';
      body.querySelector('[data-restart]').addEventListener('click', () => {
        Store.resetProgress(set.id, pool.map((c) => c.id));
        start();
      });
    }

    function openOptions() {
      const hasStar = set.cards.some((c) => c.starred);
      App.optionsModal('Options', [
        { type: 'switch', key: 'mc', label: 'Questions à choix multiples', value: opts.mc },
        { type: 'switch', key: 'written', label: 'Questions écrites', value: opts.written },
        { type: 'seg', key: 'answerWith', label: 'Répondre avec', value: opts.answerWith, choices: [['term', 'Terme'], ['def', 'Définition'], ['both', 'Les deux']] },
        { type: 'seg', key: 'roundSize', label: 'Questions par manche', value: opts.roundSize, choices: [[5, '5'], [7, '7'], [10, '10'], [15, '15']] },
        { type: 'switch', key: 'starredOnly', label: 'Favoris uniquement', value: opts.starredOnly, disabled: !hasStar, hint: hasStar ? '' : 'Aucun favori dans cet ensemble' },
        { type: 'switch', key: 'audio', label: 'Lire la question à voix haute', value: opts.audio },
        { type: 'switch', key: 'ignoreAccents', label: 'Ignorer les accents', hint: 'Dans les réponses écrites', value: Store.settings().ignoreAccents },
        { type: 'button', label: 'Réinitialiser la progression', button: 'Réinitialiser', cls: 'btn-danger', onClick: (m) => { m.close(); Store.resetProgress(set.id); start(); U.toast('Progression réinitialisée'); } },
      ], (k, v, m) => {
        if (k === 'ignoreAccents') { Store.set('ignoreAccents', v); return; }
        if ((k === 'mc' || k === 'written') && !v && !(k === 'mc' ? opts.written : opts.mc)) {
          U.toast('Garde au moins un type de question', 'bad');
          m.close(); openOptions(); return;
        }
        opts[k] = v;
        Store.saveModeOpts('learn', opts);
        if (k !== 'audio') start();
      });
    }

    keyHandler = (e) => {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Escape') { App.go('/set/' + set.id); return; }
      if (state === 'question' && current && current.type === 'mc' && !U.isTyping(e)) {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= (current.optsList || []).length) { e.preventDefault(); chooseMC(current.optsList[n - 1].id); }
        return;
      }
      if (state === 'wrong') {
        if (e.target.closest && e.target.closest('[data-override]')) return;
        if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
        e.preventDefault(); commit(false); next();
        return;
      }
      if (state === 'auto' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); return; }
      if (state === 'round' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); newRound(); }
    };
    document.addEventListener('keydown', keyHandler);

    start();
    return () => { clearTimeout(timer); V.Q.clearBar(); document.removeEventListener('keydown', keyHandler); };
  };
})();
