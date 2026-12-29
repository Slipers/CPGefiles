/* Effets sonores synthétisés (Web Audio, aucun fichier) et synthèse vocale. */
(function () {
  let ctx = null, master = null;

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.value = Store.settings().volume;
    return ctx;
  }

  function tone(o) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + (o.at || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + (o.slide || o.d));
    if (o.detune) osc.detune.value = o.detune;
    const v = o.v == null ? 0.25 : o.v;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.a || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
    let node = osc;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + o.d + 0.05);
  }

  function noise(o) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + (o.at || 0);
    const len = Math.ceil(c.sampleRate * o.d);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = o.ft || 'bandpass';
    f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 1200, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + o.d);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.v || 0.2, t0 + (o.a || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + o.d + 0.05);
  }

  function bell(f, at, d, v) {
    tone({ f, at, d: d || 0.5, v: v || 0.2, type: 'sine' });
    tone({ f: f * 2, at, d: (d || 0.5) * 0.6, v: (v || 0.2) * 0.25, type: 'sine' });
    tone({ f: f * 3.01, at, d: (d || 0.5) * 0.3, v: (v || 0.2) * 0.08, type: 'sine' });
  }

  const S = {
    flip() { noise({ d: 0.13, f: 2400, to: 700, q: 0.7, v: 0.11, ft: 'bandpass' }); },
    tap() { tone({ f: 660, d: 0.05, v: 0.09, type: 'triangle' }); },
    select() { tone({ f: 540, to: 720, d: 0.07, v: 0.12, type: 'sine' }); },
    correct(streak) {
      const k = Math.pow(2, Math.min(streak || 0, 6) / 24);
      bell(784 * k, 0, 0.35, 0.18);
      bell(1175 * k, 0.085, 0.55, 0.2);
    },
    wrong() {
      tone({ f: 233, to: 175, d: 0.28, v: 0.22, type: 'triangle' });
      tone({ f: 175, to: 140, at: 0.13, d: 0.3, v: 0.2, type: 'triangle' });
    },
    almost() { tone({ f: 440, d: 0.16, v: 0.15, type: 'triangle' }); tone({ f: 415, at: 0.1, d: 0.22, v: 0.13, type: 'triangle' }); },
    pop() { tone({ f: 520, to: 1250, d: 0.11, slide: 0.06, v: 0.22, type: 'sine' }); noise({ d: 0.05, f: 3000, q: 2, v: 0.05 }); },
    buzz() { tone({ f: 150, d: 0.2, v: 0.14, type: 'sawtooth', lp: 900 }); tone({ f: 155, d: 0.2, v: 0.1, type: 'square', lp: 600 }); },
    star() { tone({ f: 1046, d: 0.09, v: 0.1 }); tone({ f: 1568, at: 0.06, d: 0.16, v: 0.1 }); },
    know() { tone({ f: 880, to: 1320, d: 0.12, v: 0.12, type: 'sine' }); },
    learning() { tone({ f: 520, to: 400, d: 0.14, v: 0.12, type: 'triangle' }); },
    tick() { tone({ f: 1400, d: 0.03, v: 0.06, type: 'square', lp: 3000 }); },
    round() { [523, 659, 784].forEach((f, i) => bell(f, i * 0.09, 0.5, 0.16)); },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => bell(f, i * 0.11, 0.7, 0.17));
      bell(1318, 0.5, 1.1, 0.14);
      noise({ at: 0.45, d: 0.6, f: 6000, to: 9000, q: 0.5, v: 0.03, ft: 'highpass' });
    },
    explode() { noise({ d: 0.5, f: 1600, to: 120, q: 0.6, v: 0.32, ft: 'lowpass' }); tone({ f: 120, to: 50, d: 0.4, v: 0.2, type: 'sine' }); },
    zap() { tone({ f: 1400, to: 300, d: 0.18, v: 0.13, type: 'square', lp: 2500 }); noise({ d: 0.25, f: 900, to: 200, v: 0.18, ft: 'lowpass' }); },
    impact() { noise({ d: 0.7, f: 500, to: 60, q: 0.5, v: 0.45, ft: 'lowpass' }); tone({ f: 80, to: 35, d: 0.6, v: 0.35 }); },
    levelUp() { [392, 523, 659, 784, 1046].forEach((f, i) => tone({ f, at: i * 0.07, d: 0.25, v: 0.12, type: 'triangle' })); },
    countdown(last) { tone({ f: last ? 1046 : 660, d: last ? 0.35 : 0.12, v: 0.15, type: 'triangle' }); },
  };

  window.Sound = {
    play(name, arg) {
      if (!Store.settings().sound) return;
      try { S[name] && S[name](arg); } catch (e) { /* audio indisponible */ }
    },
    unlock() { try { ac(); } catch (e) { /* */ } },
  };

  /* ---------- Synthèse vocale ---------- */
  const synth = window.speechSynthesis;
  let voices = [];
  function loadVoices() { if (synth) voices = synth.getVoices(); }
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

  function voiceFor(lang) {
    if (!voices.length) loadVoices();
    const pref = Store.settings().voices[lang];
    if (pref) { const v = voices.find((x) => x.voiceURI === pref); if (v) return v; }
    const exact = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
    const pre = voices.filter((v) => v.lang.slice(0, 2).toLowerCase() === lang.slice(0, 2).toLowerCase());
    const list = exact.length ? exact : pre;
    const rank = (v) => (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
    return list.sort((a, b) => rank(b) - rank(a))[0] || null;
  }

  let current = null;
  window.Speech = {
    supported: !!synth,
    voices() { if (!voices.length) loadVoices(); return voices; },
    voicesFor(lang) { return Speech.voices().filter((v) => v.lang.slice(0, 2).toLowerCase() === String(lang).slice(0, 2).toLowerCase()); },
    hasVoice(lang) { return !!synth && lang !== 'la' && (!Speech.voices().length || !!voiceFor(lang)); },
    speak(text, lang, opts) {
      return new Promise((resolve) => {
        if (!synth || !text || lang === 'la') return resolve(false);
        synth.cancel();
        const clean = String(text).replace(/\s*[—–]\s*/g, ', ').replace(/\//g, ', ').replace(/[()\[\]]/g, ' ');
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = lang;
        const v = voiceFor(lang);
        if (v) u.voice = v;
        u.rate = Store.settings().ttsRate * ((opts && opts.rate) || 1);
        u.onend = () => resolve(true);
        u.onerror = () => resolve(false);
        current = u;
        synth.speak(u);
        setTimeout(() => resolve(false), 12000);
      });
    },
    stop() { if (synth) synth.cancel(); current = null; },
  };
})();
