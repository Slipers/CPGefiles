# Règles de confidentialité de CPGefiles

CPGefiles est une application personnelle, réservée à un seul compte : celui de son propriétaire. Tous les autres comptes sont refusés.

## Données utilisées

- **Google Drive** : l'application crée, lit, modifie et supprime uniquement les fichiers qu'elle a elle-même créés (autorisation `drive.file`). Elle ne voit pas le reste du Drive.
- **Compte** : l'adresse e-mail sert à vérifier que la personne connectée est bien le propriétaire. La connexion est gérée par Supabase.

## Où elles sont gardées

- Les fichiers restent dans le Google Drive du propriétaire et passent directement de l'appareil à Google.
- L'autorisation d'accès à Google Drive est gardée dans les secrets du serveur Supabase, jamais dans le code public.
- L'appareil garde la liste des fichiers, les fichiers choisis pour le mode hors ligne et les copies ouvertes dans un autre logiciel. Ces données sont effacées à la déconnexion, sauf un document modifié qui n'a pas encore été envoyé sur Google Drive.

## Mises à jour

L'application installée demande régulièrement à GitHub s'il existe une nouvelle version. Aucune donnée personnelle n'est jointe à cette demande.

## Partage

Aucune donnée n'est vendue, partagée, utilisée pour de la publicité ou pour entraîner une intelligence artificielle. L'application ne contient aucun outil de mesure d'audience.

## Retirer l'accès

L'accès à Google Drive se retire à tout moment sur [myaccount.google.com/connections](https://myaccount.google.com/connections). Les fichiers restent dans Google Drive et peuvent y être supprimés.

## Contact

Ouvrir une demande sur [la page du projet](https://github.com/Slipers/CPGefiles/issues), sans y écrire d'information personnelle.
