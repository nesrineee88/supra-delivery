const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/depot.controller');

/**
 * @swagger
 * tags:
 *   name: Dépôt
 *   description: Réception physique des colis et tableau de bord du dépôt
 */

router.use(authentifier);

/**
 * @swagger
 * /depot/en-attente:
 *   get:
 *     summary: Colis dont l'étiquette n'a pas encore été imprimée au dépôt
 *     tags: [Dépôt]
 *     responses:
 *       200:
 *         description: Liste des colis en attente d'étiquetage
 */
router.get('/en-attente', autoriserRoles('admin', 'agent_depot'), controller.listerColisEnAttenteDepot);

/**
 * @swagger
 * /depot/recevoir:
 *   post:
 *     summary: Enregistrer le passage physique d'un colis au dépôt et générer son étiquette (scan ou saisie du code). N'affecte pas l'affectation du livreur, déjà faite à la création.
 *     tags: [Dépôt]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code_suivi]
 *             properties:
 *               code_suivi:
 *                 type: string
 *     responses:
 *       200:
 *         description: Colis marqué comme passé au dépôt + aperçu de l'étiquette
 */
router.post('/recevoir', autoriserRoles('admin', 'agent_depot'), controller.recevoirColis);

/**
 * @swagger
 * /depot/colis/{code}:
 *   get:
 *     summary: Rechercher un colis par son code (pour auto-remplissage de formulaire)
 *     tags: [Dépôt]
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détails du colis
 *       404:
 *         description: Colis introuvable
 */
router.get('/colis/:code', autoriserRoles('admin', 'agent_depot'), controller.rechercherParCode);

/**
 * @swagger
 * /depot/dashboard:
 *   get:
 *     summary: Tableau de bord du dépôt (total du jour, par société)
 *     tags: [Dépôt]
 *     responses:
 *       200:
 *         description: Statistiques du jour
 */
router.get('/dashboard', autoriserRoles('admin', 'agent_depot'), controller.dashboardDuJour);

/**
 * @swagger
 * /depot/montant-par-jour:
 *   get:
 *     summary: Montant total des livraisons par jour sur les N derniers jours (graphique)
 *     tags: [Dépôt]
 *     parameters:
 *       - in: query
 *         name: jours
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Liste jour/montant/nombre de colis
 */
router.get('/montant-par-jour', autoriserRoles('admin', 'agent_depot'), controller.montantParJour);

module.exports = router;
