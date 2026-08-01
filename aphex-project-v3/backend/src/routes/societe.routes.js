const express = require('express');
const multer = require('multer');
const router = express.Router();
const { authentifier, autoriserRoles, exigerSocieteValidee } = require('../middlewares/auth.middleware');
const controller = require('../controllers/societe.controller');

// Upload CSV en mémoire (pas de stockage disque) — fichiers <= 2 Mo
const uploadCsv = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

/**
 * @swagger
 * tags:
 *   name: Sociétés
 *   description: Gestion des sociétés partenaires qui déposent des colis
 */

router.use(authentifier);

/**
 * @swagger
 * /societes:
 *   get:
 *     summary: Lister les sociétés partenaires (Admin, agent dépôt)
 *     tags: [Sociétés]
 *     responses:
 *       200:
 *         description: Liste des sociétés avec stats de colis
 *   post:
 *     summary: Créer une nouvelle société partenaire (Admin)
 *     tags: [Sociétés]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom_societe]
 *             properties:
 *               nom_societe:
 *                 type: string
 *               matricule_fiscal:
 *                 type: string
 *               contact_nom:
 *                 type: string
 *               contact_tel:
 *                 type: string
 *               email:
 *                 type: string
 *               adresse:
 *                 type: string
 *               code_zone:
 *                 type: string
 *     responses:
 *       201:
 *         description: Société créée
 */
router.get('/', autoriserRoles('admin', 'agent_depot'), controller.listerSocietes);
router.post('/', autoriserRoles('admin'), controller.creerSociete);

/**
 * @swagger
 * /societes/en-attente:
 *   get:
 *     summary: Sociétés auto-inscrites en attente de validation (Admin)
 *     tags: [Sociétés]
 *     responses:
 *       200:
 *         description: Liste des sociétés à valider
 */
// IMPORTANT : ces routes "littérales" (en-attente, moi/...) doivent être
// déclarées AVANT '/:id', sinon Express les interpréterait comme un :id.
router.get('/en-attente', autoriserRoles('admin'), controller.listerSocietesEnAttente);

/**
 * @swagger
 * tags:
 *   name: Espace Société
 *   description: Self-service pour les sociétés partenaires connectées (rôle "societe")
 */
/**
 * @swagger
 * /societes/moi/profil:
 *   get:
 *     summary: Voir mon propre profil (Société)
 *     tags: [Espace Société]
 *     responses:
 *       200:
 *         description: Profil de la société connectée
 *   patch:
 *     summary: Modifier mes informations (Société)
 *     tags: [Espace Société]
 *     responses:
 *       200:
 *         description: Profil mis à jour
 */
router.get('/moi/profil', autoriserRoles('societe'), controller.monProfil);
router.patch('/moi/profil', autoriserRoles('societe'), exigerSocieteValidee, controller.modifierMonProfil);

/**
 * @swagger
 * /societes/moi/livraisons:
 *   get:
 *     summary: Lister mes livraisons, avec filtres avancés (Société)
 *     tags: [Espace Société]
 *     parameters:
 *       - in: query
 *         name: statut
 *         schema:
 *           type: string
 *       - in: query
 *         name: code_zone_destination
 *         schema:
 *           type: string
 *       - in: query
 *         name: code_suivi
 *         schema:
 *           type: string
 *       - in: query
 *         name: date_debut
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: date_fin
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Liste filtrée des livraisons de la société
 *   post:
 *     summary: Créer une demande de livraison (Société)
 *     tags: [Espace Société]
 *     responses:
 *       201:
 *         description: Livraison créée, prise en charge automatiquement par le système
 */
router.get('/moi/livraisons', autoriserRoles('societe'), controller.mesLivraisons);
router.post('/moi/livraisons', autoriserRoles('societe'), exigerSocieteValidee, controller.creerLivraisonSociete);

/**
 * @swagger
 * /societes/moi/livraisons/{id}/dupliquer:
 *   post:
 *     summary: Dupliquer une de mes livraisons existantes (envoi récurrent)
 *     tags: [Espace Société]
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
router.post('/moi/livraisons/:id/dupliquer', autoriserRoles('societe'), exigerSocieteValidee, controller.dupliquerMaLivraison);

/**
 * @swagger
 * /societes/moi/livraisons/{livraisonId}/evaluer:
 *   post:
 *     summary: Évaluer le livreur d'une livraison effectuée (1 à 5)
 *     tags: [Espace Société]
 *     parameters:
 *       - in: path
 *         name: livraisonId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [note]
 *             properties:
 *               note:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *               commentaire:
 *                 type: string
 *     responses:
 *       201:
 *         description: Évaluation enregistrée
 */
router.post('/moi/livraisons/:livraisonId/evaluer', autoriserRoles('societe'), controller.evaluerLivreur);

/**
 * @swagger
 * /societes/moi/export/excel:
 *   get:
 *     summary: Exporter mon historique de livraisons en Excel (.xlsx)
 *     tags: [Espace Société]
 *     responses:
 *       200:
 *         description: Fichier Excel généré
 */
router.get('/moi/export/excel', autoriserRoles('societe'), controller.exporterMonHistoriqueExcel);

/**
 * @swagger
 * /societes/moi/import-csv:
 *   post:
 *     summary: Importer un fichier CSV pour créer plusieurs livraisons d'un coup
 *     tags: [Espace Société]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               fichier:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Livraisons créées (avec liste des lignes en erreur éventuelles)
 */
router.post('/moi/import-csv', autoriserRoles('societe'), exigerSocieteValidee, uploadCsv.single('fichier'), controller.importerLivraisonsCsv);

/**
 * @swagger
 * /societes/{id}:
 *   get:
 *     summary: Détail d'une société
 *     tags: [Sociétés]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détail de la société
 */
router.get('/:id', autoriserRoles('admin', 'agent_depot'), controller.detailSociete);

/**
 * @swagger
 * /societes/{id}/historique:
 *   get:
 *     summary: Historique des colis d'une société (filtrable par mois/année/statut)
 *     tags: [Sociétés]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: annee
 *         schema:
 *           type: integer
 *       - in: query
 *         name: mois
 *         schema:
 *           type: integer
 *       - in: query
 *         name: statut
 *         schema:
 *           type: string
 *           enum: [en_cours, livree, annulee]
 *     responses:
 *       200:
 *         description: Liste des colis correspondant aux filtres
 */
router.get('/:id/historique', autoriserRoles('admin', 'agent_depot'), controller.historiqueSociete);

/**
 * @swagger
 * /societes/{id}/historique/pdf:
 *   get:
 *     summary: Export PDF de l'historique d'une société (mêmes filtres)
 *     tags: [Sociétés]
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
router.get('/:id/historique/pdf', autoriserRoles('admin', 'agent_depot'), controller.exporterHistoriquePdf);

/**
 * @swagger
 * /societes/{id}/valider:
 *   patch:
 *     summary: Valider une société auto-inscrite (Admin) — active son accès
 *     tags: [Sociétés]
 */
router.patch('/:id/valider', autoriserRoles('admin'), controller.validerSociete);

/**
 * @swagger
 * /societes/{id}/refuser:
 *   patch:
 *     summary: Refuser une société auto-inscrite (Admin)
 *     tags: [Sociétés]
 */
router.patch('/:id/refuser', autoriserRoles('admin'), controller.refuserSociete);

module.exports = router;
