// Essai de l'application installée, sur le Windows de GitHub, en mode démo.
//   node scripts/essai-windows.mjs <CPGefiles.exe>
import { _electron } from 'playwright';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const exe = process.argv[2], v = (n, c) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + n); if (!c) process.exitCode = 1; };
const a = await _electron.launch({ executablePath: exe, args: ['--demo'] });
const w = await a.firstWindow(), erreurs = [];
w.on('pageerror', e => erreurs.push(e.message));
await w.click('button[type=submit]', { timeout: 20000 });
v('8 matières affichées', await w.locator('.matiere').count() === 8);
v('pont avec le système', await w.evaluate(() => cpgeBureau.version()) === process.env.VERSION);
// Même avec beaucoup d'onglets, la barre s'arrête avant les boutons de la fenêtre, et le reste passe en dessous
for (let i = 0; i < 20; i++) await w.click('#o-plus');
v('place des boutons de la fenêtre', await w.evaluate(() => { const r = navigator.windowControlsOverlay.getTitlebarAreaRect(), p = s => document.querySelector(s).getBoundingClientRect(); return p('#o-plus').right <= r.right && p('#haut').top >= r.bottom; }));
for (let i = 0; i < 20; i++) await a.evaluate(({ BrowserWindow }) => { const c = BrowserWindow.getAllWindows()[0].webContents; for (const type of ['keyDown', 'keyUp']) c.sendInputEvent({ type, keyCode: 'W', modifiers: ['control'] }); });
await w.waitForFunction(() => document.querySelectorAll('.onglet').length === 1);
v('onglets fermés au clavier, la fenêtre reste', await w.locator('.matiere').count() === 8);
await w.click('#nav button:has-text("Anglais")');
await w.setInputFiles('#choix-fichiers', { name: 'essai.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') });
await w.waitForSelector('.ligne:has-text("essai.txt")', { timeout: 15000 });
v('import', true);
// Un dossier déposé depuis l'explorateur est recréé avec ses fichiers et ses sous-dossiers, même vides
const D = join(mkdtempSync(join(tmpdir(), 'cpge-')), 'Dossier déposé');
mkdirSync(join(D, 'Électricité', 'Vide'), { recursive: true }); writeFileSync(join(D, 'énoncé.txt'), 'un'); writeFileSync(join(D, 'Électricité', 'corrigé.txt'), 'deux');
const c = await w.context().newCDPSession(w), data = { items: [], files: [D], dragOperationsMask: 1 };
for (const [type, x, y] of [['dragEnter', 700, 420], ['dragOver', 720, 440], ['drop', 720, 440]]) await c.send('Input.dispatchDragEvent', { type, x, y, data });
await w.waitForFunction(() => /3 fichiers importés/.test(document.querySelector('#transferts').textContent), null, { timeout: 15000 });
v('dossier déposé', await w.evaluate(() => CF.stock.vivants().map(x => CF.stock.chemin(x.id).map(y => y.nom).join('/')).filter(n => n.includes('Dossier déposé')).sort().join('|')) === ['', '/énoncé.txt', '/Électricité', '/Électricité/Vide', '/Électricité/corrigé.txt'].map(n => 'Anglais/Dossier déposé' + n).sort().join('|'));
// Import annulé en route : rien n'arrive, et le dossier créé pour lui disparaît
const G = join(D, '..', 'À annuler'); mkdirSync(G); for (let i = 0; i < 9; i++) writeFileSync(join(G, `${i}.txt`), 'x');
data.files = [G]; for (const [type, x, y] of [['dragEnter', 700, 420], ['dragOver', 720, 440], ['drop', 720, 440]]) await c.send('Input.dispatchDragEvent', { type, x, y, data });
await w.click('#transferts [data-t=annuler]', { timeout: 5000 }); await w.waitForSelector('#transferts .t-annule');
await new Promise(r => setTimeout(r, 1500));
v('import annulé', await w.evaluate(() => CF.stock.vivants().filter(x => /^\d\.txt$/.test(x.nom)).length) < 9);
// Une vraie vidéo H.264 : elle se lit, et la barre d'espace marche
await w.setInputFiles('#choix-fichiers', new URL('essai.mp4', import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/i, ''));
await w.locator('.ligne .nom > b', { hasText: 'essai.mp4' }).dblclick(); await w.waitForFunction(() => { const x = document.querySelector('.volet video'); return x && x.readyState >= 2; }, null, { timeout: 10000 });
await w.keyboard.press('Space'); await new Promise(r => setTimeout(r, 900));
v('vidéo lue', await w.evaluate(() => document.querySelector('.volet video').currentTime) > .2);
await w.keyboard.press('Escape'); await w.waitForSelector('#apercu', { state: 'hidden' });
// mnemo s'affiche dans un onglet de l'application, depuis les fichiers installés
await w.click('#mnemo'); await w.frameLocator('.volet:not([hidden]) iframe').locator('#app h1, #app h2').first().waitFor({ timeout: 10000 });
v('mnemo dans un onglet', a.windows().length === 1 && await w.locator('.onglet').count() === 2);
// Vrai clic de souris : Windows, contrairement à Playwright, tient compte des zones qui déplacent la fenêtre
const clic = async z => {
  const r = await z.boundingBox(), p = await a.evaluate(({ BrowserWindow, screen }, r) => { const f = BrowserWindow.getAllWindows()[0]; f.focus(); const b = f.getContentBounds(); return screen.dipToScreenPoint({ x: Math.round(b.x + r.x + r.width / 2), y: Math.round(b.y + r.y + r.height / 2) }); }, r);
  const { execFileSync } = await import('node:child_process');
  execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, int e);'; [W.U]::SetCursorPos(${p.x}, ${p.y}); Start-Sleep -Milliseconds 200; [W.U]::mouse_event(2,0,0,0,0); [W.U]::mouse_event(4,0,0,0,0)`]);
  await new Promise(r => setTimeout(r, 800));
};
const M = w.frameLocator('.volet:not([hidden]) iframe');
await clic(M.locator('a.btn-create'));
v('bouton Créer de mnemo, clic réel', await M.locator('.editor-top').count() === 1);
await clic(M.locator('.acct-login'));
v('bouton Se connecter de mnemo, clic réel', await M.locator('[data-login]').count() === 1);
await w.click('.onglet[aria-selected=true] .o-x'); await w.waitForFunction(() => document.querySelectorAll('.onglet').length === 1);
v('aucune erreur', !erreurs.length); if (erreurs.length) console.log(erreurs);
await w.click('[data-vue=dossier]');
if (process.env.CAPTURE) { const { execFileSync } = await import('node:child_process'); await new Promise(r => setTimeout(r, 1500)); execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${process.env.CAPTURE}')`]); const z = await w.evaluate(() => [screenX + innerWidth - 330, screenY, devicePixelRatio]); console.log('BOUTONS ' + execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Drawing; $i=New-Object System.Drawing.Bitmap '${process.env.CAPTURE}'; $x=[Math]::Max(0,[Math]::Min(${Math.round(z[0] * z[2])},$i.Width-330)); $y=[Math]::Max(0,${Math.round(z[1] * z[2])}); $c=$i.Clone((New-Object System.Drawing.Rectangle $x,$y,330,110),$i.PixelFormat); $m=New-Object System.IO.MemoryStream; $c.Save($m,[System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($m.ToArray())`]).toString().trim()); }
await a.close();
