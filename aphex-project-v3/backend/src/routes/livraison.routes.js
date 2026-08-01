const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/livraison.controller');

/**
 * @swagger
 * tags:
 *   name: Livraisons
 *   description: Création, affectation, suivi et validation des livraisons
 */

/**
 * @swagger
 * /livraisons/suivi/{code}:
 *   get:
 *     summary: Suivre une livraison par son code de suivi (Client, public)
 *     tags: [Livraisons]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         schema:
 *           type: string
 *         example: APX-2026-00001
 *     responses:
 *       200:
 *         description: Détails de la livraison
 *       404:
 *         description: Livraison introuvable
 */
router.get('/suivi/:code', controller.suivreLivraison);

// Toutes les routes ci-dessous nécessitent une authentification
router.use(authentifier);

/**
 * @swagger
 * /livraisons:
 *   post:
 *     summary: Créer une nouvelle livraison (Admin)
 *     tags: [Livraisons]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom_destinataire, telephone_destinataire, adresse_livraison, lat, lng]
 *             properties:
 *               client_id:
 *                 type: string
 *               nom_destinataire:
 *                 type: string
 *               telephone_destinataire:
 *                 type: string
 *               adresse_livraison:
 *                 type: string
 *               lat:
 *                 type: number
 *               lng:
 *                 type: number
 *               priorite:
 *                 type: string
 *                 enum: [basse, normale, haute, urgente]
 *               affectation_auto:
 *                 type: boolean
 *                 description: Si true, le système affecte automatiquement le livreur le plus proche
 *     responses:
 *       201:
 *         description: Livraison créée
 *   get:
 *     summary: Lister les livraisons (avec filtres optionnels)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: query
 *         name: statut
 *         schema:
 *           type: string
 *       - in: query
 *         name: livreur_id
 *         schema:
 *           type: string
 *       - in: query
 *         name: client_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Liste des livraisons
 */
router.post('/', autoriserRoles('admin'), controller.creerLivraison);
router.get('/', controller.listerLivraisons);

/**
 * @swagger
 * /livraisons/{id}/affecter:
 *   patch:
 *     summary: Affecter manuellement un livreur à une livraison (Admin)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               livreur_id:
 *                 type: string
 *     responses:
 *       200:
 *         description: Livraison affectée
 */
router.patch('/:id/affecter', autoriserRoles('admin'), controller.affecterManuellement);

/**
 * @swagger
 * /livraisons/{id}/affecter-auto:
 *   post:
 *     summary: Affecter automatiquement le livreur disponible le plus proche (Admin)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Livreur affecté automatiquement
 *       404:
 *         description: Aucun livreur disponible trouvé
 */
router.post('/:id/affecter-auto', autoriserRoles('admin'), controller.affecterAutomatiquement);

/**
 * @swagger
 * /livraisons/{id}/statut:
 *   patch:
 *     summary: Changer le statut d'une livraison (Admin ou Livreur)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               statut:
 *                 type: string
 *                 enum: [en_attente, affectee, en_preparation, en_route, arrivee, livree, annulee]
 *     responses:
 *       200:
 *         description: Statut mis à jour
 */
router.patch('/:id/statut', autoriserRoles('admin', 'livreur'), controller.changerStatut);

/**
 * @swagger
 * /livraisons/{id}/valider:
 *   post:
 *     summary: Valider une livraison (Livreur) - QR code, OTP, signature ou photo
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               methode_validation:
 *                 type: string
 *                 enum: [qr_code, otp, signature, photo]
 *               preuve_validation:
 *                 type: string
 *     responses:
 *       200:
 *         description: Livraison validée
 */
router.post('/:id/valider', autoriserRoles('livreur'), controller.validerLivraison);

/**
 * @swagger
 * /livraisons/{id}/historique:
 *   get:
 *     summary: Timeline des changements de statut d'un colis (traçabilité)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Liste chronologique des changements de statut
 */
router.get('/:id/historique', controller.historiqueStatutsLivraison);

/**
 * @swagger
 * /livraisons/prix-suggere:
 *   get:
 *     summary: Prix suggéré selon la catégorie de véhicule requise (moto_velo/voiture/camionnette)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: query
 *         name: categorie
 *         schema:
 *           type: string
 *           enum: [moto_velo, voiture, camionnette]
 *     responses:
 *       200:
 *         description: Prix suggéré + grille complète
 */
router.get('/prix-suggere', controller.obtenirPrixSuggere);

/**
 * @swagger
 * /livraisons/{id}/echec:
 *   post:
 *     summary: Déclarer l'échec d'une livraison (absent, adresse incorrecte, refusé...)
 *     tags: [Livraisons]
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
 *               motif:
 *                 type: string
 *                 enum: [absent, adresse_incorrecte, refuse, autre]
 *     responses:
 *       200:
 *         description: Livraison marquée en échec
 */
router.post('/:id/echec', autoriserRoles('admin', 'agent_depot', 'livreur'), controller.declarerEchec);

/**
 * @swagger
 * /livraisons/{id}/replanifier:
 *   post:
 *     summary: Replanifier un retour après un échec (nouvelle tentative d'affectation)
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Nouvelle affectation tentée
 */
router.post('/:id/replanifier', autoriserRoles('admin', 'agent_depot'), controller.replanifierRetour);

/**
 * @swagger
 * /livraisons/{id}/dupliquer:
 *   post:
 *     summary: Dupliquer une livraison existante (envoi récurrent) — Admin
 *     tags: [Livraisons]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       201:
 *         description: Nouvelle livraison créée à partir de l'originale
 */
router.post('/:id/dupliquer', autoriserRoles('admin'), controller.dupliquerLivraison);

module.exports = router;