/* Réglages propres au site, chargés avant les modules partagés avec l'application. */
window.CF = {
  SITE: true,
  // iPhone et iPad n'affichent que la première page d'un PDF intégré, Android aucun
  SANS_PDF: navigator.pdfViewerEnabled === false || /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1),
  // Rien n'est gardé sur l'appareil : ni liste, ni fichier
  local: { lire: async () => undefined, ecrire: async () => {}, oter: async () => {}, cles: async () => [], vider: async () => {} },
};
