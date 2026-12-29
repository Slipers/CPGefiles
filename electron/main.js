/* CPGefiles : application de bureau (Electron). */
const { app, BrowserWindow, ipcMain, Menu, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { autoUpdater } = require('electron-updater');

const COULEURS = { light: { color: '#00000000', symbolColor: '#f3f0ff' }, dark: { color: '#00000000', symbolColor: '#f3f0ff' } };
const PAGE = path.join(__dirname, '..', 'index.html');
const BANDE = 41;   // hauteur des boutons de la fenêtre, à côté des onglets
let win = null, jetonVideo = null;

function creer() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 720, minHeight: 540, show: false,
    title: 'CPGefiles', icon: path.join(__dirname, '..', 'build', 'icon.png'), backgroundColor: '#1b1340',
    titleBarStyle: 'hidden',
    titleBarOverlay: process.platform === 'win32' ? { ...COULEURS.light, height: BANDE } : undefined,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  // La fenêtre n'affiche que l'application : ni page web, ni fenêtre supplémentaire
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // Seule permission : le plein écran, pour les vidéos
  win.webContents.session.setPermissionRequestHandler((wc, permission, repondre) => repondre(permission === 'fullscreen'));
  // Une balise vidéo ne sait pas donner l'accès à Drive : on l'ajoute à ses requêtes, et à elles seules
  win.webContents.session.webRequest.onBeforeSendHeaders({ urls: ['https://www.googleapis.com/drive/v3/files/*'] }, (d, suite) => suite(d.resourceType === 'media' && jetonVideo ? { requestHeaders: { ...d.requestHeaders, Authorization: 'Bearer ' + jetonVideo } } : {}));
  // Un envoi est en cours : on demande avant de fermer
  win.webContents.on('will-prevent-unload', e => {
    const r = dialog.showMessageBoxSync(win, { type: 'warning', title: 'CPGefiles', message: 'Un travail n\'est pas terminé.', detail: 'Un envoi vers Google Drive est en cours, ou un ensemble de mnemo n\'est pas enregistré. Si tu fermes maintenant, ce qui reste sera perdu.', buttons: ['Attendre', 'Fermer quand même'], defaultId: 0, cancelId: 0 });
    if (r === 1) e.preventDefault();
  });
  win.loadFile(PAGE, process.argv.includes('--demo') ? { search: 'demo' } : undefined);
}

ipcMain.on('cpge:theme', (e, t) => { if (win && win.setTitleBarOverlay && process.platform === 'win32') win.setTitleBarOverlay({ ...(COULEURS[t] || COULEURS.light), height: BANDE }); });

/* Seule la page de l'application peut appeler les fonctions ci-dessous */
const gerer = (nom, f) => ipcMain.handle('cpge:' + nom, (e, ...a) => { if (!win || e.senderFrame !== win.webContents.mainFrame) throw new Error('refusé'); return f(...a); });

gerer('jeton-video', j => { jetonVideo = typeof j === 'string' && /^[\w.~+/=-]+$/.test(j) ? j : null; });

/* Nom accepté par Windows, sans chemin caché */
const propre = n => { const s = String(n).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(0, 180) || 'fichier'; return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s) ? '_' + s : s; };
const existe = p => fsp.access(p).then(() => true, () => false);

/* ---------- Export : écriture par morceaux dans l'emplacement choisi ---------- */
let sortie = null, suivant = 0;
const ouverts = new Map();
gerer('export-ou', async nom => {
  const r = nom ? await dialog.showSaveDialog(win, { title: 'Exporter', defaultPath: path.join(app.getPath('downloads'), propre(nom)) })
    : await dialog.showOpenDialog(win, { title: 'Choisir le dossier d\'export', buttonLabel: 'Exporter ici', defaultPath: app.getPath('downloads'), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return false;
  sortie = nom ? { fichier: r.filePath } : { dossier: r.filePaths[0] };
  return true;
});
gerer('ecrire-ouvrir', async chemin => {
  if (!sortie) throw new Error('Aucun emplacement choisi.');
  let but = sortie.fichier;
  if (!but) {
    but = path.join(sortie.dossier, ...chemin.map(propre));
    await fsp.mkdir(path.dirname(but), { recursive: true });
    const { dir, name, ext } = path.parse(but);
    for (let i = 2; await existe(but); i++) but = path.join(dir, `${name} (${i})${ext}`);   // n'écrase rien
  }
  const id = ++suivant;
  ouverts.set(id, { f: await fsp.open(but + '.part', 'w'), but });
  return id;
});
gerer('ecrire', async (id, octets) => { await ouverts.get(id).f.writeFile(octets); });
gerer('ecrire-fermer', async (id, bon) => { const o = ouverts.get(id); ouverts.delete(id); await o.f.close(); if (bon) await fsp.rename(o.but + '.part', o.but); else await fsp.rm(o.but + '.part', { force: true }); });

/* ---------- Copies ouvertes dans leur logiciel ----------
   Une copie de travail par fichier ; à chaque enregistrement, la page l'envoie sur Drive.
   « envoye » est la date de la dernière version envoyée : une copie plus récente n'est
   jamais écrasée, même si l'application a été fermée entre-temps. */
const OUVRABLES = /\.(lhe|docx|odt|xlsx|ods|pptx|odp)$/i;
const RACINE = () => path.join(app.getPath('userData'), 'ouverts');
let copies = null;
const suivis = new Set();
const lireCopies = () => copies || (copies = (() => { try { return JSON.parse(fs.readFileSync(path.join(RACINE(), 'index.json'), 'utf8')); } catch (e) { return {}; } })());
const garderCopies = () => { fs.mkdirSync(RACINE(), { recursive: true }); fs.writeFileSync(path.join(RACINE(), 'index.json'), JSON.stringify(copies)); };
const lieu = id => { const c = lireCopies()[id]; return c && path.join(RACINE(), id, c.nom); };
const date = p => { try { return fs.statSync(p).mtimeMs; } catch (e) { return 0; } };
function suivre(id) {
  const p = lieu(id); if (suivis.has(p)) return; suivis.add(p);
  let minuteur;
  fs.watchFile(p, { interval: 1500 }, a => { if (!a.mtimeMs || a.mtimeMs === (lireCopies()[id] || {}).envoye) return; clearTimeout(minuteur); minuteur = setTimeout(() => { if (win) win.webContents.send('cpge:copie', id); }, 1200); });
}
gerer('ouvrir-copie', async (id, nom, octets) => {
  if (!/^[\w-]{1,100}$/.test(id) || !OUVRABLES.test(nom)) throw new Error('Ce type de fichier ne s\'ouvre pas depuis CPGefiles.');
  lireCopies(); nom = propre(nom);
  const c = copies[id], ancien = c && lieu(id), enAvance = c && date(ancien) && date(ancien) !== c.envoye;
  if (!enAvance) {
    const p = path.join(RACINE(), id, nom);
    await fsp.mkdir(path.dirname(p), { recursive: true });
    try { await fsp.writeFile(p, Buffer.from(octets)); } catch (e) { return 'Ce fichier est déjà ouvert dans son logiciel.'; }
    copies[id] = { nom, envoye: date(p) }; garderCopies();
  } else if (win) win.webContents.send('cpge:copie', id);
  suivre(id);
  const err = await shell.openPath(lieu(id));
  return err ? 'Aucun logiciel installé n\'ouvre ce type de fichier.' : '';
});
const lues = {};
gerer('lire-copie', async id => { const p = lieu(id); if (!p || !date(p)) return null; lues[id] = date(p); const b = await fsp.readFile(p); return b.length ? b : null; });
gerer('copie-envoyee', id => { if (lireCopies()[id]) { copies[id].envoye = lues[id]; garderCopies(); } });
gerer('copies-modifiees', () => Object.keys(lireCopies()).filter(id => { const d = date(lieu(id)); if (d) suivre(id); return d && d !== copies[id].envoye; }));
// Déconnexion : on efface les copies déjà envoyées, jamais un travail non enregistré sur Drive
gerer('oublier-copies', async () => { for (const id of Object.keys(lireCopies())) { const p = lieu(id); if (date(p) && date(p) !== copies[id].envoye) continue; fs.unwatchFile(p); suivis.delete(p); await fsp.rm(path.join(RACINE(), id), { recursive: true, force: true }).catch(() => {}); delete copies[id]; } garderCopies(); });

/* ---------- Mises à jour ----------
   Comme LaTeX Home Edition : à chaque ouverture, l'application regarde dans les Releases
   GitHub, télécharge la nouvelle version, puis redémarre dessus. La page affiche l'avancement
   et choisit le moment (jamais pendant un envoi). Reportée, elle s'installe à la fermeture. */
let prete = null, visee = null;
const direMaj = m => { if (win) win.webContents.send('cpge:maj', m); };
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.disableWebInstaller = true;
autoUpdater.logger = null;
autoUpdater.on('update-available', i => { visee = i.version; direMaj({ etat: 'cours', version: visee, p: 0 }); });
autoUpdater.on('download-progress', p => direMaj({ etat: 'cours', version: visee, p: Math.round(p.percent) }));
autoUpdater.on('update-downloaded', i => { prete = i.version; direMaj({ etat: 'prete', version: prete }); });
autoUpdater.on('error', () => { if (!prete) direMaj({ etat: 'rien' }); });   // hors ligne : nouvel essai plus tard
function chercherMaj() { if (app.isPackaged && !prete) autoUpdater.checkForUpdates().catch(() => {}); }
// Seul lien externe permis : ouvrir un de ses fichiers sur drive.google.com
gerer('ouvrir-drive', u => { if (/^https:\/\/drive\.google\.com\/(drive\/folders|file\/d)\/[\w-]+(\/view)?$/.test(u)) return shell.openExternal(u); });
gerer('version', () => app.getVersion());
gerer('installer-maj', () => { if (prete) autoUpdater.quitAndInstall(true, true); });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  /* Raccourcis des onglets. Un PDF affiché garde le clavier pour lui : on les prend avant la page. */
  app.on('web-contents-created', (e, wc) => wc.on('before-input-event', (ev, t) => {
    const c = /^Digit([1-9])$/.exec(t.code), k = c ? c[1] : t.key.toLowerCase();
    if (!win || t.type !== 'keyDown' || !(t.control || t.meta) || t.alt || !/^(t|w|tab|[1-9])$/.test(k)) return;
    ev.preventDefault(); win.webContents.send('cpge:touche', { k, maj: t.shift, repete: t.isAutoRepeat });
  }));
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    app.setAppUserModelId('com.slipers.cpgefiles');
    creer();
    win.webContents.once('did-finish-load', chercherMaj); setInterval(chercherMaj, 4 * 3600e3);
    app.on('activate', () => { if (!win) creer(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
