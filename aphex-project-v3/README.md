# Aphex — Système de Gestion de Flotte de Livraison

Application de gestion de livraisons avec affectation automatique des livreurs
et réoptimisation dynamique de tournée en temps réel selon le trafic.

## Architecture

```
aphex-project/
├── backend/          → API Node.js + Express + Socket.io + PostgreSQL/PostGIS
└── mobile/           → App Flutter (Admin / Livreur / Client)
```

## Stack technique

| Composant       | Techno                                  |
|-----------------|------------------------------------------|
| Backend         | Node.js, Express.js, Socket.io           |
| Base de données | PostgreSQL + PostGIS (géolocalisation)   |
| Mobile          | Flutter                                  |
| Carte           | OpenStreetMap (flutter_map) + OSRM       |
| Auth            | JWT + bcryptjs                           |

---

## 1. Lancer le Backend

### Prérequis
- Node.js ≥ 18
- PostgreSQL ≥ 14 avec l'extension PostGIS

### Étapes

```bash
cd backend
npm install
cp .env.example .env
# Modifie .env avec tes identifiants PostgreSQL
```

Crée la base de données et initialise le schéma :

```bash
createdb aphex_db
psql -d aphex_db -f database/schema.sql
psql -d aphex_db -f database/seed.sql   # données de test (optionnel)
```

Lance le serveur :

```bash
npm run dev
```

Le serveur tourne sur `http://localhost:3000`. Teste avec :

```bash
curl http://localhost:3000/api/health
```

### Comptes de test (mot de passe : `password123`)
- Admin : `admin@aphex.com`
- Livreur : `karim.livreur@aphex.com`
- Client : `amine.client@aphex.com`

---

## 2. Lancer l'app mobile Flutter

### Prérequis
- Flutter SDK installé (`flutter --version`)

### Étapes

```bash
cd mobile
flutter pub get
```

⚠️ **Important** : dans `lib/services/api_service.dart` et `lib/services/socket_service.dart`,
adapte l'URL du backend selon ton environnement :

- Émulateur Android → `http://10.0.2.2:3000` (déjà configuré par défaut)
- Simulateur iOS → `http://localhost:3000`
- Appareil physique → `http://<IP_DE_TON_ORDINATEUR>:3000`

Lance l'app :

```bash
flutter run
```

---

## Fonctionnement de l'affectation intelligente

1. Une livraison est créée (par l'admin ou un client).
2. Le système cherche les livreurs **disponibles** les plus proches (via PostGIS).
3. Pour chaque candidat, OSRM calcule le **vrai temps de trajet routier** (pas juste la distance à vol d'oiseau).
4. Le livreur avec le temps de trajet le plus court est affecté automatiquement.
5. En temps réel, si un **embouteillage, accident, ou route fermée** est signalé près d'une livraison en cours, le système **recalcule automatiquement l'ordre des livraisons** du livreur concerné (algorithme du plus proche voisin + pénalités de trafic + priorité).
6. Le livreur reçoit instantanément (via Socket.io) sa tournée mise à jour, sans avoir à rafraîchir l'application.

## Prochaines étapes possibles

- Intégrer une vraie carte interactive (flutter_map déjà ajouté dans `pubspec.yaml`)
- Ajouter le scan QR réel (`mobile_scanner`) et la signature tactile
- Héberger ton propre serveur OSRM (au lieu du serveur public de démo) pour de meilleures performances
- Ajouter les écrans de gestion des livreurs et création de livraison côté Admin (formulaires)
- Dashboard avec graphiques de statistiques (ex: `fl_chart`)
