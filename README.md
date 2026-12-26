<img src="build/logo.svg" width="96" alt="">

# CPGefiles

Application personnelle pour ranger mes fichiers de prépa (cours, TD, DS, colles) dans mon Google Drive.

**État : maquette.** L'interface fonctionne avec des fichiers d'exemple. Google Drive et la connexion au compte ne sont pas encore reliés, et rien n'est enregistré à la fermeture.

## Lancer

Il faut [Node.js](https://nodejs.org) 22 ou plus.

```bash
npm install
npm start
```

Sans installation, `index.html` s'ouvre aussi dans un navigateur.

## Raccourcis

| Touche | Action |
|---|---|
| `Ctrl` `K` | Rechercher |
| `Entrée` | Ouvrir |
| `F2` | Renommer |
| `Suppr` | Mettre à la corbeille |
| `Ctrl` `A` | Tout sélectionner |
| `Retour arrière` | Dossier parent |

## Sécurité

Le repo est public : aucun secret n'y est stocké. `npm install` active une vérification avant chaque commit, refaite par GitHub à chaque envoi. Pour la lancer à la main : `npm run secrets`.
