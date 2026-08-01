// Middleware de vérification du token JWT + contrôle des rôles
const jwt = require('jsonwebtoken');
require('dotenv').config();

function authentifier(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ erreur: 'Token manquant' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, role, email }
    next();
  } catch (err) {
    return res.status(401).json({ erreur: 'Token invalide ou expiré' });
  }
}

function autoriserRoles(...rolesAutorises) {
  return (req, res, next) => {
    if (!req.user || !rolesAutorises.includes(req.user.role)) {
      return res.status(403).json({ erreur: 'Accès refusé pour ce rôle' });
    }
    next();
  };
}

// À utiliser APRÈS autoriserRoles('societe') sur les routes de l'espace société
// (créer un colis, modifier son profil...) : bloque tant que l'admin n'a pas
// validé le dossier, même si le compte utilisateur/mot de passe est valide.
function exigerSocieteValidee(req, res, next) {
  if (!req.user || !req.user.id_societe) {
    return res.status(403).json({ erreur: 'Aucune société associée à ce compte' });
  }
  const pool = require('../config/db');
  pool.query('SELECT statut_validation FROM societes WHERE id_societe = $1', [req.user.id_societe])
    .then((result) => {
      if (result.rows.length === 0) {
        return res.status(404).json({ erreur: 'Société introuvable' });
      }
      const statut = result.rows[0].statut_validation;
      if (statut !== 'validee') {
        return res.status(403).json({
          erreur: statut === 'en_attente'
            ? 'Votre compte société est en attente de validation par un administrateur'
            : 'Votre compte société a été refusé',
        });
      }
      next();
    })
    .catch(next);
}

module.exports = { authentifier, autoriserRoles, exigerSocieteValidee };
