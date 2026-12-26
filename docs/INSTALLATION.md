# Relier CPGefiles à Google Drive

À faire une seule fois. Les valeurs secrètes vont **uniquement dans Supabase** : jamais dans un fichier du projet, un commit ou une discussion.

Les noms de menus de Google et de Supabase changent parfois un peu.

## 1. Google Cloud : autoriser l'accès à Drive

Sur [console.cloud.google.com](https://console.cloud.google.com), connecté au compte Google qui a l'espace de stockage :

1. En haut, sélecteur de projet → **Nouveau projet**, nom `CPGefiles`, puis sélectionne-le.
2. Cherche **Google Drive API** dans la barre du haut → **Activer**.
3. Cherche **Google Auth Platform** → **Commencer** : nom `CPGefiles`, ton adresse, audience **Externe**.
4. Menu **Branding** : page d'accueil `https://github.com/Slipers/CPGefiles/tree/app`, règles de confidentialité `https://github.com/Slipers/CPGefiles/blob/app/docs/CONFIDENTIALITE.md`, domaine autorisé `github.com`, puis **Enregistrer**.
5. Menu **Audience** → **Publier l'application**. Sans cela, Google coupe l'accès au bout de 7 jours.
6. Menu **Clients** → **Créer un client** → type **Application de bureau**, nom `CPGefiles`.
7. Garde la fenêtre ouverte : l'**ID client** et le **code secret** servent aux étapes 2 et 3.

## 2. Obtenir le jeton

Dans le dossier du projet :

```bash
npm install
```

```bash
npm run relier-drive
```

Colle l'ID client, puis le code secret. Le navigateur s'ouvre : choisis ton compte et accepte. Si Google affiche « application non validée », c'est la tienne : *Paramètres avancés*, puis continuer.

Le jeton est copié dans le presse-papiers. Passe tout de suite à l'étape 3.

## 3. Supabase : enregistrer les secrets

Dans le projet Supabase de LaTeX Home Edition, **Edge Functions → Secrets**, ajoute :

| Nom | Valeur |
|---|---|
| `CPGE_GOOGLE_REFRESH_TOKEN` | le jeton du presse-papiers |
| `CPGE_GOOGLE_CLIENT_ID` | l'ID client |
| `CPGE_GOOGLE_CLIENT_SECRET` | le code secret |
| `CPGE_EMAIL` | l'adresse du seul compte autorisé |

## 4. Supabase : déployer la fonction

**Edge Functions → Deploy a new function → Via Editor** :

1. Nom exact : `cpge-drive`.
2. Remplace tout le contenu par celui de `supabase/functions/cpge-drive/index.ts`.
3. **Deploy**.

## 5. Vérifier

```bash
npm start
```

Connecte-toi avec ton compte LaTeX Home Edition. Un dossier « CPGefiles » apparaît dans ton Drive, avec un dossier par matière.

## 6. Mettre le site en ligne

Le site est assemblé et envoyé sur la branche `site` par :

```bash
node scripts/site.mjs --publier
```

La première fois, sur GitHub : **Settings → Pages → Source : Deploy from a branch**, branche `site`, dossier `/ (root)`, puis **Save**. Il s'ouvre ensuite sur `https://slipers.github.io/CPGefiles/`.

## À savoir

- L'application ne voit que les fichiers qu'elle a créés. Un fichier ajouté sur drive.google.com n'apparaît pas : importe-le depuis CPGefiles.
- **Couper l'accès** : [myaccount.google.com/connections](https://myaccount.google.com/connections) → CPGefiles → supprimer. Il suffit ensuite de refaire les étapes 2 et 3.
- Si un secret a fuité, supprime le client dans Google Cloud et recommence à partir de l'étape 1.6.
