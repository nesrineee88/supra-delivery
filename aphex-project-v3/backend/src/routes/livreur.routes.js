const express = require('express');
const router = express.Router();
const { authentifier, autoriserRoles } = require('../middlewares/auth.middleware');
const controller = require('../controllers/livreur.controller');

router.use(authentifier);

/**
 * @swagger
 * tags:
 *   name: Livreurs
 *   description: Gestion des livreurs, position GPS, et tournée
 */

/**
 * @swagger
 * /livreurs:
 *   get:
 *     summary: Lister tous les livreurs (Admin)
 *     tags: [Livreurs]
 *     responses:
 *       200:
 *         description: Liste des livreurs avec leur position et statut
 */
router.get('/', autoriserRoles('admin'), controller.listerLivreurs);

/**
 * @swagger
 * /livreurs/position:
 *   post:
 *     summary: Mettre à jour la position GPS du livreur connecté
 *     tags: [Livreurs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [lat, lng]
 *             properties:
 *               lat:
 *                 type: number
 *                 example: 35.8254
 *               lng:
 *                 type: number
 *                 example: 10.6346
 *               vitesse:
 *                 type: number
 *     responses:
 *       200:
 *         description: Position mise à jour
 */
router.post('/position', autoriserRoles('livreur'), controller.majPosition);

/**
 * @swagger
 * /livreurs/statut:
 *   patch:
 *     summary: Changer le statut du livreur connecté (disponible / pause / hors_ligne)
 *     tags: [Livreurs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               statut:
 *                 type: string
 *                 enum: [disponible, en_livraison, hors_ligne, pause]
 *     responses:
 *       200:
 *         description: Statut mis à jour
 */
router.patch('/statut', autoriserRoles('livreur'), controller.changerStatutLivreur);

/**
 * @swagger
 * /livreurs/ma-tournee:
 *   get:
 *     summary: Récupérer la tournée (livraisons en cours) du livreur connecté
 *     tags: [Livreurs]
 *     responses:
 *       200:
 *         description: Liste ordonnée des livraisons à effectuer
 */
router.get('/ma-tournee', autoriserRoles('livreur'), controller.maTournee);
router.get('/mon-historique', autoriserRoles('livreur'), controller.monHistorique);
/**
 * @swagger
 * /livreurs/reoptimiser:
 *   post:
 *     summary: Recalculer manuellement l'ordre de la tournée (Livreur/Admin)
 *     tags: [Livreurs]
 *     responses:
 *       200:
 *         description: Nouvelle tournée optimisée
 */
router.post('/reoptimiser', autoriserRoles('livreur', 'admin'), controller.reoptimiserMaTournee);

/**
 * @swagger
 * /livreurs/moi/profil:
 *   get:
 *     summary: Voir mon propre profil (Livreur, app mobile)
 *     tags: [Livreurs]
 *     responses:
 *       200:
 *         description: Profil du livreur connecté
 *   patch:
 *     summary: Modifier mon téléphone (Livreur)
 *     tags: [Livreurs]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               telephone:
 *                 type: string
 *     responses:
 *       200:
 *         description: Profil mis à jour
 */
router.get('/moi/profil', autoriserRoles('livreur'), controller.monProfilLivreur);
router.patch('/moi/profil', autoriserRoles('livreur'), controller.modifierMonProfilLivreur);

/**
 * @swagger
 * /livreurs/moi/mot-de-passe:
 *   patch:
 *     summary: Changer mon mot de passe (Livreur)
 *     tags: [Livreurs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ancien_mot_de_passe, nouveau_mot_de_passe]
 *             properties:
 *               ancien_mot_de_passe:
 *                 type: string
 *               nouveau_mot_de_passe:
 *                 type: string
 *     responses:
 *       200:
 *         description: Mot de passe changé
 */
router.patch('/moi/mot-de-passe', autoriserRoles('livreur'), controller.changerMonMotDePasse);

/**
 * @swagger
 * /livreurs/moi/demande-zone:
 *   post:
 *     summary: Demander un changement de zone d'affectation (Livreur)
 *     tags: [Livreurs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nouvelle_zone]
 *             properties:
 *               nouvelle_zone:
 *                 type: string
 *     responses:
 *       201:
 *         description: Demande créée, en attente de validation admin
 */
router.post('/moi/demande-zone', autoriserRoles('livreur'), controller.demanderChangementZone);

/**
 * @swagger
 * /livreurs/moi/demandes-zone:
 *   get:
 *     summary: Voir l'historique de mes demandes de changement de zone (Livreur)
 *     tags: [Livreurs]
 *     responses:
 *       200:
 *         description: Liste des demandes avec leur statut
 */
router.get('/moi/demandes-zone', autoriserRoles('livreur'), controller.mesDemandesZone);

/**
 * @swagger
 * /livreurs/demandes-zone/en-attente:
 *   get:
 *     summary: Lister les demandes de changement de zone en attente (Admin)
 *     tags: [Livreurs]
 *     responses:
 *       200:
 *         description: Liste des demandes à traiter
 */
router.get('/demandes-zone/en-attente', autoriserRoles('admin'), controller.listerDemandesZoneEnAttente);

/**
 * @swagger
 * /livreurs/demandes-zone/{id}/valider:
 *   patch:
 *     summary: Valider une demande de changement de zone (Admin) — appliqué automatiquement par le système
 *     tags: [Livreurs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Zone du livreur mise à jour
 */
router.patch('/demandes-zone/:id/valider', autoriserRoles('admin'), controller.validerDemandeZone);

/**
 * @swagger
 * /livreurs/demandes-zone/{id}/refuser:
 *   patch:
 *     summary: Refuser une demande de changement de zone (Admin)
 *     tags: [Livreurs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Demande refusée
 */
router.patch('/demandes-zone/:id/refuser', autoriserRoles('admin'), controller.refuserDemandeZone);

/**
 * @swagger
 * /livreurs/{id}:
 *   get:
 *     summary: Fiche détail d'un livreur — infos, stats, dernières missions (Admin)
 *     tags: [Livreurs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détail complet du livreur
 */
router.get('/:id', autoriserRoles('admin'), controller.detailLivreur);

/**
 * @swagger
 * /livreurs/{id}/activation:
 *   patch:
 *     summary: Activer/désactiver un compte livreur (Admin)
 *     tags: [Livreurs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Statut d'activation basculé
 */
router.patch('/:id/activation', autoriserRoles('admin'), controller.basculerActivationLivreur);

/**
 * @swagger
 * /livreurs/{id}/zone:
 *   patch:
 *     summary: Changer directement la zone d'un livreur (Admin)
 *     tags: [Livreurs]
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
 *             required: [code_zone]
 *             properties:
 *               code_zone:
 *                 type: string
 *     responses:
 *       200:
 *         description: Zone mise à jour
 */
router.patch('/:id/zone', autoriserRoles('admin'), controller.changerZoneLivreur);

module.exports = router;
