<div align="center">

<img src="images/logo.svg" width="110" alt="Logo de CPGefiles">

# CPGefiles

**Tous mes fichiers de prépa au même endroit, rangés par matière, dans mon Google Drive.**

[**⬇ Télécharger pour Windows**](https://github.com/Slipers/CPGefiles/releases/latest) · [Ouvrir le site](https://slipers.github.io/CPGefiles/) · [Installation](https://github.com/Slipers/CPGefiles/blob/app/docs/INSTALLATION.md) · [Confidentialité](https://github.com/Slipers/CPGefiles/blob/app/docs/CONFIDENTIALITE.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/accueil-sombre.png">
  <img src="images/accueil-clair.png" width="860" alt="Page d'accueil de CPGefiles : les derniers fichiers, puis un dossier par matière">
</picture>

*Capture en mode démo, avec des fichiers d'exemple.*

</div>

## Le projet

En prépa, les cours, TD, DS, colles et fiches s'accumulent vite entre plusieurs appareils. CPGefiles les regroupe dans une application Windows et un site minimaliste, avec un dossier par matière déjà prêt. Les fichiers restent sur Google Drive.

> [!NOTE]
> C'est un projet **personnel** : un seul compte peut se connecter, le serveur refuse tous les autres.

## Fonctionnalités

- 🗂️ **Un dossier par matière** : Cours, TD, TP, DS, DM et Colles sont déjà créés. Nom, couleur et icône se changent d'un clic droit
- 📥 **Import par glisser-déposer** : des fichiers ou des dossiers entiers, recréés avec leurs sous-dossiers. Un import en cours s'annule fichier par fichier, ou en entier
- 👁️ **Aperçu intégré** : PDF, images, textes et programmes Python, avec de vraies vignettes
- ✍️ **Modification dans le bon logiciel** : un document `.lhe` s'ouvre dans [LaTeX Home Edition](https://github.com/Slipers/latex-home-edition), un fichier Word, Excel ou PowerPoint dans le sien. Chaque enregistrement revient dans CPGefiles
- 🔍 **Recherche instantanée** : favoris et fichiers récents en plus
- 🖱️ **Sélection au cadre** : comme dans l'explorateur Windows, puis déplacer, copier ou exporter
- 🔗 **Partage par lien** : en lecture seule, à couper quand on veut
- 🕓 **Anciennes versions et corbeille** : pour revenir en arrière
- ✈️ **Hors ligne** : les fichiers choisis restent lisibles sans internet
- 📤 **Export** : un fichier ou un dossier complet
- 📊 **Espace surveillé** : la place utilisée est affichée, et l'import se bloque à 50 Go
- 🌗 **Thème clair ou sombre**
- 🔄 **Mises à jour automatiques** : cherchées à chaque ouverture

<div align="center">

<img src="images/depot.png" width="720" alt="Des dossiers glissés sur la fenêtre : un dossier animé s'ouvre pour les recevoir">

</div>

## Installer

1. Télécharger `CPGefiles-Setup` dans la [dernière version](https://github.com/Slipers/CPGefiles/releases/latest), puis l'ouvrir.
2. Si Windows affiche un avertissement : **Informations complémentaires → Exécuter quand même**. L'application n'est pas signée.

Sur un autre appareil, le [site](https://slipers.github.io/CPGefiles/) permet de consulter, importer et exporter sans rien installer.

## Comment ça marche

```mermaid
flowchart LR
  A[Application ou site] -- "1. connexion" --> S[Supabase]
  S -- "2. accès temporaire" --> A
  A -- "3. fichiers" --> D[Google Drive]
```

1. La connexion utilise le compte LaTeX Home Edition, géré par Supabase.
2. Une fonction serveur vérifie que c'est le bon compte, puis donne un accès temporaire à Google Drive.
3. Les fichiers passent directement entre l'appareil et Google Drive.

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

- Aucun secret n'est stocké dans ce repo public : les accès à Google restent dans les secrets de Supabase.
- L'application ne voit que les fichiers qu'elle a créés, jamais le reste du Drive.
- Chaque commit est vérifié automatiquement pour bloquer un secret ou une adresse e-mail personnelle.

## Le code

L'application est faite avec Electron, en HTML, CSS et JavaScript, sans framework. Il faut [Node.js](https://nodejs.org) 22 ou plus.

```bash
git clone -b app https://github.com/Slipers/CPGefiles.git
cd CPGefiles
npm install
npm run demo   # fichiers d'exemple, sans connexion
```

| Branche | Contenu |
|---|---|
| [`main`](https://github.com/Slipers/CPGefiles/tree/main) | Cette page |
| [`app`](https://github.com/Slipers/CPGefiles/tree/app) | Le code de l'application et du site |
| [`site`](https://github.com/Slipers/CPGefiles/tree/site) | Le site publié, généré automatiquement |
