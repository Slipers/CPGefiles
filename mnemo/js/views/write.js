/* Mode Écrire : taper chaque réponse ; les erreurs reviennent à la manche suivante. */
(function () {
  const V = window.Views;

  V.write = function (main, set) {
    const opts = Store.modeOpts('write', { answerWith: 'def', starredOnly: false, audio: false, shuffle: true });
    let all = [], queue = [], ok = [], bad = [], roundNo = 1, firstRoundScore = null, current = null, state = 'idle', timer = null;

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'write', { count: '' }) +
      '<div class="study-body"><div class="write-layout"><aside class="write-side" data-side></aside><div data-body></div></div></div></div>';
    const body = main.querySelector('[data-body]');
    const side = main.querySelector('[data-side]');
    App.bindStudyHeader(main, set, 'write', openOptions);

    function start() {
      all = App.filterCards(set, opts.starredOnly);
      queue = opts.shuffle ? U.shuffle(all) : all.slice();
      ok = []; bad = []; roundNo = 1; firstRoundScore = null;
      ask();
    }
    function sideHtml() {
      const total = queue.length + ok.length + bad.length;
      side.innerHTML = '<div class="wstat"><div class="n">' + queue.length + '</div><div class="t">Restants</div></div>' +
        '<div class="wstat bad"><div class="n">' + bad.length + '</div><div class="t">Incorrects</div></div>' +
        '<div class="wstat ok"><div class="n">' + ok.length + '</div><div class="t">Corrects</div></div>' +
        '<div class="progress-line" style="margin-top:4px"><i style="width:' + (total ? ((ok.length + bad.length) / total * 100) : 0) + '%"></i></div>';
      App.setHeadCount(main, 'Manche ' + roundNo);
    }

    function ask() {
      clearTimeout(timer);
      V.Q.clearBar();
      sideHtml();
      if (!queue.length) return roundEnd();
      const c = queue[0];
      const sides = App.pickSides(opts.answerWith);
      current = { card: c, sides };
      const lang = App.sideLang(set, sides.answer);
      body.innerHTML = '<div class="q-card">' + V.Q.top(set, c, sides.prompt) + V.Q.prompt(c, sides.prompt) +
        '<div data-fb></div><div class="q-sub">Écris ' + (sides.answer === 'term' ? 'le terme' : 'la définition') + '</div>' +
        '<form class="write-row" data-form autocomplete="off"><input class="answer-input" data-input lang="' + lang + '" placeholder="Saisis la réponse" spellcheck="false" autocapitalize="off"><button class="btn btn-primary btn-lg">Répondre</button></form>' +
        App.accentsBar(lang) +
        '<div class="q-foot"><button class="link-btn" data-dunno>Je ne sais pas</button></div></div>';
      V.Q.bindSpeak(body, set, c);
      const input = body.querySelector('[data-input]');
      App.bindAccents(body, input);
      body.querySelector('[data-form]').addEventListener('submit', (e) => { e.preventDefault(); submit(input.value, false); });
      body.querySelector('[data-dunno]').addEventListener('click', () => submit('', true));
      setTimeout(() => input.focus(), 30);
      state = 'question';
      if (opts.audio) Speech.speak(App.sideText(c, sides.prompt), App.sideLang(set, sides.prompt));
    }

    function submit(value, dunno) {
      if (state !== 'question') return;
      const { card, sides } = current;
      const answer = App.sideText(card, sides.answer);
      if (!dunno && !value.trim()) return;
      const r = dunno ? { result: 'wrong' } : U.check(value, answer, { ignoreAccents: Store.settings().ignoreAccents });
      const input = body.querySelector('[data-input]');
      if (r.result === 'correct') {
        state = 'auto';
        input.classList.add('ok'); input.disabled = true;
        Sound.play('correct');
        Store.record(set, card.id, true, 'written');
        body.querySelector('[data-fb]').innerHTML = '<div class="q-feedback ok">' + Icon('check') + App.praise() + '</div>';
        timer = setTimeout(() => { queue.shift(); ok.push(card); ask(); }, 800);
        return;
      }
      state = 'retype';
      const almost = r.result === 'almost';
      Sound.play(almost ? 'almost' : 'wrong');
      body.querySelector('[data-fb]').innerHTML = '<div class="q-feedback ' + (almost ? 'warn' : 'bad') + '">' + Icon(almost ? 'info' : 'x') +
        (dunno ? 'Voici la réponse.' : almost ? U.almostMsg(r) : 'Incorrect') + '</div>';
      const lang = App.sideLang(set, sides.answer);
      body.querySelector('[data-form]').outerHTML = V.Q.compare(value, answer, dunno) +
        '<div class="q-sub" style="margin-top:18px">Recopie la bonne réponse pour continuer</div>' +
        '<form class="write-row" data-form2 autocomplete="off"><input class="answer-input" data-input2 lang="' + lang + '" placeholder="Recopie la réponse" spellcheck="false" autocapitalize="off"><button class="btn btn-primary btn-lg">Valider</button></form>';
      const acc = body.querySelector('[data-accents]');
      if (acc) body.querySelector('[data-form2]').after(acc);
      const in2 = body.querySelector('[data-input2]');
      App.bindAccents(body, in2);
      body.querySelector('.q-foot').innerHTML = (dunno ? '' : '<button class="link-btn" data-override>J\'avais raison</button><span style="width:20px"></span>') + '<button class="link-btn" data-skip style="color:var(--text-2)">Passer</button>';
      hydrateIcons(body);
      const fail = () => { queue.shift(); bad.push(card); Store.record(set, card.id, false, 'written'); ask(); };
      body.querySelector('[data-form2]').addEventListener('submit', (e) => {
        e.preventDefault();
        if (U.check(in2.value, answer, { ignoreAccents: Store.settings().ignoreAccents }).result === 'correct') { Sound.play('pop'); fail(); }
        else { in2.classList.remove('bad'); void in2.offsetWidth; in2.classList.add('bad'); Sound.play('buzz'); }
      });
      body.querySelector('[data-skip]').addEventListener('click', fail);
      const ov = body.querySelector('[data-override]');
      if (ov) ov.addEventListener('click', () => { Store.record(set, card.id, true, 'written'); Sound.play('correct'); queue.shift(); ok.push(card); ask(); });
      setTimeout(() => in2.focus(), 30);
    }

    function roundEnd() {
      state = 'round';
      const total = ok.length + bad.length;
      const pct = total ? Math.round(ok.length / total * 100) : 0;
      if (firstRoundScore == null) firstRoundScore = pct;
      if (!bad.length) {
        Sound.play('win'); U.confetti();
        body.innerHTML = '<div class="end-screen" style="margin-top:0"><h2>Terminé ! Tu as tout écrit correctement.</h2>' +
          '<div class="donut-wrap" style="margin-top:22px">' + U.donut([{ value: firstRoundScore, color: 'var(--ok)' }, { value: 100 - firstRoundScore, color: 'var(--bad)' }], 130, firstRoundScore + ' %', '1re manche') +
          '<div class="legend"><span>Score de la 1re manche<b>' + firstRoundScore + ' %</b></span><span>Manches nécessaires<b>' + roundNo + '</b></span></div></div>' +
          '<div class="row" style="margin-top:26px"><button class="btn btn-primary btn-lg" data-restart>' + Icon('refresh') + 'Recommencer</button><a class="btn btn-lg" href="#/set/' + set.id + '/test">Faire un test</a></div></div>';
        body.querySelector('[data-restart]').addEventListener('click', start);
        return;
      }
      Sound.play('round');
      body.innerHTML = '<div class="end-screen" style="margin-top:0"><h2>Manche ' + roundNo + ' : ' + pct + ' % de bonnes réponses</h2>' +
        '<p class="muted" style="margin-top:6px">' + ok.length + ' correctes · ' + bad.length + ' incorrectes</p>' +
        '<div class="row" style="margin-top:20px"><button class="btn btn-primary btn-lg" data-next>Manche ' + (roundNo + 1) + ' : ' + U.plural(bad.length, 'terme') + ' ' + Icon('arrowRight') + '</button><span class="small muted"><kbd>Entrée</kbd></span></div>' +
        '<h3 style="font-size:16px;margin-top:26px">À revoir</h3><div class="round-list">' +
        bad.map((c) => '<div class="round-item"><span class="st bad">' + Icon('x') + '</span><span class="tt">' + U.esc(c.term) + '</span><span class="dd">' + U.esc(c.def) + '</span></div>').join('') + '</div></div>';
      body.querySelector('[data-next]').addEventListener('click', nextRound);
    }
    function nextRound() {
      roundNo++;
      queue = U.shuffle(bad);
      ok = []; bad = [];
      ask();
    }

    function openOptions() {
      const hasStar = set.cards.some((c) => c.starred);
      App.optionsModal('Options', [
        { type: 'seg', key: 'answerWith', label: 'Répondre avec', value: opts.answerWith, choices: [['term', 'Terme'], ['def', 'Définition'], ['both', 'Les deux']] },
        { type: 'switch', key: 'shuffle', label: 'Mélanger', value: opts.shuffle },
        { type: 'switch', key: 'starredOnly', label: 'Favoris uniquement', value: opts.starredOnly, disabled: !hasStar, hint: hasStar ? '' : 'Aucun favori dans cet ensemble' },
        { type: 'switch', key: 'audio', label: 'Lire la question à voix haute', value: opts.audio },
        { type: 'switch', key: 'ignoreAccents', label: 'Ignorer les accents', value: Store.settings().ignoreAccents },
        { type: 'button', label: 'Recommencer depuis le début', button: 'Recommencer', onClick: (m) => { m.close(); start(); } },
      ], (k, v) => {
        if (k === 'ignoreAccents') { Store.set('ignoreAccents', v); return; }
        opts[k] = v; Store.saveModeOpts('write', opts);
        if (k !== 'audio') start();
      });
    }

    function onKey(e) {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Escape') { App.go('/set/' + set.id); return; }
      if (state === 'round' && e.key === 'Enter' && bad.length) { e.preventDefault(); nextRound(); }
      if (state === 'auto' && e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); queue.shift(); ok.push(current.card); ask(); }
    }
    document.addEventListener('keydown', onKey);
    start();
    return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); };
  };
})();
