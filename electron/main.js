/* CPGefiles : application de bureau (Electron). */
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');

const COULEURS = { light: { color: '#1b1340', symbolColor: '#f3f0ff' }, dark: { color: '#100c1e', symbolColor: '#f3f0ff' } };
const PAGE = path.join(__dirname, '..', 'index.html');
let win = null;

function creer() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 720, minHeight: 540, show: false,
    title: 'CPGefiles', icon: path.join(__dirname, '..', 'build', 'icon.png'), backgroundColor: '#1b1340',
    titleBarStyle: 'hidden',
    titleBarOverlay: process.platform === 'win32' ? { ...COULEURS.light, height: 59 } : undefined,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  // La fenêtre n'affiche que l'application : ni page web, ni fenêtre supplémentaire
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((wc, permission, repondre) => repondre(false));
  win.loadFile(PAGE);
}

ipcMain.on('cpge:theme', (e, t) => { if (win && win.setTitleBarOverlay && process.platform === 'win32') win.setTitleBarOverlay({ ...(COULEURS[t] || COULEURS.light), height: 59 }); });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    creer();
    app.on('activate', () => { if (!win) creer(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
