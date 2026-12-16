// toutes les pages HTML de notre site
// le back nous donne les infos, ici on construit juste l'affichage

// transforme les caractères dangereux en texte inoffensif
// pour qu'un <script> saisi par un utilisateur s'affiche au lieu de s'exécuter
function esc(valeur) {
  return String(valeur).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

// le haut de page commun à toutes nos pages
// le menu n'est pas le même si on est connecté ou pas
function page(user, titre, contenu) {
  let menu = '<a href="/">Annonces</a>';
  if (user) {
    menu += ' | <a href="/annonces/nouvelle">Publier</a>';
    // seul l'admin voit le lien vers la page admin
    if (user.role === "admin") menu += ' | <a href="/admin">Admin</a>';
    menu += ` | Connecté : ${esc(user.username)} | <form method="post" action="/logout" style="display:inline"><input type="hidden" name="csrf" value="${user.csrf}"><button>Déconnexion</button></form>`;
  } else {
    menu += ' | <a href="/login">Connexion</a> | <a href="/register">Inscription</a>';
  }
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><title>${esc(titre)}</title>
<link rel="stylesheet" href="/css/style.css"></head>
<body><nav>${menu}</nav><h1>${esc(titre)}</h1>${contenu}</body></html>`;
}

// page d'accueil avec la barre de recherche et la liste des annonces
function accueil(user, q, annonces) {
  let html = `<form method="get" action="/"><input name="q" placeholder="Rechercher" value="${esc(q)}"><button>Rechercher</button></form>`;
  if (q) html += `<p>Résultats pour : ${esc(q)}</p>`;
  for (const a of annonces) {
    html += `<div class="annonce"><a href="/annonces/${a.id}"><b>${esc(a.titre)}</b></a> - ${a.prix} € <small>par ${esc(a.username)}</small></div>`;
  }
  if (annonces.length === 0) html += "<p>Aucune annonce.</p>";
  return page(user, "Petites annonces", html);
}

// formulaire d'inscription
function inscription(user, csrf) {
  return page(user, "Inscription", `<form method="post"><input type="hidden" name="csrf" value="${csrf}">
    <label>Identifiant<input name="username"></label>
    <label>Mot de passe<input name="password" type="password"></label>
    <button>S'inscrire</button></form>`);
}

// formulaire de connexion
function connexion(user, csrf) {
  return page(user, "Connexion", `<form method="post"><input type="hidden" name="csrf" value="${csrf}">
    <label>Identifiant<input name="username"></label>
    <label>Mot de passe<input name="password" type="password"></label>
    <button>Se connecter</button></form>`);
}

// formulaire pour publier une annonce
function nouvelleAnnonce(user) {
  return page(user, "Publier une annonce", `<form method="post" action="/annonces"><input type="hidden" name="csrf" value="${user.csrf}">
    <label>Titre<input name="titre"></label>
    <label>Description<textarea name="description" rows="5"></textarea></label>
    <label>Prix (€)<input name="prix" type="number" min="0" max="1000000" step="0.01" required></label>
    <button>Publier</button></form>`);
}

// page d'une annonce
function detailAnnonce(user, a) {
  let html = `<p><b>Prix :</b> ${a.prix} €</p><p><b>Vendeur :</b> ${esc(a.username)}</p><p>${esc(a.description)}</p>`;
  // les boutons modifier et supprimer s'affichent seulement pour le vendeur
  if (user && user.id === a.user_id) {
    html += `<a href="/annonces/${a.id}/modifier">Modifier</a>
      <form method="post" action="/annonces/${a.id}/supprimer" style="display:inline"><input type="hidden" name="csrf" value="${user.csrf}"><button>Supprimer</button></form>`;
  }
  return page(user, a.titre, html);
}

// formulaire de modification, déjà rempli avec ce qu'il y a dans l'annonce
function modifierAnnonce(user, a) {
  return page(user, "Modifier l'annonce", `<form method="post"><input type="hidden" name="csrf" value="${user.csrf}">
    <label>Titre<input name="titre" value="${esc(a.titre)}"></label>
    <label>Description<textarea name="description" rows="5">${esc(a.description)}</textarea></label>
    <label>Prix (€)<input name="prix" type="number" min="0" max="1000000" step="0.01" required value="${a.prix}"></label>
    <button>Enregistrer</button></form>`);
}

// page admin avec le tableau de tous les comptes
// le mot de passe n'est pas affiché
function admin(user, users) {
  let html = "<table border='1' cellpadding='5'><tr><th>Id</th><th>Identifiant</th><th>Rôle</th></tr>";
  for (const u of users) html += `<tr><td>${u.id}</td><td>${esc(u.username)}</td><td>${esc(u.role)}</td></tr>`;
  return page(user, "Administration : comptes", html + "</table>");
}

module.exports = { page, accueil, inscription, connexion, nouvelleAnnonce, detailAnnonce, modifierAnnonce, admin };
