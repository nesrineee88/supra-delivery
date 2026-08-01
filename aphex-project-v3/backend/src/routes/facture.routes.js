const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/facture.controller');

/**
 * @swagger
 * tags:
 *   name: Factures
 *   description: Facture générée automatiquement par colis (avec code-barres)
 */

router.use(authentifier);

/**
 * @swagger
 * /factures/livraison/{livraisonId}:
 *   get:
 *     summary: Détail de la facture liée à un colis
 *     tags: [Factures]
 *     parameters:
 *       - in: path
 *         name: livraisonId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détails de la facture
 */
router.get('/livraison/:livraisonId', autoriserRoles('admin', 'agent_depot', 'livreur'), controller.detailFactureParLivraison);

/**
 * @swagger
 * /factures/livraison/{livraisonId}/pdf:
 *   get:
 *     summary: Télécharger le PDF de la facture d'un colis
 *     tags: [Factures]
 *     parameters:
 *       - in: path
 *         name: livraisonId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Fichier PDF de la facture
 */
router.get('/livraison/:livraisonId/pdf', autoriserRoles('admin', 'agent_depot', 'livreur'), controller.telechargerFacturePdf);

/**
 * @swagger
 * /factures/livraison/{livraisonId}/etiquette/apercu:
 *   get:
 *     summary: Aperçu JSON de l'étiquette (code-barres en base64), sans écrire de PDF
 *     tags: [Factures]
 *     parameters:
 *       - in: path
 *         name: livraisonId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Données de l'étiquette + image du code-barres en base64
 */
router.get('/livraison/:livraisonId/etiquette/apercu', autoriserRoles('admin', 'agent_depot'), controller.apercuEtiquette);

/**
 * @swagger
 * /factures/livraison/{livraisonId}/etiquette:
 *   get:
 *     summary: >
 *       Télécharger l'étiquette d'expédition compacte d'un colis (à imprimer
 *       et coller physiquement dessus). Différente de la facture : format
 *       compact, gros code-barres Code128, pas de détail de prix.
 *     tags: [Factures]
 *     parameters:
 *       - in: path
 *         name: livraisonId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Fichier PDF de l'étiquette
 */
router.get('/livraison/:livraisonId/etiquette', autoriserRoles('admin', 'agent_depot'), controller.telechargerEtiquettePdf);

module.exports = router;