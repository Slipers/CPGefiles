/* Connexion avec le compte LaTeX Home Edition, puis accès temporaire à Drive.
   Le tri entre propriétaire et autres comptes est fait par le serveur. */
(function () {
  const RANGE = 'cpge-compte';
  // Sur le site, la session reste dans l'onglet et disparaît avec lui, sauf « Rester connecté »
  const essai = f => { try { return f(); } catch (e) { return null; } };
  let durable = !CF.SITE || !!essai(() => localStorage.getItem(RANGE));
  const rangement = {
    getItem: k => essai(() => (durable ? localStorage : sessionStorage).getItem(k)),
    setItem: (k, v) => { essai(() => (durable ? localStorage : sessionStorage).setItem(k, v)); },
    removeItem: k => { essai(() => localStorage.removeItem(k)); essai(() => sessionStorage.removeItem(k)); },
  };
  let sb = null, jeton = null, fin = 0, enCours = null;
  const client = () => sb || (sb = window.supabase.createClient(CF.SUPABASE_URL, CF.SUPABASE_CLE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: RANGE, storage: rangement } }));

  class Erreur extends Error { constructor(code, message) { super(message); this.code = code; } }
  CF.Erreur = Erreur;
  const reseau = e => /failed to fetch|networkerror|load failed|fetch failed|network request/i.test(String((e && e.message) || e)) || (e && e.name === 'AuthRetryableFetchError' && !(e.status >= 400));
  function traduire(e) {
    const m = String((e && e.message) || e);
    if (e instanceof Erreur) return e;
    if (reseau(e)) return new Erreur('RESEAU', 'Impossible de joindre le serveur : vérifie ta connexion internet.');
    if (/invalid login credentials/i.test(m)) return new Erreur('MDP', 'Adresse e-mail ou mot de passe incorrect.');
    if (/email not confirmed/i.test(m)) return new Erreur('MAIL', 'Adresse pas encore confirmée : clique sur le lien reçu par e-mail.');
    if (/rate limit|too many|security purposes/i.test(m)) return new Erreur('TROP', 'Trop de tentatives : attends une minute avant de réessayer.');
    return new Erreur('AUTRE', m);
  }
  const MSG = {
    CPGE_REFUS: 'Ce compte n\'a pas accès à CPGefiles. L\'application est réservée à son propriétaire.',
    CPGE_SESSION: 'Ta session a expiré : reconnecte-toi.',
    CPGE_CONFIG: 'Google Drive n\'est pas encore relié : il manque un secret dans Supabase (voir docs/INSTALLATION.md).',
    CPGE_GOOGLE_EXPIRE: 'L\'accès à Google Drive a été retiré ou a expiré : relance « npm run relier-drive ».',
    CPGE_GOOGLE: 'Google refuse les identifiants enregistrés dans Supabase : vérifie l\'ID client et le code secret.',
  };

  async function demander() {
    const { data, error } = await client().auth.getSession();
    if (error) throw traduire(error);
    if (!data.session) throw new Erreur('CPGE_SESSION', MSG.CPGE_SESSION);
    let r;
    try { r = await fetch(CF.SUPABASE_URL + '/functions/v1/cpge-drive', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token, apikey: CF.SUPABASE_CLE } }); } catch (e) {
      // Une fonction absente répond sans en-tête CORS : même symptôme qu'une coupure
      throw navigator.onLine ? new Erreur('RESEAU', 'Le serveur de CPGefiles ne répond pas : vérifie ta connexion, et que la fonction « cpge-drive » est bien déployée dans Supabase.') : traduire(e);
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Erreur(d.code || (r.status === 404 ? 'CPGE_CONFIG' : r.status === 401 ? 'CPGE_SESSION' : 'SERVEUR'), MSG[d.code] || (r.status === 404 ? 'La fonction « cpge-drive » n\'est pas encore déployée dans Supabase (voir docs/INSTALLATION.md).' : r.status === 401 ? MSG.CPGE_SESSION : 'Le serveur a répondu une erreur (' + r.status + ').'));
    jeton = d.jeton; fin = Date.now() + (d.duree - 120) * 1000;
    return jeton;
  }

  CF.compte = {
    // Une seule demande à la fois, réutilisée tant que l'accès est valable
    jeton: neuf => (!neuf && jeton && Date.now() < fin) ? Promise.resolve(jeton) : (enCours = enCours || demander().finally(() => { enCours = null; })),
    memorise: () => !!rangement.getItem(RANGE),
    async connecter(mail, mdp, rester = true) {
      if (CF.SITE) { rangement.removeItem(RANGE); durable = rester; }
      let r; try { r = await client().auth.signInWithPassword({ email: mail.trim().toLowerCase(), password: mdp }); } catch (e) { throw traduire(e); }
      if (r.error) throw traduire(r.error);
    },
    async oublie(mail) { const r = await client().auth.resetPasswordForEmail(mail.trim().toLowerCase(), { redirectTo: CF.PAGE_COMPTE }); if (r.error) throw traduire(r.error); },
    // Seulement cet appareil : les sessions de LaTeX Home Edition restent ouvertes
    async deconnecter() { jeton = null; fin = 0; try { await client().auth.signOut({ scope: 'local' }); } catch (e) { /* hors ligne */ } rangement.removeItem(RANGE); },
    traduire,
  };
})();
