const express = require("express");
const session = require("express-session");
const path = require("path");
<<<<<<< HEAD
const fs = require("fs");
const https = require("https");
const helmet = require("helmet");
=======
const crypto = require("crypto");
>>>>>>> f463c59d00b96aa93c8629dc4fea8edc46b2e6b0
const db = require("./db");
const pages = require("../front/pages");

const app = express();

const HTTPS_KEY = process.env.HTTPS_KEY;
const HTTPS_CERT = process.env.HTTPS_CERT;
const useHttps = Boolean(HTTPS_KEY && HTTPS_CERT);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      baseUri: ["'self'"],
      upgradeInsecureRequests: useHttps ? [] : null,
    },
  },
  strictTransportSecurity: useHttps ? { maxAge: 31536000, includeSubDomains: true } : false,
}));

app.use(express.urlencoded({ extended: true }));
// permet de rester connecté quand on change de page
app.use(session({ secret: "annonces2026", resave: false, saveUninitialized: false, cookie: { sameSite: "lax" } }));
// on rend accessible notre fichier css pour le navigateur
app.use("/css", express.static(path.join(__dirname, "..", "front", "css")));

// protection CSRF : un jeton secret par session, vérifié à chaque formulaire envoyé
app.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(32).toString("hex");
  // on le met aussi dans user pour que nos pages puissent l'afficher
  if (req.session.user) req.session.user.csrf = req.session.csrf;
  if (req.method === "POST" && (!req.body || req.body.csrf !== req.session.csrf)) {
    return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Formulaire invalide ou expiré.</p>"));
  }
  next();
});

// le prix doit être un nombre positif, avec 2 décimales max, et pas plus de 1 000 000
function prixValide(prix) {
  return /^\d+(\.\d{1,2})?$/.test(prix) && Number(prix) <= 1000000;
}

// page d'accueil : on affiche toutes les annonces
app.get("/", (req, res) => {
  const q = req.query.q || "";
  let sql = "SELECT annonces.*, users.username FROM annonces JOIN users ON annonces.user_id = users.id";
  // si on a tapé un mot, on garde seulement les annonces qui le contiennent
  // les ? évitent l'injection SQL : q est toujours traité comme du texte
  const params = [];
  if (q) {
    sql += " WHERE titre LIKE ? OR description LIKE ?";
    params.push("%" + q + "%", "%" + q + "%");
  }
  // les dernières annonces publiées en premier
  const annonces = db.prepare(sql + " ORDER BY annonces.id DESC").all(...params);
  res.send(pages.accueil(req.session.user, q, annonces));
});

app.get("/register", (req, res) => {
  res.send(pages.inscription(req.session.user, req.session.csrf));
});

app.post("/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.send(pages.page(req.session.user, "Inscription", "<p>Champs obligatoires.</p>"));
  try {
    db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, 'user')").run(username, password);
  } catch (e) {
    return res.send(pages.page(req.session.user, "Inscription", "<p>Cet identifiant existe déjà.</p>"));
  }
  res.redirect("/login");
});

app.get("/login", (req, res) => {
  res.send(pages.connexion(req.session.user, req.session.csrf));
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password);
  if (!user) return res.send(pages.page(req.session.user, "Connexion", '<p>Identifiant ou mot de passe incorrect.</p><a href="/login">Réessayer</a>'));
  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.redirect("/");
});

// déconnexion
app.post("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.get("/annonces/nouvelle", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  res.send(pages.nouvelleAnnonce(req.session.user));
});

app.post("/annonces", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const { titre, description, prix } = req.body;
  if (!prixValide(prix)) return res.status(400).send(pages.page(req.session.user, "Prix invalide", "<p>Le prix doit être un nombre entre 0 et 1 000 000.</p>"));
  // on enregistre l'annonce au nom de la personne connectée
  const r = db.prepare("INSERT INTO annonces (titre, description, prix, user_id) VALUES (?, ?, ?, ?)")
    .run(titre, description, Number(prix), req.session.user.id);
  // puis on affiche l'annonce qu'on vient de publier
  res.redirect("/annonces/" + r.lastInsertRowid);
});

app.get("/annonces/:id", (req, res) => {
  const a = db.prepare("SELECT annonces.*, users.username FROM annonces JOIN users ON annonces.user_id = users.id WHERE annonces.id = ?").get(req.params.id);
  if (!a) return res.status(404).send(pages.page(req.session.user, "Introuvable", "<p>Cette annonce n'existe pas.</p>"));
  res.send(pages.detailAnnonce(req.session.user, a));
});

app.get("/annonces/:id/modifier", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const a = db.prepare("SELECT * FROM annonces WHERE id = ?").get(req.params.id);
  if (!a) return res.status(404).send(pages.page(req.session.user, "Introuvable", "<p>Cette annonce n'existe pas.</p>"));
  if (a.user_id !== req.session.user.id) return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Vous ne pouvez modifier que vos propres annonces.</p>"));
  res.send(pages.modifierAnnonce(req.session.user, a));
});

app.post("/annonces/:id/modifier", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const { titre, description, prix } = req.body;
  if (!prixValide(prix)) return res.status(400).send(pages.page(req.session.user, "Prix invalide", "<p>Le prix doit être un nombre entre 0 et 1 000 000.</p>"));
  const r = db.prepare("UPDATE annonces SET titre = ?, description = ?, prix = ? WHERE id = ? AND user_id = ?")
    .run(titre, description, Number(prix), req.params.id, req.session.user.id);
  if (r.changes === 0) return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Vous ne pouvez modifier que vos propres annonces.</p>"));
  res.redirect("/annonces/" + req.params.id);
});

app.post("/annonces/:id/supprimer", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  // on supprime seulement si l'annonce appartient à la personne connectée
  const r = db.prepare("DELETE FROM annonces WHERE id = ? AND user_id = ?").run(req.params.id, req.session.user.id);
  if (r.changes === 0) return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Vous ne pouvez supprimer que vos annonces.</p>"));
  res.redirect("/");
});

app.get("/admin", (req, res) => {
  if (!req.session.user || req.session.user.role !== "admin") return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Page réservée à l'administrateur.</p>"));
  const users = db.prepare("SELECT * FROM users").all();
  res.send(pages.admin(req.session.user, users));
});

const PORT = process.env.PORT || 3000;
if (useHttps) {
  const options = { key: fs.readFileSync(HTTPS_KEY), cert: fs.readFileSync(HTTPS_CERT) };
  https.createServer(options, app).listen(PORT, () => console.log(`Petites annonces sur https://localhost:${PORT}`));
} else {
  app.listen(PORT, () => console.log(`Petites annonces sur http://localhost:${PORT}`));
}