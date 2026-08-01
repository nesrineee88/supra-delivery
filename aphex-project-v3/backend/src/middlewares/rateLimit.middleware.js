// =====================================================
// Rate limiting : protège l'API contre les abus (bots, scripts, attaques
// par force brute sur les mots de passe) en limitant le nombre de requêtes
// qu'une même IP peut faire dans une fenêtre de temps donnée.
// =====================================================
const rateLimit = require('express-rate-limit');

// Limiteur global : s'applique à toute l'API. Généreux, sert surtout à
// éviter qu'un script buggé ou un bot ne sature le serveur.
const limiteurGlobal = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // 300 requêtes par IP / 15 min
  standardHeaders: true, // renvoie les headers RateLimit-* standards
  legacyHeaders: false,
  message: { erreur: 'Trop de requêtes envoyées, merci de réessayer dans quelques minutes' },
});

// Limiteur strict : réservé aux routes sensibles (connexion, inscription,
// mot de passe oublié) pour ralentir une éventuelle attaque par force brute
// visant à deviner un mot de passe ou spammer des comptes.
const limiteurAuth = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 tentatives par IP / 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: { erreur: 'Trop de tentatives, merci de réessayer dans quelques minutes' },
  skipSuccessfulRequests: true, // une connexion réussie ne compte pas dans la limite
});

module.exports = { limiteurGlobal, limiteurAuth };
