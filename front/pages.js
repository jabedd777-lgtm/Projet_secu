function escapeHtml(valeur) {
  return String(valeur ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function page(user, titre, contenu) {
  let menu = '<a href="/">Annonces</a>';
  if (user) {
    menu += ' | <a href="/annonces/nouvelle">Publier</a>';
    if (user.role === "admin") menu += ' | <a href="/admin">Admin</a>';
    menu += ` | Connecté : ${user.username} | <form method="post" action="/logout" style="display:inline"><input type="hidden" name="csrf" value="${user.csrf}"><button>Déconnexion</button></form>`;
  } else {
    menu += ' | <a href="/login">Connexion</a> | <a href="/register">Inscription</a>';
  }
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><title>${titre}</title>
<link rel="stylesheet" href="/css/style.css"></head>
<body><nav>${menu}</nav><h1>${titre}</h1>${contenu}</body></html>`;
}

function accueil(user, q, annonces) {
  const qSafe = escapeHtml(q);
  let html = `<form method="get" action="/"><input name="q" placeholder="Rechercher" value="${qSafe}"><button>Rechercher</button></form>`;
  if (q) html += `<p>Résultats pour : ${qSafe}</p>`;
  for (const a of annonces) {
    html += `<div class="annonce"><a href="/annonces/${a.id}"><b>${a.titre}</b></a> - ${a.prix} € <small>par ${a.username}</small></div>`;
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

function nouvelleAnnonce(user) {
  return page(user, "Publier une annonce", `<form method="post" action="/annonces"><input type="hidden" name="csrf" value="${user.csrf}">
    <label>Titre<input name="titre"></label>
    <label>Description<textarea name="description" rows="5"></textarea></label>
    <label>Prix (€)<input name="prix" type="number" min="0" max="1000000" step="0.01" required></label>
    <button>Publier</button></form>`);
}

function detailAnnonce(user, a) {
  let html = `<p><b>Prix :</b> ${a.prix} €</p><p><b>Vendeur :</b> ${a.username}</p><p>${a.description}</p>`;
  if (user && user.id === a.user_id) {
    html += `<a href="/annonces/${a.id}/modifier">Modifier</a>
      <form method="post" action="/annonces/${a.id}/supprimer" style="display:inline"><input type="hidden" name="csrf" value="${user.csrf}"><button>Supprimer</button></form>`;
  }
  return page(user, a.titre, html);
}

function modifierAnnonce(user, a) {
  return page(user, "Modifier l'annonce", `<form method="post"><input type="hidden" name="csrf" value="${user.csrf}">
    <label>Titre<input name="titre" value="${a.titre}"></label>
    <label>Description<textarea name="description" rows="5">${a.description}</textarea></label>
    <label>Prix (€)<input name="prix" type="number" min="0" max="1000000" step="0.01" required value="${a.prix}"></label>
    <button>Enregistrer</button></form>`);
}

function admin(user, users) {
  let html = "<table border='1' cellpadding='5'><tr><th>Id</th><th>Identifiant</th><th>Mot de passe</th><th>Rôle</th></tr>";
  for (const u of users) html += `<tr><td>${u.id}</td><td>${u.username}</td><td>${u.password}</td><td>${u.role}</td></tr>`;
  return page(user, "Administration : comptes", html + "</table>");
}

module.exports = { escapeHtml, page, accueil, inscription, connexion, nouvelleAnnonce, detailAnnonce, modifierAnnonce, admin };