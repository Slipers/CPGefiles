/* Icônes : traits 24 × 24, dossiers colorés et vignettes de type de fichier. */
window.CF = window.CF || {};
(function () {
  const P = {
    plus: 'M12 5v14M5 12h14', fermer: 'M6 6l12 12M18 6L6 18', menu: 'M4 7h16M4 12h16M4 17h16', chevron: 'M9 6l6 6-6 6',
    recherche: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    dossier: 'M3 7a2 2 0 0 1 2-2h4l2.500 2.500H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    cartes: 'M8.500 8h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM3.500 14.500V7a2 2 0 0 1 2-2H15',
    onglet: 'M4 19V8a2 2 0 0 1 2-2h5l2 3h5a2 2 0 0 1 2 2v8zM12 12v4M10 14h4',
    dossierPlus: 'M3 7a2 2 0 0 1 2-2h4l2.500 2.500H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10.500v5M9.500 13h5',
    recent: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
    etoile: 'M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.800z',
    horsligne: 'M12 4v10M8 10.500l4 4 4-4M5 19h14',
    corbeille: 'M4 7h16M9 7V4.500h6V7M6 7l1 13h10l1-13M10 11v5M14 11v5',
    importer: 'M12 15V4M8 8l4-4 4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
    exporter: 'M12 4v11M8 11l4 4 4-4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
    grille: 'M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z',
    liste: 'M8.500 6H20M8.500 12H20M8.500 18H20M4 6h.01M4 12h.01M4 18h.01',
    soleil: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
    lune: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
    points: 'M5 12h.01M12 12h.01M19 12h.01', crayon: 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19z', deplacer: 'M3 7a2 2 0 0 1 2-2h4l2.500 2.500H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 13h6M12.500 10.500L15 13l-2.500 2.500',
    restaurer: 'M4 5v5h5M4.500 10a8 8 0 1 1-.500 4', oeil: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    check: 'M5 12.500l4.500 4.500L19 7.500', tri: 'M8 5v14M4.500 15.500L8 19l3.500-3.500M16 19V5M12.500 8.500L16 5l3.500 3.500', lhe: 'M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4',
    sortir: 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h9', gauche: 'M15 6l-6 6 6 6', haut: 'M12 19V5M6 11l6-6 6 6', bas: 'M12 5v14M6 13l6 6 6-6',
    copier: 'M9 9h11v11H9zM5 15H4V4h11v1', lien: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
    reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', drive: 'M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4', clavier: 'M3 7h18v11H3zM7 11h.01M11 11h.01M15 11h.01M8 14.500h8', coller: 'M9 4h6v3H9zM8 5.500H6V20h12V5.500h-2', rien: '',
    palette: 'M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2.200-.500-1.300.300-2.300 1.700-2.300h2.300a3 3 0 0 0 3-3c0-5.300-3.800-9.500-8.500-9.500zM7.500 12h.01M10 8h.01M14.500 8h.01',
  };
  const icone = (n, t) => `<svg class="i" width="${t || 20}" height="${t || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

  // Signe dessiné sur la face du dossier (repère 48 × 40)
  const SIGNES = {
    maths: '<path d="M28.500 18.500c-1-2.300-4.300-2.300-4.900 1.300l-1.800 10.400c-.600 3.600-3.900 3.600-4.900 1.300"/>',
    physique: '<path d="M16 25c2-7 5-7 8 0s6 7 8 0"/>',
    chimie: '<path d="M21.500 18h5M22.500 18v4.500L18 31h12l-4.500-8.500V18"/>',
    si: '<circle cx="24" cy="25" r="3.600"/><path d="M24 18v2.500M24 29.500V32M17 25h2.500M28.500 25H31M19 20l1.800 1.800M27.200 28.200L29 30M19 30l1.800-1.800M27.200 21.800L29 20"/>',
    info: '<path d="M20 20.500L15.500 25l4.500 4.500M28 20.500l4.500 4.500-4.500 4.500"/>',
    francais: '<path d="M22 21l-4 4 4 4M29 21l-4 4 4 4"/>',
    anglais: '<path d="M16.500 20h15v8.500h-8L20 31.500v-3h-3.500z"/>',
    tipe: '<path d="M21.500 29.500h5M22.500 32h3M21.500 29.500c0-2-3-3-3-6a5.500 5.500 0 0 1 11 0c0 3-3 4-3 6"/>',
    racine: '<path d="M16 26l2.500-1 3 6.500L25.500 19H32"/>',
    somme: '<path d="M29.500 21v-2.500h-11L24 25l-5.500 6.500h11V29"/>',
    pi: '<path d="M17 20h14M21 20v11.500M27.500 20v8.500c0 2 1 3 2.800 3"/>',
    geometrie: '<path d="M24 18l7.500 13h-15z"/>',
    courbe: '<path d="M17 18v13.500h14.500M20 27.500l3.500-4 3 2.500 4.500-6"/>',
    cube: '<path d="M24 17.500l6.500 3.700v7.600L24 32.500l-6.500-3.700v-7.600zM17.500 21.200L24 25l6.500-3.800M24 25v7.500"/>',
    atome: '<g stroke-width="1.700"><ellipse cx="24" cy="25" rx="8.500" ry="3.300"/><ellipse cx="24" cy="25" rx="8.500" ry="3.300" transform="rotate(60 24 25)"/><ellipse cx="24" cy="25" rx="8.500" ry="3.300" transform="rotate(120 24 25)"/></g>',
    eclair: '<path d="M25.500 17.500l-7 8.500h5l-1.500 6.500 7-8.500h-5z"/>',
    aimant: '<path d="M17.500 18.500V25a6.500 6.500 0 0 0 13 0v-6.500h-4V25a2.500 2.500 0 0 1-5 0v-6.500z"/>',
    goutte: '<path d="M24 17.500c3 4 5.500 6.500 5.500 9.500a5.500 5.500 0 0 1-11 0c0-3 2.500-5.500 5.500-9.500z"/>',
    livre: '<path d="M24 20.500c-2-1.500-4.500-2-7.500-2V30c3 0 5.500.500 7.500 2 2-1.500 4.500-2 7.500-2V18.500c-3 0-5.500.500-7.500 2zM24 20.500V32"/>',
    crayon: '<path d="M17.500 31.500l1-4L27 19l3 3-8.500 8.500z"/>',
    globe: '<g stroke-width="1.900"><circle cx="24" cy="25" r="7"/><path d="M17 25h14M24 18c2.300 2 3.300 4.500 3.300 7s-1 5-3.300 7c-2.300-2-3.300-4.500-3.300-7s1-5 3.300-7z"/></g>',
    drapeau: '<path d="M18.500 32V18.500H30l-2.500 4 2.500 4H18.500"/>',
    etoile: '<path d="M24 17.500l2.300 4.700 5.200.700-3.800 3.600.900 5.100-4.600-2.500-4.600 2.500.900-5.100-3.800-3.600 5.200-.700z"/>',
    coeur: '<path d="M24 31.500c-5-3.500-7.500-6-7.500-9a3.900 3.900 0 0 1 7.500-1.500 3.900 3.900 0 0 1 7.500 1.500c0 3-2.500 5.500-7.500 9z"/>',
    horloge: '<circle cx="24" cy="25" r="7"/><path d="M24 21v4l3 2"/>',
    calendrier: '<path d="M17.500 20.500h13v11h-13zM17.500 24.500h13M21 18v3M27 18v3"/>',
    coche: '<path d="M17.500 25.500l4.500 4.500 8.500-9.500"/>',
    cible: '<circle cx="24" cy="25" r="7"/><circle cx="24" cy="25" r="2.200"/>',
    trophee: '<path d="M20.500 18.500h7v5a3.500 3.500 0 0 1-7 0zM20.500 20H17c0 3 1.500 4.500 4 4.500M27.500 20H31c0 3-1.500 4.500-4 4.500M24 27v4.500M20.500 31.500h7"/>',
    musique: '<path d="M21.500 29.500v-10l8-1.500v9.500"/><circle cx="19.500" cy="29.500" r="2"/><circle cx="27.500" cy="27.500" r="2"/>',
    image: '<path d="M16.500 19h15v12h-15zM16.500 28l4-4 3.500 3.500 2.500-2 5 4"/>',
  };
  // Choix proposés quand on personnalise un dossier
  CF.SIGNES = [['', 'Aucune icône'], ['maths', 'Intégrale'], ['racine', 'Racine carrée'], ['somme', 'Somme'], ['pi', 'Pi'], ['geometrie', 'Triangle'], ['courbe', 'Courbe'], ['cube', 'Cube'],
    ['physique', 'Onde'], ['atome', 'Atome'], ['eclair', 'Éclair'], ['aimant', 'Aimant'], ['chimie', 'Fiole'], ['goutte', 'Goutte'], ['si', 'Engrenage'], ['info', 'Code'],
    ['francais', 'Guillemets'], ['livre', 'Livre'], ['crayon', 'Crayon'], ['anglais', 'Bulle'], ['globe', 'Globe'], ['drapeau', 'Drapeau'], ['tipe', 'Ampoule'], ['cible', 'Cible'],
    ['etoile', 'Étoile'], ['coeur', 'Cœur'], ['trophee', 'Trophée'], ['coche', 'Coche'], ['horloge', 'Horloge'], ['calendrier', 'Calendrier'], ['musique', 'Musique'], ['image', 'Image']];
  CF.COULEURS = [['violet', 'Violet'], ['bleu', 'Bleu'], ['turquoise', 'Turquoise'], ['vert', 'Vert'], ['jaune', 'Jaune'], ['orange', 'Orange'], ['rouge', 'Rouge'], ['rose', 'Rose'], ['gris', 'Gris']];
  const dossier = (couleur, signe) => `<svg class="dos c-${couleur || 'gris'}" viewBox="0 0 48 40" aria-hidden="true"><path class="d1" d="M3 8a5 5 0 0 1 5-5h9c1.700 0 3.300.800 4.300 2.100L23.500 8H40a5 5 0 0 1 5 5v18H3z"/><path class="d2" d="M3 17a4 4 0 0 1 4-4h34a4 4 0 0 1 4 4v15a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/>${SIGNES[signe] ? `<g fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${SIGNES[signe]}</g>` : ''}</svg>`;

  const TYPES = {
    pdf: ['PDF', '#e5484d'], lhe: ['LHE', '#6d4aff'], tex: ['TEX', '#6d4aff'], py: ['PY', '#2f7de1'], ipynb: ['PY', '#2f7de1'],
    png: ['IMG', '#0e9f8e'], jpg: ['IMG', '#0e9f8e'], jpeg: ['IMG', '#0e9f8e'], webp: ['IMG', '#0e9f8e'], svg: ['IMG', '#0e9f8e'], gif: ['IMG', '#0e9f8e'],
    docx: ['DOC', '#3b6fd8'], odt: ['DOC', '#3b6fd8'], txt: ['TXT', '#6f6c7d'], md: ['TXT', '#6f6c7d'],
    xlsx: ['XLS', '#1f9254'], csv: ['CSV', '#1f9254'], pptx: ['PPT', '#d9680f'], zip: ['ZIP', '#9a7b12'], mp4: ['VID', '#c02f86'], m4v: ['VID', '#c02f86'], mov: ['VID', '#c02f86'], webm: ['VID', '#c02f86'], mkv: ['VID', '#c02f86'], ogv: ['VID', '#c02f86'], avi: ['VID', '#c02f86'], wmv: ['VID', '#c02f86'], mpg: ['VID', '#c02f86'], mp3: ['SON', '#c02f86'],
  };
  const ext = nom => { const m = /\.([a-z0-9]{1,8})$/i.exec(nom); return m ? m[1].toLowerCase() : ''; };
  const type = nom => TYPES[ext(nom)] || ['···', '#6f6c7d'];
  const fichier = nom => { const [l, c] = type(nom); return `<svg class="fic" viewBox="0 0 40 40" aria-hidden="true"><path class="f1" d="M8 6a4 4 0 0 1 4-4h12l9 9v23a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z"/><path class="f2" d="M24 2l9 9h-6a3 3 0 0 1-3-3z"/><rect x="4" y="19" width="26" height="13" rx="3.500" fill="${c}"/><text x="17" y="28.700" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">${l}</text></svg>`; };
  // Types ouverts dans leur logiciel depuis l'application de bureau (jamais de programme)
  CF.OUVRABLES = ['lhe', 'docx', 'odt', 'xlsx', 'ods', 'pptx', 'odp'];
  Object.assign(CF, { icone, dossier, fichier, ext, type });
})();
