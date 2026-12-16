# Journal de sécurisation

Les numéros F1, F5, etc. sont ceux de la fiche d'audit reçue (Fiche_audit.pdf).

## F1 - Injection SQL dans la recherche (critique)

- **Faille :** le mot recherché était collé directement dans la requête SQL.
- **Changement :** requête préparée avec des `?` dans `back/app.js`.
- **Avant :** chercher `zzz' UNION SELECT id,username||':'||password,'x',0,1,'x' FROM users -- ` affichait les mots de passe de tous les comptes.
- **Après :** la même recherche ne trouve aucune annonce. Chercher « Sony » fonctionne toujours.

## F5 - Suppression de l'annonce d'un autre (élevée)

- **Faille :** on vérifiait seulement que la personne était connectée, pas que l'annonce était à elle.
- **Changement :** `DELETE ... WHERE id = ? AND user_id = ?`, et erreur 403 si rien n'est supprimé.
- **Avant :** rayane pouvait supprimer l'annonce 1 de nesrine.
- **Après :** erreur 403 et l'annonce est toujours là. rayane peut toujours supprimer les siennes.

## F9 - Pas de protection CSRF (moyenne)

- **Faille :** un autre site pouvait envoyer un formulaire à la place d'un utilisateur connecté.
- **Changement :** un jeton aléatoire par session, ajouté dans chaque formulaire et vérifié à chaque POST. Cookie en `sameSite: "lax"`. Déconnexion en POST au lieu de GET.
- **Avant :** publier une annonce sans jeton fonctionnait.
- **Après :** sans jeton, erreur 403. Les formulaires du site fonctionnent toujours.

## F13 - Prix non validé (faible)

- **Faille :** on pouvait enregistrer un prix négatif, du texte ou un prix vide.
- **Changement :** vérification côté serveur à la création et à la modification (entre 0 et 1 000 000, 2 décimales max), et `type="number"` dans les formulaires.
- **Avant :** les prix `-50`, `abc` et `99999999999` étaient acceptés.
- **Après :** erreur 400 pour ces prix, et 12.50 est accepté.
