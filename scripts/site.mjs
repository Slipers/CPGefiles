// Assemble le site dans _site/ : ses propres pages (site/) et les modules partagés.
//   node scripts/site.mjs             seulement assembler
//   node scripts/site.mjs --publier   puis envoyer le résultat sur la branche « site »
// GitHub Pages sert cette branche : https://slipers.github.io/CPGefiles/
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const S = '_site', { version } = JSON.parse(readFileSync('package.json', 'utf8'));
rmSync(S, { recursive: true, force: true }); mkdirSync(S);
cpSync('site', S, { recursive: true });   // site/mnemo est une copie de Slipers/mnemo (index.html, css, js, vendor) ; l'application l'affiche aussi
for (const f of ['css/app.css', 'vendor/inter', 'vendor/supabase', 'build/logo.svg', 'build/icon.png', ...['config', 'icones', 'demo', 'compte', 'drive', 'stock', 'apercu', 'envois', 'depot'].map(n => `js/${n}.js`)]) cpSync(f, `${S}/${f}`, { recursive: true });
// Le numéro de version évite de mélanger une page récente et d'anciens scripts gardés en cache
for (const p of ['index.html', 'mnemo/index.html']) writeFileSync(`${S}/${p}`, readFileSync(`${S}/${p}`, 'utf8').replace(/((?:src|href)="[^"#:]+\.(?:js|css))"/g, `$1?v=${version}"`));
writeFileSync(`${S}/.nojekyll`, '');
console.log(`Site ${version} assemblé dans ${S}/`);

if (process.argv.includes('--publier')) {
  if (execFileSync('git', ['status', '--porcelain', '--', 'site', 'js', 'css', 'vendor', 'build', 'package.json']).length) { console.error('Il reste des changements non commités : commite-les avant de publier.'); process.exit(1); }
  execFileSync('node', ['scripts/verifier-secrets.mjs'], { stdio: 'inherit' });
  const env = { ...process.env, GIT_INDEX_FILE: `${process.cwd()}/.git/index-site` };
  const git = (...a) => execFileSync('git', a, { env, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
  rmSync(env.GIT_INDEX_FILE, { force: true });
  git('--work-tree=' + S, 'add', '-A', '-f', '.');
  const arbre = git('write-tree'); rmSync(env.GIT_INDEX_FILE, { force: true });
  const avant = git('ls-remote', 'origin', 'refs/heads/site').split('\t')[0];
  if (avant) git('fetch', '-q', 'origin', 'refs/heads/site');
  if (avant && git('rev-parse', avant + '^{tree}') === arbre) { console.log('Déjà à jour.'); process.exit(0); }
  const pied = process.env.PIED ? '\n\n' + process.env.PIED : '';
  const c = git('commit-tree', arbre, ...(avant ? ['-p', avant] : []), '-m', `Site ${version}${pied}`);
  git('push', 'origin', c + ':refs/heads/site');
  console.log('Site envoyé sur la branche « site ».');
}
