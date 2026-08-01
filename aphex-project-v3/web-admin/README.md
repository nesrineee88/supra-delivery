# Aphex — Interface Web Admin (React)

Interface web destinée aux administrateurs Aphex, séparée de l'app mobile
(qui reste réservée aux Livreurs et Clients). Se connecte au **même backend
Node.js** que l'app mobile — aucune duplication de logique métier.

## Stack

- React 18 + Vite
- Tailwind CSS (thème violet, cohérent avec le mobile)
- React Router (navigation)
- Axios (appels API)
- Socket.io-client (temps réel : position des livreurs en direct)
- Recharts (graphiques du dashboard)
- React-Leaflet + OpenStreetMap (carte temps réel)

## Lancer le projet

### Prérequis
- Node.js déjà installé (utilisé aussi pour le backend)
- Le **backend Aphex doit être démarré** sur `http://localhost:3000`
  (voir `backend/README.md` si besoin)

### Installation

```bash
cd web-admin
npm install
```

### Lancer en développement

```bash
npm run dev
```

Le site s'ouvre automatiquement sur `http://localhost:5173`.

### Connexion

Utilise le compte admin de test (créé par `seed.sql` dans le backend) :
- Email : `admin@aphex.com`
- Mot de passe : `password123`

Seuls les comptes avec le rôle **admin** peuvent se connecter à cette interface.
Un compte livreur ou client recevra une erreur "Cette interface est réservée
aux administrateurs".

## Pages disponibles

| Page | Route | Description |
|------|-------|-------------|
| Connexion | `/login` | Authentification admin |
| Dashboard | `/dashboard` | Statistiques, graphique, activité récente |
| Livraisons | `/livraisons` | Liste, création, affectation auto/manuelle |
| Livreurs | `/livreurs` | Liste de la flotte, création de nouveaux comptes livreurs |
| Carte temps réel | `/carte` | Positions live de tous les livreurs sur OpenStreetMap |

## Build pour production

```bash
npm run build
```

Génère un dossier `dist/` prêt à être déployé sur n'importe quel hébergeur
statique (Netlify, Vercel, ou même servi directement par ton backend Express).

## Notes importantes

- L'URL du backend est configurée en dur dans `src/services/api.js` et
  `src/services/socket.js` (`http://localhost:3000`). Si tu déploies le
  backend ailleurs, modifie ces deux fichiers.
- La carte temps réel nécessite que les livreurs envoient leur position
  (via l'app mobile, route `/api/livreurs/position` ou Socket.io) pour
  afficher des marqueurs — sans ça, la carte reste vide.
