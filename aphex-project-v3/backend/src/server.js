// =====================================================
// APHEX - Serveur principal
// =====================================================
require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const { limiteurGlobal } = require('./middlewares/rateLimit.middleware');

const path = require('path');
const authRoutes = require('./routes/auth.routes');
const livraisonRoutes = require('./routes/livraison.routes');
const livreurRoutes = require('./routes/livreur.routes');
const societeRoutes = require('./routes/societe.routes');
const factureRoutes = require('./routes/facture.routes');
const zoneRoutes = require('./routes/zone.routes');
const depotRoutes = require('./routes/depot.routes');
const facturationRoutes = require('./routes/facturation.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const alerteRoutes = require('./routes/alerte.routes');
const configurerSockets = require('./sockets');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*' }, // à restreindre en production
});

app.use(cors());
app.use(express.json());

// Rate limiting global (voir middlewares/rateLimit.middleware.js) — appliqué
// uniquement sur /api pour ne jamais bloquer /api-docs ou les fichiers statiques.
app.use('/api', limiteurGlobal);

// Rendre io accessible depuis les contrôleurs via req.app.get('io')
app.set('io', io);

// Documentation interactive de l'API (Swagger)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Fichiers PDF de factures téléchargeables directement (aperçu rapide)
app.use('/factures', express.static(path.join(__dirname, '..', 'factures')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/livraisons', livraisonRoutes);
app.use('/api/livreurs', livreurRoutes);
app.use('/api/societes', societeRoutes);
app.use('/api/factures', factureRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/depot', depotRoutes);
app.use('/api/facturation', facturationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/alertes', alerteRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Supra Delivery backend opérationnel' });
});

// Configuration des sockets temps réel
configurerSockets(io);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Serveur Supra Delivery démarré sur le port ${PORT}`);
});
