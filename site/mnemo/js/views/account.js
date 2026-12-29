/* Page Compte : connexion avec un compte LaTeX Home Edition, création de compte,
   état de la synchronisation, déconnexion. */
(function () {
  const V = window.Views;

  V.syncText = function (st) {
    if (st.status === 'syncing') return 'Synchronisation en cours…';
    if (st.status === 'ok') return 'Tout est sauvegardé en ligne · ' + U.timeAgo(st.lastSync);
    if (st.status === 'offline') return 'Hors ligne : tes changements partiront dès le retour de la connexion.';
    if (st.status === 'error' || st.status === 'setup') return st.error || 'Erreur de synchronisation.';
    return 'En attente…';
  };

  V.logoutModal = function () {
    U.modal({
      title: 'Se déconnecter ?',
      body: '<p class="muted">Tout est sauvegardé dans ton compte : tu le retrouveras en te reconnectant, ici ou ailleurs. Tu seras aussi déconnecté de LaTeX Home Edition dans ce navigateur.</p>' +
        '<label class="check" style="margin-top:16px"><input type="checkbox" data-wipe>Effacer aussi les ensembles de cet appareil (ordinateur partagé)</label>',
      actions: [
        { label: 'Annuler' },
        { label: 'Se déconnecter', primary: true, onClick: (m) => { const wipe = m.body.querySelector('[data-wipe]').checked; Cloud.signOut(wipe).then(() => U.toast('Déconnecté')); } },
      ],
    });
  };

  V.account = function (main, query) {
    let tab = query.tab === 'signup' ? 'signup' : 'login';
    let info = '';

    function render() {
      const st = Cloud.state;
      if (!st.ready) { main.innerHTML = '<div class="page page-narrow"><p class="muted">Chargement du compte…</p></div>'; return; }
      if (!Cloud.available()) {
        main.innerHTML = '<div class="page page-narrow"><div class="empty"><h3>Connexion indisponible</h3><p>Le module de connexion n\'a pas pu être chargé. Vérifie ta connexion internet puis recharge la page.</p></div></div>';
        return;
      }
      if (Cloud.uid()) return renderUser(st);
      renderForms();
    }

    function head() {
      return '<div class="acct-head"><span class="acct-logo">' + Icon('user') + '</span><div><h1 class="page-title">Ton compte</h1>' +
        '<p class="muted">Utilise ton compte <b style="color:var(--text)">LaTeX Home Edition</b> : même adresse e-mail, même mot de passe.</p></div></div>' +
        '<ul class="acct-perks"><li>' + Icon('check') + 'Tes ensembles et ta progression sont sauvegardés en ligne</li>' +
        '<li>' + Icon('check') + 'Tu retrouves tout sur ton téléphone, ta tablette ou un autre ordinateur</li>' +
        '<li>' + Icon('check') + 'Ce que tu as déjà fait sur cet appareil est ajouté à ton compte : rien n\'est perdu</li></ul>';
    }

    function renderForms() {
      main.innerHTML = '<div class="page page-narrow"><div class="card acct-card">' + head() +
        '<div class="tabs"><button data-tab="login" class="' + (tab === 'login' ? 'active' : '') + '">Se connecter</button><button data-tab="signup" class="' + (tab === 'signup' ? 'active' : '') + '">Créer un compte</button></div>' +
        (info ? '<div class="acct-info">' + info + '</div>' : '') +
        (tab === 'login' ?
          '<form class="acct-form" data-login autocomplete="on"><label class="field-label" for="a-em">Adresse e-mail</label><input class="input" id="a-em" type="email" autocomplete="email" required placeholder="toi@exemple.fr">' +
          '<label class="field-label" for="a-pw">Mot de passe</label><input class="input" id="a-pw" type="password" autocomplete="current-password" required>' +
          '<p class="acct-err" data-err></p><button class="btn btn-primary btn-lg btn-block">Se connecter</button>' +
          '<div class="row" style="justify-content:space-between;margin-top:12px"><button type="button" class="link-btn" data-forgot>Mot de passe oublié ?</button><button type="button" class="link-btn hidden" data-resend>Renvoyer l\'e-mail de confirmation</button></div></form>'
          :
          '<form class="acct-form" data-signup autocomplete="on"><label class="field-label" for="a-nk">Pseudo</label><input class="input" id="a-nk" maxlength="40" required placeholder="Affiché sur ton compte">' +
          '<label class="field-label" for="a-em2">Adresse e-mail</label><input class="input" id="a-em2" type="email" autocomplete="email" required placeholder="toi@exemple.fr">' +
          '<label class="field-label" for="a-pw2">Mot de passe</label><input class="input" id="a-pw2" type="password" autocomplete="new-password" required placeholder="Au moins 8 caractères, lettres et chiffres">' +
          '<label class="field-label" for="a-pw3">Confirmer le mot de passe</label><input class="input" id="a-pw3" type="password" autocomplete="new-password" required>' +
          '<p class="acct-err" data-err></p><button class="btn btn-primary btn-lg btn-block">Créer mon compte</button>' +
          '<p class="small muted" style="margin-top:12px">Un e-mail de confirmation te sera envoyé. Ce compte fonctionnera aussi dans LaTeX Home Edition.</p></form>') +
        '</div></div>';
      hydrateIcons(main);
      main.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.getAttribute('data-tab'); info = ''; render(); }));
      const err = main.querySelector('[data-err]');
      const busy = (form, on, label) => { const b = form.querySelector('button.btn-primary'); b.disabled = on; if (label) b.textContent = label; };
      const login = main.querySelector('[data-login]');
      if (login) {
        const em = login.querySelector('#a-em');
        setTimeout(() => em.focus(), 30);
        login.addEventListener('submit', async (e) => {
          e.preventDefault();
          err.textContent = '';
          busy(login, true, 'Connexion…');
          try {
            await Cloud.signIn(em.value, login.querySelector('#a-pw').value);
            U.toast('Connecté !', 'ok');
          } catch (ex) {
            const msg = Cloud.fr(ex);
            err.textContent = msg;
            if (/confirmée/.test(msg)) login.querySelector('[data-resend]').classList.remove('hidden');
            busy(login, false, 'Se connecter');
          }
        });
        login.querySelector('[data-forgot]').addEventListener('click', async () => {
          if (!em.value.trim()) { err.textContent = 'Écris d\'abord ton adresse e-mail.'; em.focus(); return; }
          try { await Cloud.resetPassword(em.value); info = 'Un e-mail pour choisir un nouveau mot de passe a été envoyé à <b>' + U.esc(em.value.trim()) + '</b> (pense aux indésirables).'; render(); }
          catch (ex) { err.textContent = Cloud.fr(ex); }
        });
        login.querySelector('[data-resend]').addEventListener('click', async () => {
          try { await Cloud.resend(em.value); info = 'E-mail de confirmation renvoyé à <b>' + U.esc(em.value.trim()) + '</b>.'; render(); }
          catch (ex) { err.textContent = Cloud.fr(ex); }
        });
      }
      const signup = main.querySelector('[data-signup]');
      if (signup) {
        setTimeout(() => signup.querySelector('#a-nk').focus(), 30);
        signup.addEventListener('submit', async (e) => {
          e.preventDefault();
          err.textContent = '';
          const nk = signup.querySelector('#a-nk').value, em = signup.querySelector('#a-em2').value;
          const pw = signup.querySelector('#a-pw2').value, pw2 = signup.querySelector('#a-pw3').value;
          if (pw.length < 8) { err.textContent = 'Mot de passe trop court : au moins 8 caractères.'; return; }
          if (pw !== pw2) { err.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
          busy(signup, true, 'Création…');
          try {
            const r = await Cloud.signUp(em, pw, nk);
            if (r.already) { tab = 'login'; info = 'Un compte existe déjà avec cette adresse (peut-être celui de LaTeX Home Edition) : connecte-toi.'; render(); return; }
            if (r.needsConfirm) { tab = 'login'; info = 'Presque fini ! Clique sur le lien envoyé à <b>' + U.esc(em.trim()) + '</b> pour activer ton compte, puis connecte-toi ici.'; render(); return; }
            U.toast('Compte créé !', 'ok');
          } catch (ex) { err.textContent = Cloud.fr(ex); busy(signup, false, 'Créer mon compte'); }
        });
      }
    }

    function renderUser(st) {
      const sets = Store.sets();
      const terms = sets.reduce((n, s) => n + s.cards.length, 0);
      const name = Cloud.pseudo();
      const cls = st.status === 'ok' ? 'ok' : st.status === 'syncing' ? 'busy' : st.status === 'offline' ? 'off' : st.status === 'off' ? 'busy' : 'bad';
      main.innerHTML = '<div class="page page-narrow"><div class="card acct-card">' +
        '<div class="acct-user"><span class="avatar" style="width:64px;height:64px;font-size:26px">' + U.esc((name || '?')[0].toUpperCase()) + '</span><div style="min-width:0"><h1 class="page-title" style="font-size:26px">' + U.esc(name) + '</h1><div class="muted" style="overflow-wrap:anywhere">' + U.esc(Cloud.email()) + '</div></div></div>' +
        '<div class="sync-box ' + cls + '">' + Icon(cls === 'ok' ? 'check' : cls === 'off' ? 'cloudOff' : cls === 'bad' ? 'info' : 'refresh') + '<span data-sync-text>' + U.esc(V.syncText(st)) + '</span></div>' +
        '<div class="row" style="margin-top:16px"><button class="btn btn-primary" data-sync>' + Icon('refresh') + 'Synchroniser maintenant</button>' + (Cloud.managed ? '' : '<button class="btn" data-logout>' + Icon('logout') + 'Se déconnecter</button>') + '</div>' +
        '<div class="acct-stats"><div><b>' + sets.length + '</b><span>ensembles</span></div><div><b>' + terms + '</b><span>termes</span></div><div><b>' + Store.streak() + '</b><span>jours de série</span></div><div><b>' + Store.totalAnswers() + '</b><span>réponses</span></div></div>' +
        '<div class="opt-row"><div class="lbl">Mot de passe<small>Il sert aussi pour LaTeX Home Edition</small></div><button class="btn btn-sm" data-pw>Changer</button></div>' +
        '<p class="small muted" style="margin-top:14px">Ce compte est celui de LaTeX Home Edition. Pour changer de pseudo ou supprimer ton compte, utilise <a href="' + Cloud.LHE_ACCOUNT + '" target="_blank" rel="noopener">la page Compte de LaTeX Home Edition</a>.</p>' +
        '</div></div>';
      hydrateIcons(main);
      main.querySelector('[data-sync]').addEventListener('click', () => Cloud.sync());
      if (!Cloud.managed) main.querySelector('[data-logout]').addEventListener('click', V.logoutModal);
      main.querySelector('[data-pw]').addEventListener('click', () => {
        U.modal({
          title: 'Nouveau mot de passe',
          body: '<input class="input" style="width:100%" type="password" autocomplete="new-password" placeholder="Au moins 8 caractères, lettres et chiffres" data-a autofocus>' +
            '<input class="input" style="width:100%;margin-top:10px" type="password" autocomplete="new-password" placeholder="Confirmer" data-b><p class="acct-err" data-e></p>',
          actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: (m) => {
            const a = m.body.querySelector('[data-a]').value, b = m.body.querySelector('[data-b]').value, e = m.body.querySelector('[data-e]');
            if (a.length < 8) { e.textContent = 'Au moins 8 caractères.'; return false; }
            if (a !== b) { e.textContent = 'Les deux mots de passe ne sont pas identiques.'; return false; }
            Cloud.setPassword(a).then(() => { U.toast('Mot de passe modifié', 'ok'); m.close(); }, (ex) => { e.textContent = Cloud.fr(ex); });
            return false;
          } }],
        });
      });
    }

    let wasIn = !!Cloud.uid(), wasReady = Cloud.state.ready;
    const off = Cloud.onChange((st) => {
      const isIn = !!Cloud.uid();
      if (isIn !== wasIn || st.ready !== wasReady) { wasIn = isIn; wasReady = st.ready; info = ''; render(); return; }
      if (isIn) {
        const t = main.querySelector('[data-sync-text]');
        if (t) { render(); }
      }
    });
    render();
    return off;
  };
})();
