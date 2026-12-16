# Petites annonces

Mini-site de petites annonces (projet final, Sécurité des applications, EFREI).

Dépôt GitHub : https://github.com/jabedd777-lgtm/Projet_secu

Fonctions : inscription et connexion, publication d'une annonce (titre, description, prix), liste et consultation des annonces, page d'administration (liste des comptes), recherche par mot-clé, modification et suppression de ses annonces.

## Prérequis

- Node.js 22.13 ou plus récent (`node -v` pour vérifier). L'appli utilise le module SQLite intégré à Node (`node:sqlite`), il n'y a pas de base à installer.

## Installation et démarrage

```
git clone https://github.com/jabedd777-lgtm/Projet_secu.git
cd Projet_secu
npm install
copy .env.example .env
npm start
```

Le fichier `.env` n'est pas dans le dépôt. Il contient `SESSION_SECRET` (le secret qui signe les cookies) et les mots de passe des comptes de test. Remplacez `changez-moi` par une longue valeur aléatoire, et remplissez les mots de passe, avant de lancer le site.

Puis ouvrir http://localhost:3000

La base `annonces.db` est créée automatiquement au premier lancement, avec les comptes et dix annonces de test. Pour repartir de zéro, arrêter l'appli et supprimer `annonces.db`.

## Comptes de test

Les mots de passe ne sont pas écrits ici. Ils sont dans `.env` :

| Identifiant | Variable dans .env | Rôle |
|---|---|---|
| valeur de `ADMIN_USERNAME` | `ADMIN_PASSWORD` | administrateur (page /admin) |
| nesrine | `NESRINE_PASSWORD` | utilisateur |
| rayane | `RAYANE_PASSWORD` | utilisateur |
| heloise | `HELOISE_PASSWORD` | utilisateur |

## Routes

| Méthode | URL | Rôle |
|---|---|---|
| GET | / | liste des annonces, recherche avec ?q= |
| GET / POST | /register | inscription |
| GET / POST | /login | connexion |
| POST | /logout | déconnexion |
| GET | /annonces/nouvelle | formulaire de publication |
| POST | /annonces | publier une annonce |
| GET | /annonces/:id | consulter une annonce |
| GET / POST | /annonces/:id/modifier | modifier une annonce |
| POST | /annonces/:id/supprimer | supprimer une annonce |
| GET | /admin | liste des comptes (admin) |

# Utilisation de l'IA

Ce fichier liste toutes les fois où on a utilisé l'IA pendant le projet.
Pour chaque utilisation : l'outil, le prompt exact, la réponse, pourquoi on a choisi l'IA et ce qu'on en a fait.

## 1. Erreur au lancement

- **Outil :** ChatGPT (OpenAI), modèle GPT-4o
- **Prompt :** « j'ai l'erreur Cannot find module 'express' quand je fais npm start, pourquoi ? »
- **Réponse (résumé) :** les dépendances n'étaient pas installées, il fallait lancer `npm install` avant `npm start`.
- **Pourquoi l'IA :** l'erreur était bloquante et on voulait une réponse rapide .

## 2. Rappel sur les sessions

- **Outil :** Claude, modèle Claude Opus 5.5
- **Prompt :** « comment garder un utilisateur connecté entre les pages avec express ? »
- **Réponse (résumé) :** utiliser express-session et stocker l'utilisateur dans req.session après le login.
- **Pourquoi l'IA :** on ne se rappelait plus la syntaxe exacte.

## 3. Relire notre code par rapport au cahier des charges

- **Outil :** Claude (Anthropic), modèle Claude Opus 5.5
- **Prompt :** « dit moi ton avis est ce que ca va, si ca respecte ce qu'il nous a demandé ? »
- **Réponse (résumé) :** il manquait ce fichier readme.md.
- **Pourquoi l'IA :** avoir un avis extérieur rapide pendant le temps limité du build.
- **Ce qu'on a fait :** on a ajouté ce fichier README.md, et on a relu le code pour vérifier qu'il correspond bien.

## 4. README

- **Outil :** Claude, modèle Claude Opus 5.5
- **Prompt :** « écris un README court pour notre site d'annonces : comment installer et lancer, les comptes de test et la liste des routes »
- **Réponse (résumé) :** un README avec les prérequis, l'installation, les comptes de test et les routes.
- **Pourquoi l'IA :** c'est un texte de mise en forme, on préférait passer notre temps sur le code.
- **Ce qu'on a vérifié :** on a suivi le README depuis zéro, sur un dossier vide, pour vérifier que le site se lance avec.
