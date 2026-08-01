const express = require('express');
const router = express.Router();
const controller = require('../controllers/zone.controller');

/**
 * @swagger
 * tags:
 *   name: Zones
 *   description: Gouvernorats utilisés pour l'affectation des livreurs par zone
 */

/**
 * @swagger
 * /zones:
 *   get:
 *     summary: Lister tous les gouvernorats/zones
 *     tags: [Zones]
 *     responses:
 *       200:
 *         description: Liste des zones
 */
// Volontairement PUBLIC (pas de middleware authentifier) : c'est une liste de
// référence statique (gouvernorats), sans donnée sensible, et elle doit être
// consultable depuis la page d'auto-inscription société AVANT toute connexion.
router.get('/', controller.listerZones);

module.exports = router;
