/* Jeu Météores : tape la réponse avant que le météore ne touche la planète. */
(function () {
  const V = window.Views;

  V.gravity = function (main, set) {
    const opts = Store.modeOpts('gravity', { difficulty: 'normal', answerWith: 'def', starredOnly: false });
    const BASE = { easy: 17, normal: 13, hard: 9 };
    let state = 'setup', meteors = [], score = 0, level = 1, lives = 3, hits = 0, raf = null, lastT = 0, lastSpawn = 0;
    let missed = new Map(), lastCard = null, space = null, input = null, pool = [], elapsed = 0;

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'gravity', { count: '' }) + '<div class="study-body" style="padding:0" data-body></div></div>';
    const body = main.querySelector('[data-body]');
    App.bindStudyHeader(main, set, 'gravity', () => { if (state === 'play') pause(); else setup(); });

    const best = () => (set.best && set.best.gravity) || 0;

    function setup() {
      state = 'setup';
      cancelAnimationFrame(raf);
      App.setHeadCount(main, 'Météores');
      const hasStar = set.cards.some((c) => c.starred);
      body.innerHTML = '<div class="study-inner" style="padding:20px"><div class="card game-start"><div class="big-ico" style="background:#3B3B98">' + Icon('gravity') + '</div>' +
        '<h2>Protège ta planète !</h2><p>Des météores tombent avec un mot. Tape la bonne réponse avant qu\'ils ne s\'écrasent. Trois impacts et c\'est perdu. Les mots ratés reviendront plus souvent.</p>' +
        (best() ? '<p style="margin-top:12px;font-weight:600;color:var(--text)">' + Icon('trophy') + ' Meilleur score : ' + best() + '</p>' : '') +
        '<div style="text-align:left;margin-top:18px">' +
        '<div class="opt-row"><div class="lbl">Difficulté</div><div class="seg" data-diff>' + [['easy', 'Débutant'], ['normal', 'Intermédiaire'], ['hard', 'Expert']].map((d) => '<button data-v="' + d[0] + '" class="' + (opts.difficulty === d[0] ? 'on' : '') + '">' + d[1] + '</button>').join('') + '</div></div>' +
        '<div class="opt-row"><div class="lbl">Répondre avec</div><div class="seg" data-aw>' + [['term', 'Terme'], ['def', 'Définition']].map((d) => '<button data-v="' + d[0] + '" class="' + (opts.answerWith === d[0] ? 'on' : '') + '">' + d[1] + '</button>').join('') + '</div></div>' +
        '<div class="opt-row"><div class="lbl">Favoris uniquement</div><label class="switch"><input type="checkbox" data-star ' + (opts.starredOnly ? 'checked' : '') + (hasStar ? '' : ' disabled') + '><span></span></label></div>' +
        '</div><div class="row"><button class="btn btn-primary btn-lg" data-go>Lancer la partie</button></div></div></div>';
      const seg = (sel, key) => body.querySelector(sel).addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        opts[key] = b.getAttribute('data-v');
        body.querySelectorAll(sel + ' button').forEach((x) => x.classList.toggle('on', x === b));
        Store.saveModeOpts('gravity', opts);
      });
      seg('[data-diff]', 'difficulty');
      seg('[data-aw]', 'answerWith');
      body.querySelector('[data-star]').addEventListener('change', (e) => { opts.starredOnly = e.target.checked; Store.saveModeOpts('gravity', opts); });
      body.querySelector('[data-go]').addEventListener('click', play);
    }

    function play() {
      pool = App.filterCards(set, opts.starredOnly).filter((c) => c.term && c.def);
      if (!pool.length) { U.toast('Aucune carte avec un terme et une définition', 'bad'); return; }
      state = 'play';
      meteors = []; score = 0; level = 1; lives = 3; hits = 0; missed = new Map(); lastCard = null; elapsed = 0; lastSpawn = -99;
      body.innerHTML = '<div class="space" data-space style="min-height:calc(100vh - 64px)"><div class="planet"></div>' +
        '<div class="space-hud"><span>Score <span data-score>0</span></span><span>Niveau <span data-level>1</span></span><span class="spacer"></span><span class="lives" data-lives></span>' +
        '<button class="icon-btn" style="color:#fff" data-pause title="Pause (Échap)">' + Icon('pause') + '</button></div>' +
        '<form class="space-input" data-form autocomplete="off"><input data-input placeholder="Tape la réponse puis Entrée" spellcheck="false" autocapitalize="off" lang="' + App.sideLang(set, opts.answerWith) + '"></form></div>';
      space = body.querySelector('[data-space]');
      input = body.querySelector('[data-input]');
      body.querySelector('[data-form]').addEventListener('submit', (e) => { e.preventDefault(); shoot(); });
      body.querySelector('[data-pause]').addEventListener('click', pause);
      renderLives();
      input.focus();
      banner('Niveau 1');
      lastT = performance.now();
      raf = requestAnimationFrame(loop);
    }

    const fallTime = () => Math.max(4.2, BASE[opts.difficulty] - (level - 1) * 1.15);
    const promptSide = () => App.other(opts.answerWith);

    function renderLives() {
      const el = body.querySelector('[data-lives]');
      if (el) el.innerHTML = [0, 1, 2].map((i) => '<span class="' + (i >= lives ? 'lost' : '') + '">' + Icon('heart') + '</span>').join('');
    }
    function hud() {
      body.querySelector('[data-score]').textContent = score;
      body.querySelector('[data-level]').textContent = level;
      App.setHeadCount(main, 'Score ' + score);
    }
    function banner(text) {
      const b = U.html('<div class="level-banner">' + U.esc(text) + '</div>');
      space.appendChild(b);
      setTimeout(() => b.remove(), 1600);
    }

    function pickCard() {
      const onScreen = new Set(meteors.map((m) => m.card.id));
      let cands = pool.filter((c) => !onScreen.has(c.id) && c !== lastCard);
      if (!cands.length) cands = pool.filter((c) => !onScreen.has(c.id));
      if (!cands.length) return null;
      const weights = cands.map((c) => 1 + (missed.get(c.id) || 0) * 2);
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < cands.length; i++) { r -= weights[i]; if (r <= 0) return cands[i]; }
      return cands[0];
    }

    function spawn() {
      const c = pickCard();
      if (!c) return;
      lastCard = c;
      const side = promptSide();
      const el = U.html('<div class="meteor">' + (side === 'def' && c.img ? '<img src="' + c.img + '" alt="">' : '') + U.esc(App.sideText(c, side)) + '</div>');
      space.appendChild(el);
      const W = space.clientWidth;
      const w = el.offsetWidth;
      const x = 20 + Math.random() * Math.max(10, W - w - 40);
      const m = { card: c, el, x, y: -el.offsetHeight - 10, h: el.offsetHeight };
      el.style.transform = 'translate(' + x + 'px,' + m.y + 'px)';
      meteors.push(m);
      lastSpawn = elapsed;
    }

    function loop(t) {
      if (state !== 'play') return;
      const dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      elapsed += dt;
      const H = space.clientHeight;
      const ground = H - 120;
      const speed = (ground + 60) / fallTime();
      const maxOnScreen = level >= 6 ? 3 : level >= 3 ? 2 : 1;
      if (!meteors.length || (meteors.length < maxOnScreen && elapsed - lastSpawn > fallTime() * 0.45)) spawn();
      for (const m of meteors.slice()) {
        m.y += speed * dt;
        m.el.style.transform = 'translate(' + m.x + 'px,' + m.y + 'px)';
        if (m.y + m.h >= ground) { impact(m); return; }
      }
      raf = requestAnimationFrame(loop);
    }

    function shoot() {
      const v = input.value;
      if (!v.trim() || state !== 'play') return;
      const target = meteors.find((m) => U.check(v, App.sideText(m.card, opts.answerWith), { ignoreAccents: Store.settings().ignoreAccents }).result === 'correct');
      if (!target) {
        input.classList.remove('bad'); void input.offsetWidth; input.classList.add('bad');
        Sound.play('buzz');
        return;
      }
      input.value = '';
      meteors = meteors.filter((m) => m !== target);
      const H = space.clientHeight;
      const bonus = Math.max(0, Math.round((1 - target.y / H) * 10));
      const pts = 10 * level + bonus;
      score += pts;
      hits++;
      Store.record(set, target.card.id, true, 'written');
      target.el.style.setProperty('--pos', 'translate(' + target.x + 'px,' + target.y + 'px)');
      target.el.classList.add('boom');
      Sound.play('zap');
      setTimeout(() => Sound.play('explode'), 60);
      const p = U.html('<div class="score-pop">+' + pts + '</div>');
      p.style.left = (target.x + target.el.offsetWidth / 2 - 14) + 'px';
      p.style.top = Math.max(50, target.y) + 'px';
      space.appendChild(p);
      setTimeout(() => { target.el.remove(); p.remove(); }, 900);
      if (hits % 8 === 0) { level++; Sound.play('levelUp'); banner('Niveau ' + level); }
      hud();
    }

    function impact(m) {
      state = 'impact';
      cancelAnimationFrame(raf);
      lives--;
      missed.set(m.card.id, (missed.get(m.card.id) || 0) + 1);
      Store.record(set, m.card.id, false, 'written');
      renderLives();
      Sound.play('impact');
      space.classList.remove('shake'); void space.offsetWidth; space.classList.add('shake');
      m.el.style.setProperty('--pos', 'translate(' + m.x + 'px,' + m.y + 'px)');
      m.el.classList.add('hit');
      meteors.filter((x) => x !== m).forEach((x) => { x.el.remove(); });
      meteors = [];
      setTimeout(() => m.el.remove(), 500);
      const answer = App.sideText(m.card, opts.answerWith);
      const lang = App.sideLang(set, opts.answerWith);
      const ov = U.html('<div class="space-overlay"><div class="panel"><h3 style="font-size:20px">' + (lives > 0 ? 'Impact ! Il te reste ' + U.plural(lives, 'vie') + '.' : 'Ta planète est détruite !') + '</h3>' +
        '<div class="compare" style="margin-top:16px"><div class="box" style="border-color:var(--border)"><small>' + App.sideLabel(promptSide()) + '</small><div class="v">' + U.esc(App.sideText(m.card, promptSide())) + '</div></div>' +
        '<div class="box right"><small>Réponse</small><div class="v">' + U.esc(answer) + '</div></div></div>' +
        (lives > 0 ? '<div class="q-sub" style="margin-top:16px">Recopie la réponse pour continuer</div><form class="write-row" data-retype autocomplete="off"><input class="answer-input" lang="' + lang + '" spellcheck="false" autocapitalize="off"></form>' + App.accentsBar(lang)
          : '<div class="row" style="margin-top:18px"><button class="btn btn-primary" data-over>Voir mon score</button></div>') + '</div></div>');
      space.appendChild(ov);
      if (lives > 0) {
        const inp = ov.querySelector('input');
        App.bindAccents(ov, inp);
        setTimeout(() => inp.focus(), 50);
        ov.querySelector('[data-retype]').addEventListener('submit', (e) => {
          e.preventDefault();
          if (U.check(inp.value, answer, { ignoreAccents: Store.settings().ignoreAccents }).result === 'correct') {
            ov.remove();
            Sound.play('pop');
            state = 'play';
            input.value = '';
            input.focus();
            lastT = performance.now();
            lastSpawn = elapsed;
            raf = requestAnimationFrame(loop);
          } else { inp.classList.remove('bad'); void inp.offsetWidth; inp.classList.add('bad'); Sound.play('buzz'); }
        });
      } else {
        const b = ov.querySelector('[data-over]');
        b.addEventListener('click', gameOver);
        setTimeout(() => b.focus(), 50);
      }
    }

    function pause() {
      if (state !== 'play') return;
      state = 'paused';
      cancelAnimationFrame(raf);
      const ov = U.html('<div class="space-overlay"><div class="panel" style="text-align:center"><h3 style="font-size:22px">Pause</h3><p class="muted" style="margin-top:6px">Score : ' + score + ' · Niveau ' + level + '</p>' +
        '<div class="row" style="justify-content:center;margin-top:20px"><button class="btn btn-primary" data-resume>' + Icon('play') + 'Reprendre</button><button class="btn" data-quit>Abandonner</button></div></div></div>');
      space.appendChild(ov);
      const resume = () => {
        ov.remove(); state = 'play'; input.focus(); lastT = performance.now(); raf = requestAnimationFrame(loop);
      };
      ov.querySelector('[data-resume]').addEventListener('click', resume);
      ov.querySelector('[data-quit]').addEventListener('click', () => { ov.remove(); gameOver(); });
      ov.querySelector('[data-resume]').focus();
      ov._resume = resume;
    }

    function gameOver() {
      state = 'over';
      cancelAnimationFrame(raf);
      const prev = best();
      const record = score > prev;
      if (record) Store.setBest(set.id, 'gravity', score);
      Sound.play(record ? 'win' : 'round');
      if (record && score > 0) U.confetti();
      App.setHeadCount(main, 'Score ' + score);
      const missedCards = pool.filter((c) => missed.has(c.id));
      body.innerHTML = '<div class="study-inner" style="padding:20px"><div class="card game-start"><div class="big-ico" style="background:' + (record ? '#F2B01E' : '#3B3B98') + '">' + Icon(record ? 'trophy' : 'gravity') + '</div>' +
        '<h2>' + (record ? 'Nouveau record !' : 'Partie terminée') + '</h2>' +
        '<p>Score : <b style="color:var(--text);font-size:20px">' + score + '</b> · niveau ' + level + ' atteint · ' + U.plural(hits, 'météore détruit', 'météores détruits') + '</p>' +
        (!record && prev ? '<p>Meilleur score : ' + prev + '</p>' : '') +
        (missedCards.length ? '<div style="text-align:left;margin-top:18px"><b>À revoir</b><div class="round-list">' + missedCards.map((c) => '<div class="round-item"><span class="st bad">' + Icon('refresh') + '</span><span class="tt">' + U.esc(c.term) + '</span><span class="dd">' + U.esc(c.def) + '</span></div>').join('') + '</div></div>' : '') +
        '<div class="row"><button class="btn btn-primary btn-lg" data-again>' + Icon('refresh') + 'Rejouer</button><button class="btn btn-lg" data-setup>Réglages</button></div></div></div>';
      body.querySelector('[data-again]').addEventListener('click', play);
      body.querySelector('[data-setup]').addEventListener('click', setup);
    }

    function onKey(e) {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (state === 'play') pause();
        else if (state === 'paused') { const ov = space && space.querySelector('.space-overlay'); if (ov && ov._resume) ov._resume(); }
        else if (state !== 'impact') App.go('/set/' + set.id);
      }
    }
    function onVis() { if (document.hidden && state === 'play') pause(); }
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVis);
    setup();
    return () => { state = 'gone'; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); };
  };
})();
