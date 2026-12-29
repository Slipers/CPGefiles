/* Compte et synchronisation en ligne.
   Les comptes sont ceux de LaTeX Home Edition (même projet Supabase) : la même
   adresse et le même mot de passe fonctionnent, et la session est partagée
   avec LaTeX Home Edition dans un même navigateur (même site slipers.github.io).
   Les données de mnemo sont rangées à part (table mnemo_data, supabase/mnemo.sql),
   lisibles seulement par leur propriétaire. */
(function () {
  const URL = 'https://temejdqaocdqqoodqjyk.supabase.co';
  const KEY = 'sb_publishable_MCpfjyXJgTyh64p80I5hiA_xAq30XtY';
  const PROD = 'https://slipers.github.io/mnemo/';
  const LHE_ACCOUNT = 'https://slipers.github.io/latex-home-edition/compte/';
  const here = () => (/^https?:$/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname) ? location.origin + location.pathname : PROD);

  /* Dans CPGefiles, c'est le même compte : mnemo reprend la session ouverte là-bas, sans rien redemander.
     Dans l'application, elle est aussi la seule : on se connecte et se déconnecte depuis CPGefiles. */
  const DANS_CPGE = location.protocol === 'file:' && window.parent !== window;
  const stored = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const SESSION = DANS_CPGE || (!stored('lhe-compte') && stored('cpge-compte')) ? 'cpge-compte' : 'lhe-compte';
  let sb = null;
  const state = { session: null, profile: null, ready: false, status: 'off', error: '', lastSync: 0 };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => { try { f(state); } catch (e) { console.warn(e); } });

  const user = () => state.session && state.session.user;
  const uid = () => (user() && user().id) || null;
  const email = () => (user() && (user().email || '').toLowerCase()) || '';
  const pseudo = () => (state.profile && state.profile.pseudo) || (user() && user().user_metadata && user().user_metadata.pseudo) || email().split('@')[0];

  function client() {
    if (sb) return sb;
    if (!window.supabase || !window.supabase.createClient) throw new Error('Le module de connexion n\'a pas pu être chargé (connexion internet ?).');
    sb = window.supabase.createClient(URL, KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: SESSION },
    });
    sb.auth.onAuthStateChange((ev, session) => setTimeout(() => onAuth(ev, session), 0));
    return sb;
  }

  /* ---------- Erreurs en français ---------- */
  function fr(err) {
    const m = String((err && (err.message || err.error_description || err.msg)) || err || '');
    if (/MNEMO_SIZE/.test(m)) return 'Ta sauvegarde est trop volumineuse : retire quelques images.';
    if (/MNEMO_AUTH|JWT|expired|refresh_token|Auth session missing/i.test(m)) return 'Ta session a expiré : reconnecte-toi.';
    if (/schema cache|Could not find the function|PGRST202|mnemo_load|mnemo_save/i.test(m)) return 'La sauvegarde en ligne n\'est pas encore installée sur le serveur (script supabase/mnemo.sql à exécuter dans Supabase).';
    if (/Invalid login credentials/i.test(m)) return 'Adresse e-mail ou mot de passe incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Adresse e-mail pas encore confirmée : clique sur le lien reçu par e-mail (pense aux indésirables).';
    if (/User already registered/i.test(m)) return 'Un compte existe déjà avec cette adresse : connecte-toi.';
    if (/Password should be|weak_password|at least/i.test(m)) return 'Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.';
    if (/rate limit|too many|over_email_send_rate_limit|security purposes/i.test(m)) return 'Trop de tentatives : patiente une minute avant de réessayer.';
    if (/Unable to validate email|invalid format|Email address .* is invalid/i.test(m)) return 'Cette adresse e-mail n\'est pas valide.';
    if (/Failed to fetch|NetworkError|network|Load failed|fetch/i.test(m)) return 'Impossible de joindre le serveur : vérifie ta connexion internet.';
    return m || 'Erreur inattendue.';
  }
  const isNetwork = (e) => /Failed to fetch|NetworkError|network|Load failed/i.test(String(e && e.message || e));
  const must = async (p) => { const r = await p; if (r.error) throw new Error(r.error.message || String(r.error)); return r.data; };

  function setStatus(s, err) {
    state.status = s;
    state.error = err || '';
    emit();
  }

  /* ---------- Retour depuis un lien reçu par e-mail ----------
     (confirmation d'adresse, mot de passe oublié) : jetons dans l'adresse */
  let redirect = null;
  function readRedirect() {
    const h = location.hash || '';
    if (!/access_token=|error_description=|error_code=/.test(h)) return;
    const p = new URLSearchParams(h.replace(/^#\/?/, ''));
    redirect = { access: p.get('access_token'), refresh: p.get('refresh_token'), type: p.get('type'), error: p.get('error_description') };
    history.replaceState(null, '', location.pathname + location.search + '#/account');
  }

  /* ---------- Démarrage ---------- */
  let handled = null;
  async function init() {
    Store.onSave(() => { localEdits++; if (uid() && !applying) schedule(3000); });
    try {
      const c = client();
      if (redirect && redirect.error) U.toast(/expired|invalid/i.test(redirect.error) ? 'Ce lien a expiré ou a déjà servi. Redemande-le depuis la page Compte.' : redirect.error, 'bad');
      if (redirect && redirect.access && redirect.refresh) {
        await must(c.auth.setSession({ access_token: redirect.access, refresh_token: redirect.refresh }));
        if (redirect.type === 'recovery') setTimeout(recoveryModal, 300);
        else U.toast('Adresse e-mail confirmée, bienvenue !', 'ok');
      }
      const { data } = await c.auth.getSession();
      state.session = data.session || null;
    } catch (e) { console.warn('Compte', e); }
    state.ready = true;
    emit();
    if (uid()) afterLogin();
    window.addEventListener('online', () => sync());
    window.addEventListener('focus', () => syncSoon());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (uid() && dirtySinceSync()) sync(); } else syncSoon(); });
    setInterval(() => { if (!document.hidden) sync(); }, 90000);
  }

  function onAuth(ev, session) {
    const before = uid();
    state.session = session || null;
    if (ev === 'PASSWORD_RECOVERY') recoveryModal();
    if (!uid() && before) { handled = null; state.profile = null; setStatus('off'); }
    emit();
    if (uid() && uid() !== before && state.ready) afterLogin();
  }

  async function loadProfile() {
    try {
      const { data } = await client().from('profiles').select('pseudo').eq('id', uid()).maybeSingle();
      if (data) { state.profile = data; emit(); }
    } catch (e) { /* profil facultatif */ }
  }

  async function afterLogin() {
    const id = uid();
    if (!id || handled === id) return;
    handled = id;
    loadProfile();
    let mode = null;
    const owner = Store.owner();
    if (owner && owner !== id) mode = await otherOwnerModal();
    await sync({ first: true, mode });
  }

  /* ---------- Synchronisation ---------- */
  let rev = 0, syncing = null, again = false, timer = null, applying = false, localEdits = 0, editsAtSync = -1, pendingApply = false;
  const dirtySinceSync = () => localEdits !== editsAtSync;
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(() => sync(), ms); }
  let lastSoon = 0;
  function syncSoon() { if (Date.now() - lastSoon < 15000) return; lastSoon = Date.now(); schedule(400); }
  /* Pas de remplacement des données pendant une révision ou une modification en cours */
  const canApply = () => !document.body.classList.contains('in-study') && !/\/(edit|create)(\?|$)/.test(location.hash);

  async function load() {
    const rows = await must(client().rpc('mnemo_load'));
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row) return { data: null, rev: 0 };
    let parsed;
    try { parsed = JSON.parse(row.data); } catch (e) { throw new Error('Sauvegarde en ligne illisible : rien n\'a été modifié.'); }
    return { data: parsed, rev: row.rev };
  }

  function sync(opts) {
    opts = opts || {};
    if (!uid()) return Promise.resolve();
    if (syncing) { again = true; return syncing; }
    syncing = run(opts).finally(() => {
      syncing = null;
      if (again) { again = false; schedule(500); }
    });
    return syncing;
  }

  async function run(opts) {
    setStatus('syncing');
    const id = uid();
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const remote = await load();
        const editsBefore = localEdits;
        const local = Store.raw();
        let merged;
        if (opts.mode === 'replace') merged = Sync.merge({ sets: [], settings: local.settings }, remote.data);
        else if (opts.first && remote.data && Store.isPristine()) merged = Sync.merge({ sets: [], settings: local.settings, deleted: local.deleted }, remote.data);
        else merged = Sync.merge(local, remote.data);
        const cloud = Sync.forCloud(merged);
        const cloudKey = Sync.canonical(cloud);
        if (!remote.data || Sync.canonical(remote.data) !== cloudKey) {
          try { rev = await must(client().rpc('mnemo_save', { p_data: JSON.stringify(cloud), p_rev: remote.rev })); }
          catch (e) { if (/MNEMO_CONFLICT|duplicate key/i.test(e.message)) continue; throw e; }
        } else rev = remote.rev;
        if (uid() !== id) return;
        const localKey = Sync.canonical(Sync.forCloud(Store.raw()));
        if (localKey !== cloudKey || opts.mode === 'replace') {
          if (canApply() || opts.mode === 'replace') {
            applying = true;
            // Ce qui a pu changer ici pendant l'envoi est refusionné, rien n'est perdu
            const finalData = opts.mode === 'replace' || localEdits === editsBefore ? merged : Sync.merge(Store.raw(), cloud);
            Store.replace(finalData, { owner: id });
            applying = false;
            pendingApply = false;
            if (localEdits !== editsBefore) again = true;
            App.refresh();
          } else pendingApply = true;
        } else Store.setOwner(id);
        editsAtSync = editsBefore;
        if (localEdits !== editsBefore) again = true;
        state.lastSync = Date.now();
        setStatus('ok');
        if (opts.first && opts.mode === 'replace') U.toast('Connecté : seuls les ensembles de ton compte sont affichés.', 'ok');
        else if (opts.first && !remote.data) U.toast('Tes ensembles et ta progression sont maintenant sauvegardés dans ton compte.', 'ok');
        else if (opts.first) U.toast('Synchronisé avec ton compte', 'ok');
        return;
      }
      throw new Error('Trop de modifications en même temps : réessaie dans un instant.');
    } catch (e) {
      applying = false;
      console.warn('Synchronisation', e);
      setStatus(isNetwork(e) ? 'offline' : /installée/.test(fr(e)) ? 'setup' : 'error', fr(e));
    }
  }

  function onRoute() { if (pendingApply && uid() && canApply()) { pendingApply = false; sync(); } }

  /* ---------- Compte ---------- */
  async function signIn(mail, password) {
    await must(client().auth.signInWithPassword({ email: mail.trim().toLowerCase(), password }));
  }
  async function signUp(mail, password, nick) {
    const r = await client().auth.signUp({ email: mail.trim().toLowerCase(), password, options: { data: { pseudo: (nick || '').trim() }, emailRedirectTo: here() } });
    if (r.error) throw new Error(r.error.message);
    const already = r.data && r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0;
    return { needsConfirm: !r.data.session, already };
  }
  const resend = (mail) => must(client().auth.resend({ type: 'signup', email: mail.trim().toLowerCase(), options: { emailRedirectTo: here() } }));
  const resetPassword = (mail) => must(client().auth.resetPasswordForEmail(mail.trim().toLowerCase(), { redirectTo: here() }));
  const setPassword = (pw) => must(client().auth.updateUser({ password: pw }));

  async function signOut(wipe) {
    try { if (dirtySinceSync()) await sync(); } catch (e) { /* on se déconnecte quand même */ }
    clearTimeout(timer);
    try { await client().auth.signOut(); } catch (e) { /* session déjà fermée */ }
    state.session = null; state.profile = null; handled = null;
    if (wipe) Store.resetDevice();
    setStatus('off');
    App.refresh();
  }

  /* ---------- Fenêtres ---------- */
  function otherOwnerModal() {
    return new Promise((resolve) => {
      let done = false;
      U.modal({
        title: 'Données d\'un autre compte',
        body: '<p class="muted">Les ensembles enregistrés sur cet appareil appartiennent à un autre compte. Que veux-tu faire ?</p>',
        actions: [
          { label: 'Les ajouter à mon compte', onClick: () => { done = true; resolve('merge'); } },
          { label: 'Afficher seulement mon compte', primary: true, onClick: () => { done = true; resolve('replace'); } },
        ],
        onClose: () => { if (!done) resolve('replace'); },
      });
    });
  }
  function recoveryModal() {
    if (document.querySelector('[data-recovery]')) return;
    U.modal({
      title: 'Choisis un nouveau mot de passe',
      body: '<div data-recovery><p class="muted small">Ce mot de passe servira aussi pour LaTeX Home Edition.</p>' +
        '<input class="input" style="width:100%;margin-top:12px" type="password" autocomplete="new-password" placeholder="Au moins 8 caractères, lettres et chiffres" data-pw autofocus>' +
        '<input class="input" style="width:100%;margin-top:10px" type="password" autocomplete="new-password" placeholder="Confirmer" data-pw2>' +
        '<p class="small" style="color:var(--bad);margin-top:10px" data-err></p></div>',
      actions: [{ label: 'Enregistrer', primary: true, onClick: (m) => {
        const pw = m.body.querySelector('[data-pw]').value, pw2 = m.body.querySelector('[data-pw2]').value;
        const err = m.body.querySelector('[data-err]');
        if (pw.length < 8) { err.textContent = 'Au moins 8 caractères.'; return false; }
        if (pw !== pw2) { err.textContent = 'Les deux mots de passe ne sont pas identiques.'; return false; }
        setPassword(pw).then(() => { U.toast('Mot de passe modifié', 'ok'); m.close(); }, (e) => { err.textContent = fr(e); });
        return false;
      } }],
    });
  }

  window.Cloud = {
    init, readRedirect, onChange: (f) => { listeners.add(f); return () => listeners.delete(f); },
    state, user, uid, email, pseudo, fr,
    signIn, signUp, resend, resetPassword, setPassword, signOut,
    sync, onRoute, LHE_ACCOUNT, managed: DANS_CPGE,
    available: () => !!(window.supabase && window.supabase.createClient),
  };
})();
