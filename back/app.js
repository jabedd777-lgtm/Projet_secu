const express = require("express");
const session = require("express-session");
const { rateLimit } = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const path = require("path");
const fs = require("fs");
const https = require("https");
const crypto = require("crypto");
const helmet = require("helmet");
// charge SESSION_SECRET depuis le fichier .env, qui n'est pas dans le dépôt
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const db = require("./db");
// nos pages HTML qui sont dans le dossier front
const pages = require("../front/pages");

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === "changez-moi") {
  console.error("Définissez SESSION_SECRET dans le fichier .env (copiez .env.example).");
  process.exit(1);
}

const app = express();

// en-têtes de sécurité, et HTTPS si un certificat est indiqué dans .env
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

// permet de récupérer ce que l'utilisateur tape dans nos formulaires
app.use(express.urlencoded({ extended: true }));
// le css est public : on le sert avant la session, pour ne pas poser de cookie dessus
app.use("/css", express.static(path.join(__dirname, "..", "front", "css")));
// permet de rester connecté quand on change de page
// le secret vient de l'environnement, il n'est plus écrit dans le code
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  // on durcit le cookie de session : pas lisible en JS, pas envoyé vers un autre site,
  // envoyé seulement en HTTPS si on l'utilise, et durée de vie limitée à 1h
  cookie: { httpOnly: true, sameSite: "lax", secure: useHttps, maxAge: 1000 * 60 * 60 },
}));

function tropDeTentatives(req, res) {
  const user = req.session && req.session.user;
  res.status(429).send(pages.page(user, "Connexion", '<p>Trop de tentatives. Réessayez dans quelques minutes.</p><a href="/login">Retour</a>'));
}

// 10 échecs par adresse IP et 5 échecs par compte, sur 15 minutes
const limiteParIp = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tropDeTentatives,
});

const limiteParCompte = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const username = req.body && req.body.username ? String(req.body.username) : "";
    return username.toLowerCase();
  },
  handler: tropDeTentatives,
});

// petite fonction pour journaliser les actions sensibles
// on note la date, le message et l'adresse IP, jamais le mot de passe
function log(message, req) {
  console.log(`[${new Date().toISOString()}] ${message} (IP ${req.ip})`);
}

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
  // q = le mot tapé dans la barre de recherche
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

// page d'inscription
app.get("/register", (req, res) => {
  res.send(pages.inscription(req.session.user, req.session.csrf));
});

// quand on valide le formulaire d'inscription
app.post("/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.send(pages.page(req.session.user, "Inscription", "<p>Champs obligatoires.</p>"));
  // on crée le compte, toujours en simple utilisateur
  try {
    const hash = bcrypt.hashSync(password, 10);
    db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, 'user')").run(username, hash);
  } catch (e) {
    // erreur = le nom est déjà pris par quelqu'un
    log(`Inscription refusée pour "${username}" : ${e.message}`, req);
    return res.send(pages.page(req.session.user, "Inscription", "<p>Cet identifiant existe déjà.</p>"));
  }
  res.redirect("/login");
});

// page de connexion
app.get("/login", (req, res) => {
  res.send(pages.connexion(req.session.user, req.session.csrf));
});

// quand on valide le formulaire de connexion
app.post("/login", limiteParIp, limiteParCompte, (req, res) => {
  const { username, password } = req.body;
  // on cherche le compte, puis on compare l'empreinte du mot de passe
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  let ok = false;
  if (user && password) {
    try {
      ok = bcrypt.compareSync(password, user.password);
    } catch (e) {
      ok = false;
    }
  }
  if (!ok) {
    log(`Connexion échouée pour "${username}"`, req);
    return res.status(401).send(pages.page(req.session.user, "Connexion", '<p>Identifiant ou mot de passe incorrect.</p><a href="/login">Réessayer</a>'));
  }
  // on régénère la session : l'ancien identifiant de session est abandonné,
  // ce qui empêche la fixation de session (un attaquant ne peut pas réutiliser un ancien cookie)
  req.session.regenerate((err) => {
    if (err) return res.send(pages.page(null, "Connexion", "<p>Une erreur est survenue, réessayez.</p>"));
    // c'est bon, on enregistre la personne comme connectée
    req.session.user = { id: user.id, username: user.username, role: user.role };
    log(`Connexion réussie (utilisateur #${user.id} "${user.username}")`, req);
    res.redirect("/");
  });
});

// déconnexion
app.post("/logout", (req, res) => {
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
  if (!prixValide(prix)) return res.status(400).send(pages.page(req.session.user, "Prix invalide", "<p>Le prix doit être un nombre entre 0 et 1 000 000.</p>"));
  // on enregistre l'annonce au nom de la personne connectée
  const r = db.prepare("INSERT INTO annonces (titre, description, prix, user_id) VALUES (?, ?, ?, ?)")
    .run(titre, description, Number(prix), req.session.user.id);
  log(`Annonce #${r.lastInsertRowid} créée par l'utilisateur #${req.session.user.id}`, req);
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
  if (a.user_id !== req.session.user.id) return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Vous ne pouvez modifier que vos propres annonces.</p>"));
  res.send(pages.modifierAnnonce(req.session.user, a));
});

// quand on valide la modification
app.post("/annonces/:id/modifier", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  const { titre, description, prix } = req.body;
  if (!prixValide(prix)) return res.status(400).send(pages.page(req.session.user, "Prix invalide", "<p>Le prix doit être un nombre entre 0 et 1 000 000.</p>"));
  const r = db.prepare("UPDATE annonces SET titre = ?, description = ?, prix = ? WHERE id = ? AND user_id = ?")
    .run(titre, description, Number(prix), req.params.id, req.session.user.id);
  if (r.changes === 0) return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Vous ne pouvez modifier que vos propres annonces.</p>"));
  log(`Annonce #${req.params.id} modifiée par l'utilisateur #${req.session.user.id}`, req);
  res.redirect("/annonces/" + req.params.id);
});

// supprimer une annonce
app.post("/annonces/:id/supprimer", (req, res) => {
  if (!req.session.user) return res.redirect("/login");
  // on supprime seulement si l'annonce appartient à la personne connectée
  const r = db.prepare("DELETE FROM annonces WHERE id = ? AND user_id = ?").run(req.params.id, req.session.user.id);
  if (r.changes === 0) return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Vous ne pouvez supprimer que vos annonces.</p>"));
  log(`Annonce #${req.params.id} supprimée par l'utilisateur #${req.session.user.id}`, req);
  res.redirect("/");
});

// page admin : la liste de tous les comptes
app.get("/admin", (req, res) => {
  // si on n'est pas connecté en admin, on bloque
  if (!req.session.user || req.session.user.role !== "admin") return res.status(403).send(pages.page(req.session.user, "Accès refusé", "<p>Page réservée à l'administrateur.</p>"));
  const users = db.prepare("SELECT id, username, role FROM users").all();
  log(`Page admin consultée par l'utilisateur #${req.session.user.id}`, req);
  res.send(pages.admin(req.session.user, users));
});

// on lance le site
const PORT = process.env.PORT || 3000;
if (useHttps) {
  const options = { key: fs.readFileSync(HTTPS_KEY), cert: fs.readFileSync(HTTPS_CERT) };
  https.createServer(options, app).listen(PORT, () => console.log(`Petites annonces sur https://localhost:${PORT}`));
} else {
  app.listen(PORT, () => console.log(`Petites annonces sur http://localhost:${PORT}`));
}
