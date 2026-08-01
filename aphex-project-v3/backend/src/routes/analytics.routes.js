const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/analytics.controller');

router.use(authentifier);
router.use(autoriserRoles('admin'));

/**
 * @swagger
 * tags:
 *   name: Analytics
 *   description: Dashboard global, carte de chaleur des zones, prévision de charge (Admin)
 */

/**
 * @swagger
 * /analytics/dashboard:
 *   get:
 *     summary: Dashboard analytics global (revenus, volumes, performance)
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: Statistiques globales de la plateforme
 */
router.get('/dashboard', controller.dashboardGlobal);

/**
 * @swagger
 * /analytics/carte-chaleur:
 *   get:
 *     summary: Nombre de colis par zone (pour affichage carte de chaleur)
 *     tags: [Analytics]
 *     responses:
 *       200:
 *         description: Volumes par zone avec coordonnées
 */
router.get('/carte-chaleur', controller.carteChaleurZones);

/**
 * @swagger
 * /analytics/prevision:
 *   get:
 *     summary: Prévision de charge (moyenne mobile) sur les prochains jours
 *     tags: [Analytics]
 *     parameters:
 *       - in: query
 *         name: jours
 *         schema:
 *           type: integer
 *       - in: query
 *         name: prevision
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Historique + prévision
 */
router.get('/prevision', controller.previsionCharge);

module.exports = router;
