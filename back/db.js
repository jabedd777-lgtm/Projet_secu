const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { DatabaseSync } = require("node:sqlite");
const bcrypt = require("bcryptjs");

// on ne garde jamais le mot de passe en clair, seulement son empreinte
function hacher(motDePasse) {
  return bcrypt.hashSync(motDePasse, 10);
}

// notre base de données, c'est le fichier annonces.db
const db = new DatabaseSync("annonces.db");
// table des comptes
db.exec("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT, role TEXT)");
// table des annonces, user_id = le compte qui a publié l'annonce
db.exec("CREATE TABLE IF NOT EXISTS annonces (id INTEGER PRIMARY KEY, titre TEXT, description TEXT, prix REAL, user_id INTEGER)");

// on remplit la base seulement au tout premier lancement
// si le compte admin est déjà là, ça veut dire que c'est déjà fait
if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !process.env.NESRINE_PASSWORD || !process.env.RAYANE_PASSWORD || !process.env.HELOISE_PASSWORD) {
  console.error("Identifiants manquants dans .env (voir .env.example).");
  process.exit(1);
}

if (!db.prepare("SELECT id FROM users WHERE username = ?").get(process.env.ADMIN_USERNAME)) {
  // les identifiants viennent du fichier .env, jamais écrits dans le code
  // le mot de passe est haché avant d'être enregistré
  db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, ?)").run(process.env.ADMIN_USERNAME, hacher(process.env.ADMIN_PASSWORD), "admin");
  db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, ?)").run("nesrine", hacher(process.env.NESRINE_PASSWORD), "user");
  db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, ?)").run("rayane", hacher(process.env.RAYANE_PASSWORD), "user");
  db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, ?)").run("heloise", hacher(process.env.HELOISE_PASSWORD), "user");
  // nos annonces de départ, le dernier chiffre c'est l'id du vendeur
  const annonce = db.prepare("INSERT INTO annonces (titre, description, prix, user_id) VALUES (?, ?, ?, ?)");
  annonce.run('MacBook Air M1 256 Go', 'Bon état, fonctionne bien. Vendu avec chargeur.', 450, 2);
  annonce.run('Samsung Galaxy S21', 'Bon état, vendu avec une coque.', 180, 3);
  annonce.run('AirPods Pro 2', 'Fonctionnent bien, vendus avec leur boîtier.', 90, 4);
  annonce.run('Nintendo Switch OLED', 'Bon état, vendue avec les manettes.', 220, 2);
  annonce.run('Écran PC Samsung 27 pouces', 'Bon état, vendu avec câble HDMI.', 80, 3);
  annonce.run('Clavier Logitech', 'Fonctionne bien, vendu avec câble.', 45, 4);
  annonce.run('Souris Logitech G502', 'Bon état, fonctionne bien.', 25, 2);
  annonce.run('iPad 9e génération', 'Bon état, vendu avec chargeur.', 170, 3);
  annonce.run('Casque Sony WH-1000XM4', 'Bon état, fonctionne bien.', 130, 4);
  annonce.run('PS4 Slim 1 To', 'Bon état, vendue avec une manette.', 120, 2);
}

// on partage la base avec app.js
module.exports = db;
