const express = require("express");
const session = require("express-session");
const path = require("path");
const db = require("./db");
// nos pages HTML qui sont dans le dossier front
const pages = require("../front/pages");

const app = express();
// permet de récupérer ce que l'utilisateur tape dans nos formulaires
app.use(express.urlencoded({ extended: true }));
// permet de rester connecté quand on change de page
app.use(session({ secret: "annonces2026", resave: false, saveUninitialized: false }));
// on rend accessible notre fichier css pour le navigateur
app.use("/css", express.static(path.join(__dirname, "..", "front", "css")));

// page d'accueil : on affiche toutes les annonces
app.get("/", (req, res) => {
  // q = le mot tapé dans la barre de recherche
  const q = req.query.q || "";
  let sql = "SELECT annonces.*, users.username FROM annonces JOIN users ON annonces.user_id = users.id";
  // si on a tapé un mot, on garde seulement les annonces qui le contiennent
  if (q) sql += " WHERE titre LIKE '%" + q + "%' OR description LIKE '%" + q + "%'";
  // les dernières annonces publiées en premier
  const annonces = db.prepare(sql + " ORDER BY annonces.id DESC").all();
  res.send(pages.accueil(req.session.user, q, annonces));
});

// page d'inscription
app.get("/register", (req, res) => {
  res.send(pages.inscription(req.session.user));
});

// quand on valide le formulaire d'inscription
app.post("/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.send(pages.page(req.session.user, "Inscription", "<p>Champs obligatoires.</p>"));
  // on crée le compte, toujours en simple utilisateur
  try {
    db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, 'user')").run(username, password);
  } catch (e) {
    // erreur = le nom est déjà pris par quelqu'un
    return res.send(pages.page(req.session.user, "Inscription", "<p>Cet identifiant existe déjà.</p>"));
  }
  res.redirect("/login");
});

// page de connexion
app.get("/login", (req, res) => {
  res.send(pages.connexion(req.session.user));
});

// quand on valide le formulaire de connexion
app.post("/login", (req, res) => {
  const { username, password } = req.body;
  // on vérifie que le nom et le mot de passe correspondent à un compte
  const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password);
  if (!user) return res.send(pages.page(req.session.user, "Connexion", '<p>Identifiant ou mot de passe incorrect.</p><a href="/login">Réessayer</a>'));
  // c'est bon, on enregistre la personne comme connectée
  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.redirect("/");
});

// déconnexion
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// formulaire pour publier une annonce, il faut être connecté
app.get("/annonces/nouvelle", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  res.send(pages.nouvelleAnnonce(req.session.user));
});

// quand on valide le formulaire de publication
app.post("/annonces", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const { titre, description, prix } = req.body;
  // on enregistre l'annonce au nom de la personne connectée
  const r = db.prepare("INSERT INTO annonces (titre, description, prix, user_id) VALUES (?, ?, ?, ?)")
    .run(titre, description, prix, req.session.user.id);
  // puis on affiche l'annonce qu'on vient de publier
  res.redirect("/annonces/" + r.lastInsertRowid);
});

// page d'une annonce, ex : /annonces/3
app.get("/annonces/:id", (req, res) => {
  const a = db.prepare("SELECT annonces.*, users.username FROM annonces JOIN users ON annonces.user_id = users.id WHERE annonces.id = ?").get(req.params.id);
  if (!a) return res.status(404).send(pages.page(req.session.user, "Introuvable", "<p>Cette annonce n'existe pas.</p>"));
  res.send(pages.detailAnnonce(req.session.user, a));
});

// formulaire pour modifier une annonce
app.get("/annonces/:id/modifier", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const a = db.prepare("SELECT * FROM annonces WHERE id = ?").get(req.params.id);
  if (!a) return res.status(404).send(pages.page(req.session.user, "Introuvable", "<p>Cette annonce n'existe pas.</p>"));
  res.send(pages.modifierAnnonce(req.session.user, a));
});

// quand on valide la modification
app.post("/annonces/:id/modifier", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const { titre, description, prix } = req.body;
  db.prepare("UPDATE annonces SET titre = ?, description = ?, prix = ? WHERE id = ?").run(titre, description, prix, req.params.id);
  res.redirect("/annonces/" + req.params.id);
});

// supprimer une annonce
app.post("/annonces/:id/supprimer", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  db.prepare("DELETE FROM annonces WHERE id = ?").run(req.params.id);
  res.redirect("/");
});

// page admin : la liste de tous les comptes
app.get("/admin", (req, res) => {
  // si on n'est pas connecté en admin, on bloque
  if (!req.session.user || req.session.user.role !== "admin") return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Page réservée à l'administrateur.</p>"));
  const users = db.prepare("SELECT * FROM users").all();
  res.send(pages.admin(req.session.user, users));
});

// on lance le site sur le port 3000
app.listen(3000, () => console.log("Petites annonces sur http://localhost:3000"));
