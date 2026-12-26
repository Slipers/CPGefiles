// Refuse un commit qui contient un secret ou une adresse e-mail personnelle.
//   node scripts/verifier-secrets.mjs            tous les fichiers suivis par Git
//   node scripts/verifier-secrets.mjs --index    seulement ce qui va être commité
import { execFileSync } from 'node:child_process';

const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 28 });
const index = process.argv.includes('--index');
const fichiers = git(...(index ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] : ['ls-files', '-z'])).toString().split('\0').filter(Boolean);

const INTERDITS = [
  ['identifiant secret Google', /GOCSPX-[\w-]{10,}/],
  ['jeton de renouvellement Google', /\b1\/\/0[\w-]{20,}/],
  ['jeton d\'accès Google', /\bya29\.[\w-]{20,}/],
  ['clé API Google', /\bAIza[\w-]{30,}/],
  ['clé secrète Supabase', /\bsb_secret_[\w-]{10,}/],
  ['jeton Supabase', /\bsbp_[a-f0-9]{30,}/],
  ['jeton JWT', /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{10,}/],
  ['jeton GitHub', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,})/],
  ['clé privée', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['adresse e-mail personnelle', /[\w.+-]+@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|proton|protonmail|orange|free|laposte)\.(com|fr|me|ch)\b/i],
];
const NOMS = /(^|\/)(\.env(\..+)?|CONTEXTE\.md|credentials[^/]*\.json|token[^/]*\.json|[^/]*secret[^/]*\.json|[^/]+\.(pem|key))$/i;

let n = 0;
const signaler = (f, l, quoi) => { n++; console.error(`  ${f}${l ? ':' + l : ''}  ${quoi}`); };
for (const f of fichiers) {
  if (NOMS.test(f)) signaler(f, 0, 'fichier à ne jamais publier');
  const brut = git('show', ':' + f);
  if (brut.subarray(0, 8000).includes(0)) continue;
  brut.toString('utf8').split('\n').forEach((t, i) => { for (const [quoi, re] of INTERDITS) if (re.test(t)) signaler(f, i + 1, quoi); });
}
if (n) { console.error(`\n${n} problème(s) : rien ne doit partir sur GitHub avant correction.`); process.exit(1); }
console.log(`Aucun secret trouvé (${fichiers.length} fichiers vérifiés).`);
