const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/facturation.controller');

router.use(authentifier);

/**
 * @swagger
 * tags:
 *   name: Facturation
 *   description: Facturation mensuelle automatique et contrats/tarifs négociés par société
 */

/**
 * @swagger
 * /facturation/generer-mensuelle:
 *   post:
 *     summary: Générer les factures mensuelles pour toutes les sociétés actives sur une période (Admin)
 *     tags: [Facturation]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               mois:
 *                 type: integer
 *                 description: 1-12, par défaut le mois précédent
 *               annee:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Factures générées
 */
router.post('/generer-mensuelle', autoriserRoles('admin'), controller.genererFacturesMensuelles);

/**
 * @swagger
 * /facturation/mensuelles:
 *   get:
 *     summary: Lister les factures mensuelles déjà générées (Admin)
 *     tags: [Facturation]
 *     parameters:
 *       - in: query
 *         name: societe_id
 *         schema:
 *           type: string
 *       - in: query
 *         name: mois
 *         schema:
 *           type: integer
 *       - in: query
 *         name: annee
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Liste des factures mensuelles
 */
router.get('/mensuelles', autoriserRoles('admin'), controller.listerFacturesMensuelles);

/**
 * @swagger
 * /facturation/mensuelles/{id}/pdf:
 *   get:
 *     summary: Télécharger le PDF d'une facture mensuelle (Admin ou Société propriétaire)
 *     tags: [Facturation]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Fichier PDF
 */
router.get('/mensuelles/:id/pdf', autoriserRoles('admin', 'societe'), controller.telechargerFactureMensuelle);

/**
 * @swagger
 * /facturation/moi/mensuelles:
 *   get:
 *     summary: Mes factures mensuelles (Société)
 *     tags: [Facturation]
 *     responses:
 *       200:
 *         description: Liste de mes factures mensuelles
 */
router.get('/moi/mensuelles', autoriserRoles('societe'), controller.mesFacturesMensuelles);

/**
 * @swagger
 * /facturation/contrats/{id}:
 *   get:
 *     summary: Voir le contrat/tarif négocié d'une société (Admin)
 *     tags: [Facturation]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Contrat de la société (ou valeurs par défaut si aucun)
 *   patch:
 *     summary: Définir/modifier le contrat/tarif négocié d'une société (Admin)
 *     tags: [Facturation]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               seuil_volume_mensuel:
 *                 type: integer
 *               remise_pourcentage:
 *                 type: number
 *     responses:
 *       200:
 *         description: Contrat mis à jour
 */
router.get('/contrats/:id', autoriserRoles('admin'), controller.obtenirContratSociete);
router.patch('/contrats/:id', autoriserRoles('admin'), controller.definirContratSociete);

module.exports = router;
