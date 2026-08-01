const express = require('express');
const router = express.Router();
const { connexion, inscription, motDePasseOublie, reinitialiserMotDePasse } = require('../controllers/auth.controller');
const { limiteurAuth } = require('../middlewares/rateLimit.middleware');

/**
 * @swagger
 * tags:
 *   name: Authentification
 *   description: Connexion et inscription des utilisateurs (admin, livreur, client)
 */

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Connexion d'un utilisateur
 *     tags: [Authentification]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, mot_de_passe]
 *             properties:
 *               email:
 *                 type: string
 *                 example: admin@aphex.com
 *               mot_de_passe:
 *                 type: string
 *                 example: password123
 *     responses:
 *       200:
 *         description: Connexion réussie, retourne un token JWT
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                 user:
 *                   type: object
 *       401:
 *         description: Email ou mot de passe incorrect
 */
router.post('/login', limiteurAuth, connexion);

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Inscription d'un nouvel utilisateur
 *     tags: [Authentification]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom, prenom, email, mot_de_passe, role]
 *             properties:
 *               nom:
 *                 type: string
 *                 example: Sayadi
 *               prenom:
 *                 type: string
 *                 example: Ahmed
 *               email:
 *                 type: string
 *                 example: ahmed.test@aphex.com
 *               telephone:
 *                 type: string
 *                 example: "+21625000099"
 *               mot_de_passe:
 *                 type: string
 *                 example: test1234
 *               role:
 *                 type: string
 *                 enum: [admin, livreur, client]
 *               type_vehicule:
 *                 type: string
 *                 enum: [moto, voiture, velo, camionnette]
 *                 description: Requis uniquement si role = livreur
 *               immatriculation:
 *                 type: string
 *     responses:
 *       201:
 *         description: Compte créé avec succès
 *       409:
 *         description: Cet email est déjà utilisé
 */
router.post('/register', limiteurAuth, inscription);

/**
 * @swagger
 * /auth/mot-de-passe-oublie:
 *   post:
 *     summary: Demander un code de réinitialisation de mot de passe (commun web/mobile)
 *     tags: [Authentification]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Message générique (code envoyé si l'email existe)
 */
router.post('/mot-de-passe-oublie', limiteurAuth, motDePasseOublie);

/**
 * @swagger
 * /auth/reinitialiser-mot-de-passe:
 *   post:
 *     summary: Réinitialiser le mot de passe à partir du code reçu par email
 *     tags: [Authentification]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, code, nouveau_mot_de_passe]
 *             properties:
 *               email:
 *                 type: string
 *               code:
 *                 type: string
 *               nouveau_mot_de_passe:
 *                 type: string
 *     responses:
 *       200:
 *         description: Mot de passe réinitialisé
 *       400:
 *         description: Code invalide ou expiré
 */
router.post('/reinitialiser-mot-de-passe', limiteurAuth, reinitialiserMotDePasse);

module.exports = router;
