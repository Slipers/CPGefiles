<div align="center">

<img src="build/logo.svg" width="110" alt="Logo de CPGefiles">

# CPGefiles

**Tous mes fichiers de prépa au même endroit, rangés par matière, dans mon Google Drive.**

[Télécharger pour Windows](https://github.com/Slipers/CPGefiles/releases/latest) · [Installation](docs/INSTALLATION.md) · [Confidentialité](docs/CONFIDENTIALITE.md)

<img src="docs/capture.png" width="860" alt="Page d'accueil de CPGefiles, avec les derniers fichiers et un dossier par matière">

*Capture en mode démo, avec des fichiers d'exemple.*

</div>

## Le projet

En prépa, les cours, TD, DS, colles et fiches s'accumulent vite entre plusieurs appareils. CPGefiles les regroupe dans une application simple, avec un dossier par matière déjà prêt. Les fichiers sont stockés sur Google Drive.

C'est un projet **personnel** : un seul compte peut se connecter, tous les autres sont refusés par le serveur.

## Ce que fait l'application

- **Ranger** : un dossier par matière, avec ses sous-dossiers (Cours, TD, TP, DS, DM, Colles…).
- **Importer** : fichiers ou dossiers entiers, par glisser-déposer.
- **Lire** : aperçu des PDF, images, fichiers texte et programmes Python.
- **Modifier** : un document `.lhe` s'ouvre dans [LaTeX Home Edition](https://github.com/Slipers/latex-home-edition), et un document Word, Excel ou PowerPoint dans son logiciel. Chaque enregistrement revient dans CPGefiles.
- **Retrouver** : recherche instantanée, favoris et fichiers récents.
- **Travailler sans internet** : les fichiers choisis restent lisibles hors ligne.
- **Exporter** : un fichier ou un dossier, avec son arborescence.
- **Ne pas déborder** : l'espace utilisé est affiché, et l'import se bloque à 50 Go.

Un site minimaliste (consulter, importer, exporter) est en préparation.

## Installer

1. Télécharger `CPGefiles-Setup` dans la [dernière version](https://github.com/Slipers/CPGefiles/releases/latest), puis l'ouvrir.
2. Si Windows affiche un avertissement : *Informations complémentaires*, puis *Exécuter quand même*. L'application n'est pas signée.

Les mises à jour s'installent ensuite toutes seules : l'application les cherche à chaque ouverture.

## Comment ça marche

```mermaid
flowchart LR
  A[Application] -- "1. connexion" --> S[Supabase]
  S -- "2. accès d'environ 1 h" --> A
  A -- "3. fichiers" --> D[Google Drive]
```

1. La connexion utilise le compte LaTeX Home Edition, géré par Supabase.
2. Une fonction serveur vérifie que c'est le bon compte, puis donne un accès temporaire à Google Drive.
3. Les fichiers passent directement entre l'appareil et Google Drive.

L'application est faite avec Electron, en HTML, CSS et JavaScript, sans framework.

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

- Le repo est public : aucun secret n'y est stocké. Les accès à Google restent dans les secrets de Supabase.
- L'application ne voit que les fichiers qu'elle a créés, jamais le reste du Drive.
- L'adresse et la clé `sb_publishable` visibles dans `js/config.js` sont publiques par conception.
- Une vérification bloque tout commit contenant un secret ou une adresse e-mail personnelle. GitHub la refait à chaque envoi. Pour la lancer à la main : `npm run secrets`.

## Développer

Il faut [Node.js](https://nodejs.org) 22 ou plus.

```bash
npm install
npm start
```

`npm run demo` ouvre l'application avec des fichiers d'exemple, sans connexion. Pour relier Google Drive la première fois, suivre [docs/INSTALLATION.md](docs/INSTALLATION.md).

| Dossier | Contenu |
|---|---|
| `js/`, `css/`, `index.html` | l'interface et l'accès à Google Drive |
| `electron/` | la fenêtre, l'export, les fichiers ouverts et les mises à jour |
| `supabase/functions/` | la fonction serveur |
| `scripts/` | installation, vérification des secrets et essais Windows |

**Publier une version** : changer `version` dans `package.json`, puis pousser sur `app`. GitHub construit l'installateur, le teste sous Windows et ne le publie que si tout passe.
