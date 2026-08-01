// Contrôleur Authentification : inscription / connexion
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const emailService = require('../services/email.service');
require('dotenv').config();

async function connexion(req, res) {
  try {
    const { email, mot_de_passe } = req.body;
    if (!email || !mot_de_passe) {
      return res.status(400).json({ erreur: 'Email et mot de passe requis' });
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect' });
    }

    const user = result.rows[0];
    const motDePasseValide = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!motDePasseValide) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect' });
    }

    delete user.mot_de_passe;

    // Cas particulier "société" : le compte utilisateur existe (login/mdp valides)
    // mais l'accès aux fonctionnalités dépend de la validation par un admin.
    // On laisse la connexion réussir pour que le front puisse afficher un écran
    // "en attente de validation" plutôt qu'un simple message d'erreur générique.
    let societeInfo = null;
    if (user.role === 'societe') {
      const societeRes = await pool.query('SELECT * FROM societes WHERE user_id = $1', [user.id]);
      if (societeRes.rows.length === 0) {
        return res.status(404).json({ erreur: 'Aucun dossier société associé à ce compte' });
      }
      societeInfo = societeRes.rows[0];

      if (societeInfo.statut_validation === 'refusee') {
        return res.status(403).json({
          erreur: 'Votre demande de compte société a été refusée',
          motif_refus: societeInfo.motif_refus || null,
        });
      }
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        email: user.email,
        ...(societeInfo ? { id_societe: societeInfo.id_societe } : {}),
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    if (societeInfo) {
      user.id_societe = societeInfo.id_societe;
      user.statut_validation = societeInfo.statut_validation;
      user.nom_societe = societeInfo.nom_societe;
    }

    res.json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur serveur lors de la connexion' });
  }
}

async function inscription(req, res) {
  const client = await pool.connect();
  try {
    const {
      nom, prenom, email, telephone, mot_de_passe, role, type_vehicule, immatriculation,
      // Champs Supra Delivery : zone, carte grise, matricule voiture
      code_zone, carte_grise, matricule_voiture,
      // Champs spécifiques à l'auto-inscription d'une société partenaire
      nom_societe, matricule_fiscal, adresse,
    } = req.body;

    if (!nom || !prenom || !email || !mot_de_passe || !role) {
      return res.status(400).json({ erreur: 'Champs obligatoires manquants' });
    }

    if (role === 'livreur' && !code_zone) {
      return res.status(400).json({ erreur: 'La zone (gouvernorat) est obligatoire pour un livreur' });
    }

    if (role === 'societe' && !nom_societe) {
      return res.status(400).json({ erreur: 'Le nom de la société est obligatoire' });
    }

    const existant = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existant.rows.length > 0) {
      return res.status(409).json({ erreur: 'Cet email est déjà utilisé' });
    }

    if (role === 'livreur') {
      const zoneExiste = await client.query('SELECT code_zone FROM zones WHERE code_zone = $1', [code_zone]);
      if (zoneExiste.rows.length === 0) {
        return res.status(400).json({ erreur: 'Zone (gouvernorat) invalide' });
      }
    }

    const hash = await bcrypt.hash(mot_de_passe, 10);

    await client.query('BEGIN');

    const userResult = await client.query(
      `INSERT INTO users (nom, prenom, email, telephone, mot_de_passe, role)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, nom, prenom, email, telephone, role`,
      [nom, prenom, email, telephone, hash, role]
    );
    const nouvelUser = userResult.rows[0];

    if (role === 'livreur') {
      // Génère le code_livreur métier (ex: LIV-SF-001) via la fonction SQL dédiée
      const codeResult = await client.query('SELECT generer_code_livreur($1) AS code', [code_zone]);
      const codeLivreur = codeResult.rows[0].code;

      await client.query(
        `INSERT INTO livreurs (id, type_vehicule, immatriculation, code_zone, code_livreur, carte_grise, matricule_voiture)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          nouvelUser.id, type_vehicule || 'moto', immatriculation || null,
          code_zone, codeLivreur, carte_grise || null, matricule_voiture || null,
        ]
      );
      nouvelUser.code_livreur = codeLivreur;
      nouvelUser.code_zone = code_zone;
    } else if (role === 'client') {
      await client.query(`INSERT INTO clients (id) VALUES ($1)`, [nouvelUser.id]);
    } else if (role === 'societe') {
      // Auto-inscription : le compte est créé tout de suite (connexion possible),
      // mais reste en 'en_attente' tant qu'un admin ne l'a pas validé —
      // c'est ce statut que la route /societes/:id/valider fera passer à 'validee'.
      const societeResult = await client.query(
        `INSERT INTO societes (nom_societe, matricule_fiscal, contact_nom, contact_tel, email, adresse, code_zone, user_id, statut_validation)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'en_attente') RETURNING *`,
        [nom_societe, matricule_fiscal || null, `${nom} ${prenom}`, telephone || null, email, adresse || null, code_zone || null, nouvelUser.id]
      );
      nouvelUser.id_societe = societeResult.rows[0].id_societe;
      nouvelUser.statut_validation = 'en_attente';
      nouvelUser.nom_societe = nom_societe;
    }

    await client.query('COMMIT');

    const token = jwt.sign(
      {
        id: nouvelUser.id, role: nouvelUser.role, email: nouvelUser.email,
        ...(nouvelUser.id_societe ? { id_societe: nouvelUser.id_societe } : {}),
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({ token, user: nouvelUser });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Ce matricule fiscal est déjà enregistré' });
    }
    res.status(500).json({ erreur: "Erreur serveur lors de l'inscription" });
  } finally {
    client.release();
  }
}

/**
 * Mot de passe oublié : génère un code à 6 chiffres, valable 1h, envoyé par
 * email. Commun à tous les rôles (société côté web, livreur côté mobile).
 * Réponse volontairement générique (même si l'email n'existe pas) pour ne
 * pas révéler quels emails sont enregistrés dans le système.
 */
async function motDePasseOublie(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ erreur: 'Email requis' });
    }

    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userRes.rows.length > 0) {
      const user = userRes.rows[0];
      const code = Math.floor(100000 + Math.random() * 900000).toString(); // 6 chiffres
      const expiration = new Date(Date.now() + 60 * 60 * 1000); // 1h

      await pool.query(
        'UPDATE users SET token_reinitialisation = $1, token_expiration = $2 WHERE id = $3',
        [code, expiration, user.id]
      );

      emailService.envoyerCodeReinitialisation(user.email, user.nom, code);
    }

    // Toujours le même message, que l'email existe ou non
    res.json({ ok: true, message: 'Si cet email existe, un code de réinitialisation vient de lui être envoyé' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la demande de réinitialisation' });
  }
}

/**
 * Réinitialise le mot de passe à partir du code reçu par email.
 */
async function reinitialiserMotDePasse(req, res) {
  try {
    const { email, code, nouveau_mot_de_passe } = req.body;
    if (!email || !code || !nouveau_mot_de_passe) {
      return res.status(400).json({ erreur: 'Email, code et nouveau mot de passe requis' });
    }
    if (nouveau_mot_de_passe.length < 6) {
      return res.status(400).json({ erreur: 'Le nouveau mot de passe doit contenir au moins 6 caractères' });
    }

    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userRes.rows.length === 0) {
      return res.status(400).json({ erreur: 'Code invalide ou expiré' });
    }
    const user = userRes.rows[0];

    if (
      !user.token_reinitialisation ||
      user.token_reinitialisation !== code ||
      !user.token_expiration ||
      new Date(user.token_expiration) < new Date()
    ) {
      return res.status(400).json({ erreur: 'Code invalide ou expiré' });
    }

    const hache = await bcrypt.hash(nouveau_mot_de_passe, 10);
    await pool.query(
      'UPDATE users SET mot_de_passe = $1, token_reinitialisation = NULL, token_expiration = NULL, updated_at = NOW() WHERE id = $2',
      [hache, user.id]
    );

    res.json({ ok: true, message: 'Mot de passe réinitialisé avec succès' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la réinitialisation du mot de passe' });
  }
}

module.exports = { connexion, inscription, motDePasseOublie, reinitialiserMotDePasse };
