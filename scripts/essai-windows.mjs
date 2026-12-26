// Essai de l'application installée, sur le Windows de GitHub, en mode démo.
//   node scripts/essai-windows.mjs <CPGefiles.exe>
import { _electron } from 'playwright';
const exe = process.argv[2], v = (n, c) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + n); if (!c) process.exitCode = 1; };
const a = await _electron.launch({ executablePath: exe, args: ['--demo'] });
const w = await a.firstWindow(), erreurs = [];
w.on('pageerror', e => erreurs.push(e.message));
await w.click('button[type=submit]', { timeout: 20000 });
v('8 matières affichées', await w.locator('.matiere').count() === 8);
v('pont avec le système', await w.evaluate(() => cpgeBureau.version()) === process.env.VERSION);
v('place des boutons de la fenêtre', await w.evaluate(() => document.querySelector('#compte').getBoundingClientRect().right <= navigator.windowControlsOverlay.getTitlebarAreaRect().right));
await w.click('#nav button:has-text("Anglais")');
await w.setInputFiles('#choix-fichiers', { name: 'essai.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') });
await w.waitForSelector('.ligne:has-text("essai.txt")', { timeout: 15000 });
v('import', true);
v('aucune erreur', !erreurs.length); if (erreurs.length) console.log(erreurs);
await w.click('[data-vue=dossier]');
if (process.env.CAPTURE) { const { execFileSync } = await import('node:child_process'); await new Promise(r => setTimeout(r, 1500)); execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${process.env.CAPTURE}')`]); const z = await w.evaluate(() => [screenX + innerWidth - 330, screenY, devicePixelRatio]); console.log('BOUTONS ' + execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Drawing; $i=New-Object System.Drawing.Bitmap '${process.env.CAPTURE}'; $x=[Math]::Max(0,[Math]::Min(${Math.round(z[0] * z[2])},$i.Width-330)); $y=[Math]::Max(0,${Math.round(z[1] * z[2])}); $c=$i.Clone((New-Object System.Drawing.Rectangle $x,$y,330,110),$i.PixelFormat); $m=New-Object System.IO.MemoryStream; $c.Save($m,[System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($m.ToArray())`]).toString().trim()); }
await a.close();
