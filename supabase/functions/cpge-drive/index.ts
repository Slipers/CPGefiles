// CPGefiles : seul point de passage vers Google Drive (fonction Supabase Edge).
//
// Elle vérifie que la personne connectée est la propriétaire, puis renvoie un accès
// Google d'environ une heure, limité aux fichiers créés par CPGefiles (drive.file).
// Tous les autres comptes sont refusés ici, sur le serveur.
//
// Secrets à définir (Edge Functions → Secrets), jamais dans le code :
//   CPGE_EMAIL                  adresse du seul compte autorisé
//   CPGE_GOOGLE_CLIENT_ID       CPGE_GOOGLE_CLIENT_SECRET
//   CPGE_GOOGLE_REFRESH_TOKEN   obtenu avec « npm run relier-drive »
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const env = (n: string) => (Deno.env.get(n) || '').trim();

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ code: 'CPGE_METHODE' }, 405);
  try {
    // 1. Qui appelle ? Supabase vérifie lui-même la session.
    const auth = req.headers.get('Authorization') || '';
    const r = await fetch(env('SUPABASE_URL') + '/auth/v1/user', { headers: { Authorization: auth, apikey: req.headers.get('apikey') || env('SUPABASE_ANON_KEY') } });
    if (!r.ok) return json({ code: 'CPGE_SESSION' }, 401);
    const u = await r.json();

    // 2. Est-ce la bonne personne ? Sans adresse configurée, personne ne passe.
    const permis = env('CPGE_EMAIL').toLowerCase();
    if (!permis) return json({ code: 'CPGE_CONFIG' }, 503);
    if (!u.email_confirmed_at || String(u.email || '').toLowerCase() !== permis) return json({ code: 'CPGE_REFUS' }, 403);

    // 3. Accès temporaire à Drive.
    const id = env('CPGE_GOOGLE_CLIENT_ID'), secret = env('CPGE_GOOGLE_CLIENT_SECRET'), jeton = env('CPGE_GOOGLE_REFRESH_TOKEN');
    if (!id || !secret || !jeton) return json({ code: 'CPGE_CONFIG' }, 503);
    const g = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: jeton, grant_type: 'refresh_token' }) });
    const d = await g.json().catch(() => ({}));
    if (!g.ok || !d.access_token) {
      console.error('Google a refusé le renouvellement :', d.error || g.status);   // jamais le jeton
      return json({ code: d.error === 'invalid_grant' ? 'CPGE_GOOGLE_EXPIRE' : 'CPGE_GOOGLE' }, 502);
    }
    return json({ jeton: d.access_token, duree: d.expires_in });
  } catch (e) {
    console.error(String((e && (e as Error).message) || e));
    return json({ code: 'CPGE_ERREUR' }, 500);
  }
});
