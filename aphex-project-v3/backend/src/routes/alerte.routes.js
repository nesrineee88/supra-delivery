const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/alerte.controller');

router.use(authentifier);
router.use(autoriserRoles('admin', 'agent_depot'));

/**
 * @swagger
 * tags:
 *   name: Alertes
 *   description: Détection automatique des colis bloqués et livreurs inactifs
 */

/**
 * @swagger
 * /alertes:
 *   get:
 *     summary: Vue d'ensemble des alertes (colis bloqués + livreurs inactifs)
 *     tags: [Alertes]
 *     parameters:
 *       - in: query
 *         name: heures
 *         schema:
 *           type: integer
 *         description: Seuil en heures pour un colis "bloqué" (défaut 24)
 *       - in: query
 *         name: minutes
 *         schema:
 *           type: integer
 *         description: Seuil en minutes pour un livreur "inactif" (défaut 30)
 *     responses:
 *       200:
 *         description: Liste des alertes actives
 */
router.get('/', controller.listerAlertes);

module.exports = router;
