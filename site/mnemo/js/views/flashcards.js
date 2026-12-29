/* Mode Cartes : retourner, naviguer, suivre sa progression, balayer, lecture automatique. */
(function () {
  const V = window.Views;

  V.flashcards = function (main, set) {
    const opts = Store.modeOpts('flashcards', { front: 'term', shuffle: false, starredOnly: false, track: false, audio: false });
    let deck = [], idx = 0, flipped = false;
    let know = [], learning = [], history = [];
    let auto = null, ended = false, round = 1;

    function buildDeck(cards) {
      deck = cards || App.filterCards(set, opts.starredOnly);
      if (opts.shuffle) deck = U.shuffle(deck);
      idx = 0; flipped = false; know = []; learning = []; history = []; ended = false;
    }
    buildDeck();

    main.innerHTML = '<div class="study">' + App.studyHeader(set, 'flashcards', { count: '' }) +
      '<div class="study-body"><div class="fc-wrap" data-wrap></div></div></div>';
    const wrap = main.querySelector('[data-wrap]');
    App.bindStudyHeader(main, set, 'flashcards', openOptions);

    function layout() {
      wrap.innerHTML = (opts.track ? '<div class="track-counters"><div class="c"><span class="pill learning" data-n-learning>' + learning.length + '</span>En cours d\'apprentissage</div><div class="c">Je connais<span class="pill know" data-n-know>' + know.length + '</span></div></div>' : '') +
        '<div class="fc-stage" data-stage></div>' +
        '<div class="progress-line" style="margin-top:16px"><i data-prog></i></div>' +
        '<div class="fc-controls">' +
        '<div class="left"><label class="switch" title="Suivre la progression"><input type="checkbox" data-track ' + (opts.track ? 'checked' : '') + '><span></span></label><span>Suivre la progression</span></div>' +
        '<div class="center">' +
        (opts.track ? '<button class="nav-circle learning" data-left title="En cours d\'apprentissage (←)">' + Icon('x') + '</button>' : '<button class="nav-circle" data-left title="Précédente (←)">' + Icon('arrowLeft') + '</button>') +
        '<span class="fc-count" data-count></span>' +
        (opts.track ? '<button class="nav-circle know" data-right title="Je connais (→)">' + Icon('check') + '</button>' : '<button class="nav-circle" data-right title="Suivante (→)">' + Icon('arrowRight') + '</button>') +
        '</div>' +
        '<div class="right">' +
        (opts.track ? '<button class="icon-btn" data-undo title="Annuler (Ctrl+Z)">' + Icon('undo') + '</button>' : '<button class="icon-btn" data-play title="Lecture automatique">' + Icon(auto ? 'pause' : 'play') + '</button>') +
        '<button class="icon-btn ' + (opts.shuffle ? 'on' : '') + '" data-shuffle title="Mélanger">' + Icon('shuffle') + '</button>' +
        '<button class="icon-btn ' + (opts.audio ? 'on' : '') + '" data-audio title="Lire l\'audio automatiquement">' + Icon(opts.audio ? 'volume' : 'volumeOff') + '</button>' +
        '</div></div>' +
        '<div class="kbd-hint"><kbd>Espace</kbd> retourner · <kbd>←</kbd> <kbd>→</kbd> ' + (opts.track ? 'en cours / je connais' : 'précédente / suivante') + (opts.track ? ' · <kbd>Ctrl</kbd>+<kbd>Z</kbd> annuler' : '') + ' · <kbd>S</kbd> favori · <kbd>L</kbd> écouter</div>';
      wrap.querySelector('[data-track]').addEventListener('change', (e) => { opts.track = e.target.checked; save(); stopAuto(); buildDeck(); layout(); render(); });
      wrap.querySelector('[data-left]').addEventListener('click', () => left());
      wrap.querySelector('[data-right]').addEventListener('click', () => right());
      const u = wrap.querySelector('[data-undo]'); if (u) u.addEventListener('click', undo);
      const p = wrap.querySelector('[data-play]'); if (p) p.addEventListener('click', toggleAuto);
      wrap.querySelector('[data-shuffle]').addEventListener('click', () => {
        opts.shuffle = !opts.shuffle; save();
        const rest = deck.slice(idx);
        const done = deck.slice(0, idx);
        deck = done.concat(opts.shuffle ? U.shuffle(rest) : set.cards.filter((c) => rest.includes(c)));
        layout(); render('next');
        U.toast(opts.shuffle ? 'Cartes mélangées' : 'Ordre original rétabli');
      });
      wrap.querySelector('[data-audio]').addEventListener('click', () => { opts.audio = !opts.audio; save(); layout(); render(); if (opts.audio) speakCurrent(); });
      bindStage();
    }

    function save() { Store.saveModeOpts('flashcards', opts); }
    const frontSide = () => opts.front;
    const cur = () => deck[idx];

    function render(dir) {
      if (ended) return;
      const stage = wrap.querySelector('[data-stage]');
      if (!deck.length) { stage.innerHTML = '<div class="empty">Aucune carte à afficher.</div>'; return; }
      flipped = false;
      const c = cur();
      stage.innerHTML = '<div class="fc-motion ' + (dir ? 'enter-' + dir : '') + '" data-motion>' +
        (opts.track ? '<span class="fc-drag-lbl know">Je connais</span><span class="fc-drag-lbl learning">En cours</span>' : '') +
        V.fcCardHtml(set, c, frontSide()) + '</div>';
      const total = deck.length;
      const pos = Math.min(idx + 1, total);
      wrap.querySelector('[data-count]').textContent = pos + ' / ' + total;
      App.setHeadCount(main, pos + ' / ' + total);
      wrap.querySelector('[data-prog]').style.width = ((opts.track ? idx : idx + 1) / total * 100) + '%';
      const l = wrap.querySelector('[data-left]');
      if (!opts.track) l.disabled = idx === 0;
      const u = wrap.querySelector('[data-undo]'); if (u) u.disabled = !history.length;
      if (opts.audio && !auto) speakCurrent();
    }

    function speakCurrent() {
      const c = cur(); if (!c) return;
      const side = flipped ? App.other(frontSide()) : frontSide();
      return Speech.speak(App.sideText(c, side), App.sideLang(set, side));
    }

    function flip() {
      if (ended || !deck.length) return;
      flipped = !flipped;
      const el = wrap.querySelector('.fc-card');
      if (el) el.classList.toggle('flipped', flipped);
      Sound.play('flip');
      if (opts.audio && !auto) speakCurrent();
    }

    function bumpPill(sel) { const p = wrap.querySelector(sel); if (p) { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } }

    function right() {
      if (ended) return;
      if (opts.track) {
        know.push(cur().id); history.push({ idx, r: 'know' });
        Sound.play('know'); Store.logActivity(1); Store.save();
        wrap.querySelector('[data-n-know]').textContent = know.length; bumpPill('[data-n-know]');
        advance('next');
      } else {
        if (idx >= deck.length - 1) return finish();
        idx++; render('next');
      }
    }
    function left() {
      if (ended) return;
      if (opts.track) {
        learning.push(cur().id); history.push({ idx, r: 'learning' });
        Sound.play('learning'); Store.logActivity(1); Store.save();
        wrap.querySelector('[data-n-learning]').textContent = learning.length; bumpPill('[data-n-learning]');
        advance('next');
      } else {
        if (idx === 0) return;
        idx--; render('prev');
      }
    }
    function advance(dir) {
      idx++;
      if (idx >= deck.length) return finish();
      render(dir);
    }
    function undo() {
      if (!opts.track || !history.length) return;
      const h = history.pop();
      if (h.r === 'know') know.pop(); else learning.pop();
      idx = h.idx;
      if (ended) { ended = false; layout(); }
      else { wrap.querySelector('[data-n-know]').textContent = know.length; wrap.querySelector('[data-n-learning]').textContent = learning.length; }
      Sound.play('tap');
      render('prev');
    }

    /* Glisser la carte (souris ou doigt) */
    function bindStage() {
      const stage = wrap.querySelector('[data-stage]');
      let sx = 0, sy = 0, dx = 0, dragging = false, down = false, downTarget = null;
      stage.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        downTarget = e.target;
        if (downTarget.closest('button')) return;
        down = true; dragging = false; sx = e.clientX; sy = e.clientY; dx = 0;
      });
      stage.addEventListener('pointermove', (e) => {
        if (!down) return;
        dx = e.clientX - sx;
        const dy = e.clientY - sy;
        if (!dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          dragging = true;
          try { stage.setPointerCapture(e.pointerId); } catch (err) { /* */ }
          stopAuto();
        }
        if (dragging) {
          const m = stage.querySelector('[data-motion]');
          m.classList.remove('enter-next', 'enter-prev');
          m.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 25) + 'deg)';
          if (opts.track) {
            const k = U.clamp(dx / 120, -1, 1);
            m.querySelector('.fc-drag-lbl.know').style.opacity = Math.max(0, k);
            m.querySelector('.fc-drag-lbl.learning').style.opacity = Math.max(0, -k);
          }
        }
      });
      const end = () => {
        if (!down) return;
        down = false;
        const m = stage.querySelector('[data-motion]');
        if (!dragging) { if (downTarget && !downTarget.closest('button')) flip(); return; }
        dragging = false;
        const thr = 110;
        let action = null;
        if (opts.track) { if (dx > thr) action = 'know'; else if (dx < -thr) action = 'learning'; }
        else if (dx < -thr) action = 'next';
        else if (dx > thr && idx > 0) action = 'prev';
        if (action) {
          const toRight = dx > 0;
          m.classList.add('fly');
          m.style.transform = 'translateX(' + (toRight ? 140 : -140) + '%) rotate(' + (toRight ? 18 : -18) + 'deg)';
          m.style.opacity = '0';
          setTimeout(() => {
            if (action === 'know') right();
            else if (action === 'learning') left();
            else if (action === 'next') { if (idx >= deck.length - 1) finish(); else { idx++; render('next'); } }
            else { idx--; render('prev'); }
          }, 200);
        } else {
          m.classList.add('fly');
          m.style.transform = '';
          m.querySelectorAll('.fc-drag-lbl').forEach((x) => { x.style.opacity = 0; });
          setTimeout(() => m.classList.remove('fly'), 330);
        }
      };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', () => { down = false; dragging = false; render(); });
      stage.addEventListener('click', (e) => {
        const c = cur(); if (!c) return;
        const sp = e.target.closest('[data-speak]');
        if (sp) { e.stopPropagation(); const side = sp.getAttribute('data-speak'); Speech.speak(App.sideText(c, side), App.sideLang(set, side)); return; }
        const stb = e.target.closest('[data-star]');
        if (stb) {
          e.stopPropagation();
          App.toggleStarBtn(stb, set, c);
          stage.querySelectorAll('[data-star]').forEach((b) => { b.classList.toggle('starred', c.starred); b.innerHTML = Icon(c.starred ? 'starFill' : 'star'); });
        }
      });
    }

    /* Lecture automatique */
    function toggleAuto() { if (auto) stopAuto(); else startAuto(); }
    function stopAuto() {
      if (!auto) return;
      auto.stop = true; auto = null; Speech.stop();
      const p = wrap.querySelector('[data-play]'); if (p) { p.innerHTML = Icon('play'); p.classList.remove('on'); }
    }
    async function startAuto() {
      if (ended) return;
      const token = { stop: false };
      auto = token;
      const p = wrap.querySelector('[data-play]'); if (p) { p.innerHTML = Icon('pause'); p.classList.add('on'); }
      U.toast('Lecture automatique — appuie sur pause pour arrêter');
      while (!token.stop) {
        if (!flipped) { if (opts.audio) await speakCurrent(); await U.sleep(opts.audio ? 900 : 2600); if (token.stop) break; flip(); }
        if (opts.audio) await speakCurrent();
        await U.sleep(opts.audio ? 1100 : 2600);
        if (token.stop) break;
        if (idx >= deck.length - 1) { stopAuto(); finish(); break; }
        idx++; render('next');
        await U.sleep(450);
      }
    }

    /* Fin du paquet */
    function finish() {
      stopAuto();
      ended = true;
      App.setHeadCount(main, deck.length + ' / ' + deck.length);
      if (!opts.track) {
        Sound.play('round');
        wrap.innerHTML = '<div class="end-screen"><h2>Bravo ! Tu as parcouru les ' + deck.length + ' cartes.</h2><p class="muted" style="margin-top:8px">Passe à l\'étape suivante pour vraiment les mémoriser.</p>' +
          '<div class="next-steps" style="margin-top:24px;max-width:520px">' +
          stepBtn('learn', 'Apprendre', 'Des questions adaptées à ton niveau', true) +
          stepBtn('test', 'Faire un test', 'Vérifie ce que tu as retenu') +
          '<button class="step-btn" data-restart>' + Icon('refresh') + '<span>Recommencer les cartes</span></button></div></div>';
      } else {
        const allKnown = learning.length === 0;
        const pct = Math.round((know.length / deck.length) * 100);
        Sound.play(allKnown ? 'win' : 'round');
        if (allKnown) U.confetti();
        wrap.innerHTML = '<div class="end-screen"><h2>' + (allKnown ? 'Génial ! Tu connais toutes les cartes.' : 'Tu progresses bien ! Continue avec les termes en cours d\'apprentissage.') + '</h2>' +
          '<div class="end-grid"><div><h3 style="font-size:17px;margin-bottom:14px">Ta progression' + (round > 1 ? ' (tour ' + round + ')' : '') + '</h3><div class="donut-wrap">' +
          U.donut([{ value: know.length, color: 'var(--ok)' }, { value: learning.length, color: 'var(--warn)' }], 130, pct + ' %') +
          '<div class="legend"><span><i style="background:var(--ok)"></i>Je connais<b style="color:var(--ok)">' + know.length + '</b></span><span><i style="background:var(--warn)"></i>En cours<b style="color:var(--warn)">' + learning.length + '</b></span><span><i style="background:var(--surface-3)"></i>Restants<b>0</b></span></div></div></div>' +
          '<div><h3 style="font-size:17px;margin-bottom:14px">Étapes suivantes</h3><div class="next-steps">' +
          (allKnown ? stepBtn('learn', 'Passer au mode Apprendre', 'Ancre ces mots dans ta mémoire', true) : '<button class="step-btn primary" data-continue>' + Icon('cards') + '<span>' + (learning.length === 1 ? 'Continuer à réviser le dernier terme' : 'Continuer à réviser les ' + learning.length + ' termes') + '<small>Seulement ceux que tu ne connais pas encore</small></span></button>') +
          '<button class="step-btn" data-restart>' + Icon('refresh') + '<span>Recommencer les cartes<small>Tous les termes depuis le début</small></span></button>' +
          (allKnown ? stepBtn('match', 'Jouer à Associer', 'Bats ton record') : stepBtn('learn', 'Passer au mode Apprendre', 'Des questions pour mémoriser')) +
          '</div><button class="link-btn" style="margin-top:14px" data-undo-last>' + Icon('undo') + ' Revenir à la dernière carte</button></div></div></div>';
        const c = wrap.querySelector('[data-continue]');
        if (c) c.addEventListener('click', () => {
          const rest = set.cards.filter((x) => learning.includes(x.id));
          round++;
          buildDeck(opts.shuffle ? U.shuffle(rest) : rest);
          layout(); render('next');
        });
        wrap.querySelector('[data-undo-last]').addEventListener('click', undo);
      }
      wrap.querySelector('[data-restart]').addEventListener('click', () => { round = 1; buildDeck(); layout(); render('next'); });
      hydrateIcons(wrap);
    }
    function stepBtn(mode, title, sub, primary) {
      const m = App.mode(mode);
      return '<a class="step-btn m-' + mode + (primary ? ' primary' : '') + '" href="#/set/' + set.id + '/' + mode + '"><span class="mode-ico">' + Icon(m.icon) + '</span><span>' + title + '<small>' + sub + '</small></span></a>';
    }

    function openOptions() {
      const hasStar = set.cards.some((c) => c.starred);
      App.optionsModal('Options', [
        { type: 'seg', key: 'front', label: 'Face avant', value: opts.front, choices: [['term', 'Terme'], ['def', 'Définition']] },
        { type: 'switch', key: 'shuffle', label: 'Mélanger', value: opts.shuffle },
        { type: 'switch', key: 'starredOnly', label: 'Favoris uniquement', hint: hasStar ? set.cards.filter((c) => c.starred).length + ' favoris' : 'Aucun favori dans cet ensemble', value: opts.starredOnly, disabled: !hasStar },
        { type: 'switch', key: 'track', label: 'Suivre la progression', hint: 'Trie les cartes entre « Je connais » et « En cours »', value: opts.track },
        { type: 'switch', key: 'audio', label: 'Lire l\'audio automatiquement', value: opts.audio },
        { type: 'button', label: 'Recommencer les cartes', button: 'Recommencer', onClick: (m) => { m.close(); round = 1; buildDeck(); layout(); render('next'); } },
      ], (k, v) => {
        opts[k] = v; save(); stopAuto();
        if (k === 'front' && !ended) { layout(); render(); return; }
        if (k === 'audio') { layout(); render(); return; }
        round = 1; buildDeck(); layout(); render();
      });
    }

    function onKey(e) {
      if (U.isTyping(e) || document.querySelector('.modal-back')) return;
      const k = e.key;
      if (k === 'Escape') { App.go('/set/' + set.id); return; }
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if (ended) return;
      if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); stopAuto(); flip(); }
      else if (k === 'ArrowRight') { e.preventDefault(); stopAuto(); right(); }
      else if (k === 'ArrowLeft') { e.preventDefault(); stopAuto(); left(); }
      else if (k.toLowerCase() === 's') { const b = wrap.querySelector('.fc-card [data-star]'); if (b) b.click(); }
      else if (k.toLowerCase() === 'l') speakCurrent();
    }
    document.addEventListener('keydown', onKey);

    layout();
    render();
    return () => { stopAuto(); document.removeEventListener('keydown', onKey); };
  };
})();
