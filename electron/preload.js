/* Pont entre la page et le système. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('cpgeBureau', {
  plateforme: process.platform,
  theme: t => ipcRenderer.send('cpge:theme', t),
});
