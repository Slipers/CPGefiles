<img src="build/logo.svg" width="96" alt="">

# CPGefiles

Application personnelle pour ranger mes fichiers de prépa (cours, TD, DS, colles) dans mon Google Drive.

Réservée à un seul compte, avec une limite de 50 Go. Pour relier Google Drive la première fois : [docs/INSTALLATION.md](docs/INSTALLATION.md).

## Installer

Télécharger `CPGefiles-Setup` dans la [dernière version](https://github.com/Slipers/CPGefiles/releases/latest), puis l'ouvrir. L'application n'est pas signée : si Windows affiche un avertissement, *Informations complémentaires* puis *Exécuter quand même*. Les mises à jour s'installent ensuite toutes seules.

## Lancer depuis le code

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

## Publier une version

Changer `version` dans `package.json`, puis pousser un tag `vX.Y.Z` du même numéro. GitHub construit l'installateur, le teste sous Windows et ne le publie que si tout passe.

## Sécurité

Le repo est public : aucun secret n'y est stocké. Les accès à Google restent dans les secrets de Supabase, et une fonction serveur refuse tout autre compte que le propriétaire. L'adresse et la clé `sb_publishable` visibles dans `js/config.js` sont publiques par conception. `npm install` active une vérification avant chaque commit, refaite par GitHub à chaque envoi. Pour la lancer à la main : `npm run secrets`.
