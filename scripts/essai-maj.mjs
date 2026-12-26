// L'application installée doit trouver une version plus récente, la télécharger, l'installer
// et se relancer sans aucun clic. Un petit serveur local remplace GitHub.
//   node scripts/essai-maj.mjs <CPGefiles.exe> <dossier de la nouvelle version> <version>
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
const [exe, dossier, version] = process.argv.slice(2);
const ps = c => { try { return execFileSync('powershell', ['-NoProfile', '-Command', c], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const serveur = createServer((q, r) => {
  const f = join(dossier, basename(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  console.log(q.method, basename(f));
  if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-length': statSync(f).size }); createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1', () => {
  const y = join(dirname(exe), 'resources', 'app-update.yml'), cache = readFileSync(y, 'utf8').match(/^updaterCacheDirName:.*$/m)[0];
  writeFileSync(y, `provider: generic\nurl: http://127.0.0.1:${serveur.address().port}\n${cache}\n`);
  spawn(exe, { detached: true, stdio: 'ignore' }).unref();
  const fin = Date.now() + 180e3;
  const t = setInterval(() => {
    const v = ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`), ouverte = ps('@(Get-Process CPGefiles -ErrorAction SilentlyContinue).Count');
    const bon = v.startsWith(version) && +ouverte > 0;
    if (!bon && Date.now() < fin) return;
    clearInterval(t); console.log(bon ? 'ok    ' : 'ÉCHEC ', `version ${v}, processus ouverts : ${ouverte}`);
    ps('Stop-Process -Name CPGefiles -Force'); process.exit(bon ? 0 : 1);
  }, 3000);
});
