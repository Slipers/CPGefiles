/* Réglages publics. Aucun secret ici : l'adresse et la clé « publishable » de Supabase
   sont faites pour être visibles, l'accès est contrôlé par la fonction cpge-drive. */
window.CF = window.CF || {};
CF.SUPABASE_URL = 'https://temejdqaocdqqoodqjyk.supabase.co';
CF.SUPABASE_CLE = 'sb_publishable_MCpfjyXJgTyh64p80I5hiA_xAq30XtY';
CF.PAGE_COMPTE = 'https://slipers.github.io/latex-home-edition/compte/';
CF.MNEMO = 'https://slipers.github.io/CPGefiles/mnemo/';   // cartes de révision, copiées dans site/mnemo/
CF.avecMnemo = chemin => !!chemin.length && /anglais/i.test(chemin[0].nom);   // proposées seulement dans la matière Anglais
CF.QUOTA = 50e9;   // limite que je me fixe : 50 Go pour tout CPGefiles
CF.MODE_DEMO = /[?&]demo\b/.test(location.search);

// Dossiers créés dans Drive au premier lancement
CF.MODELE = [
  ['Mathématiques', 'maths', 'violet', ['Cours', 'TD', 'DS', 'DM', 'Colles']],
  ['Physique', 'physique', 'bleu', ['Cours', 'TD', 'TP', 'DS', 'DM', 'Colles']],
  ['Chimie', 'chimie', 'turquoise', ['Cours', 'TD', 'TP', 'DS']],
  ["Sciences de l'ingénieur", 'si', 'orange', ['Cours', 'TD', 'TP', 'DS']],
  ['Informatique', 'info', 'vert', ['Cours', 'TP', 'DS']],
  ['Français-Philo', 'francais', 'rose', ['Cours', 'Œuvres', 'Dissertations']],
  ['Anglais', 'anglais', 'rouge', ['Cours', 'Vocabulaire', 'Colles']],
  ['TIPE', 'tipe', 'jaune', ['Bibliographie', 'Expériences']],
];
