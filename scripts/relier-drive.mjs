// Relie CPGefiles à ton Google Drive : ouvre la page d'autorisation de Google, puis
// copie le jeton dans le presse-papiers, à coller dans les secrets de Supabase.
// Rien n'est écrit sur le disque ni affiché.
import http from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { spawn, spawnSync } from 'node:child_process';

const PORTEE = 'https://www.googleapis.com/auth/drive.file';
const b64 = b => b.toString('base64url');
const arret = m => { console.error('\n' + m); process.exit(1); };

const q = createInterface({ input: process.stdin, output: process.stdout });
const id = (await q.question('ID client Google : ')).trim();
const secret = (await q.question('Code secret du client : ')).trim();
q.close();
if (!/\.apps\.googleusercontent\.com$/.test(id)) arret('L\'ID client doit se terminer par .apps.googleusercontent.com');
if (!secret) arret('Le code secret est vide.');

const verif = b64(randomBytes(48)), etat = b64(randomBytes(24));
const serveur = http.createServer();
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const retour = `http://127.0.0.1:${serveur.address().port}`;
const adresse = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
  client_id: id, redirect_uri: retour, response_type: 'code', scope: PORTEE, access_type: 'offline', prompt: 'consent',
  state: etat, code_challenge: b64(createHash('sha256').update(verif).digest()), code_challenge_method: 'S256',
});
console.log('\nTon navigateur va s\'ouvrir. Choisis ton compte Google, puis autorise CPGefiles.\nS\'il ne s\'ouvre pas, copie cette adresse dedans :\n\n' + adresse + '\n');
const [cmd, ...args] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', adresse] : process.platform === 'darwin' ? ['open', adresse] : ['xdg-open', adresse];
spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();

const code = await new Promise(ok => {
  const delai = setTimeout(() => arret('Aucune réponse après 5 minutes. Relance la commande.'), 3e5);
  serveur.on('request', (req, res) => {
    const p = new URL(req.url, retour).searchParams;
    if (!p.has('state')) { res.writeHead(404); return res.end(); }
    const bon = p.get('state') === etat && p.get('code');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
    res.end(`<meta charset="utf-8"><body style="font:18px system-ui;display:grid;place-items:center;height:90vh"><p>${bon ? 'C\'est bon, tu peux fermer cet onglet et revenir au terminal.' : 'Autorisation refusée. Retourne au terminal.'}</p>`);
    clearTimeout(delai);
    if (!bon) setTimeout(() => arret('Autorisation refusée ou incomplète.'), 300); else ok(p.get('code'));
  });
});
serveur.close();

const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, code, code_verifier: verif, redirect_uri: retour, grant_type: 'authorization_code' }) });
const d = await r.json();
if (!r.ok || !d.refresh_token) arret('Google a refusé : ' + (d.error_description || d.error || 'aucun jeton reçu') + '. Vérifie l\'ID et le code secret.');
if (!String(d.scope).split(' ').includes(PORTEE)) arret('L\'accès à Drive n\'a pas été coché. Relance la commande et accepte-le.');
if (d.refresh_token_expires_in) arret('Google n\'a donné qu\'un accès de quelques jours : l\'application est encore en mode « Test ».\nDans Google Auth Platform → Audience, clique sur « Publier l\'application », puis relance cette commande.');

const pp = process.platform === 'win32' ? ['clip'] : process.platform === 'darwin' ? ['pbcopy'] : null;
if (pp && spawnSync(pp[0], { input: d.refresh_token }).status === 0) console.log('Jeton copié dans le presse-papiers.\nColle-le dans Supabase, secret CPGE_GOOGLE_REFRESH_TOKEN. Ne le colle nulle part ailleurs.');
else console.log('Colle ce jeton dans Supabase, secret CPGE_GOOGLE_REFRESH_TOKEN, et nulle part ailleurs :\n\n' + d.refresh_token);
process.exit(0);
