<img src="build/logo.svg" width="96" alt="">

# CPGefiles

Application personnelle pour ranger mes fichiers de prépa (cours, TD, DS, colles) dans mon Google Drive.

Réservée à un seul compte, avec une limite de 50 Go. Pour relier Google Drive la première fois : [docs/INSTALLATION.md](docs/INSTALLATION.md).

## Lancer

Il faut [Node.js](https://nodejs.org) 22 ou plus.

```bash
npm install
npm start
```

`npm run demo` ouvre l'application avec des fichiers d'exemple, sans connexion.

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

Le repo est public : aucun secret n'y est stocké. Les accès à Google restent dans les secrets de Supabase, et une fonction serveur refuse tout autre compte que le propriétaire. L'adresse et la clé `sb_publishable` visibles dans `js/config.js` sont publiques par conception. `npm install` active une vérification avant chaque commit, refaite par GitHub à chaque envoi. Pour la lancer à la main : `npm run secrets`.
