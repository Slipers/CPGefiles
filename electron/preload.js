/* Pont entre la page et le système. */
const { contextBridge, ipcRenderer } = require('electron');
const appel = nom => (...a) => ipcRenderer.invoke('cpge:' + nom, ...a);
contextBridge.exposeInMainWorld('cpgeBureau', {
  plateforme: process.platform,
  theme: t => ipcRenderer.send('cpge:theme', t),
  exportOu: appel('export-ou'), ecrireOuvrir: appel('ecrire-ouvrir'), ecrire: appel('ecrire'), ecrireFermer: appel('ecrire-fermer'),
  ouvrirCopie: appel('ouvrir-copie'), lireCopie: appel('lire-copie'), copieEnvoyee: appel('copie-envoyee'), copiesModifiees: appel('copies-modifiees'), oublierCopies: appel('oublier-copies'),
  version: appel('version'), ouvrirDrive: appel('ouvrir-drive'), ouvrirMnemo: appel('ouvrir-mnemo'), installerMaj: appel('installer-maj'), surMaj: f => ipcRenderer.on('cpge:maj', (e, v) => f(v)),
  surTouche: f => ipcRenderer.on('cpge:touche', (e, t) => f(t)),
  surCopie: f => ipcRenderer.on('cpge:copie', (e, id) => f(id)),
});
