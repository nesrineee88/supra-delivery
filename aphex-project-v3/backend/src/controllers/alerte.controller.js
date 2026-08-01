// =====================================================
// Contrôleur Alertes : détecte automatiquement les situations qui méritent
// l'attention de l'admin — colis bloqués depuis trop longtemps, livreurs
// inactifs alors qu'ils sont censés être disponibles. Calculé à la volée
// (pas de tâche planifiée ni de table dédiée) : reste simple à héberger.
// =====================================================
const pool = require('../config/db');

/**
 * Colis "bloqués" : toujours pas livrés/annulés après un certain nombre
 * d'heures depuis leur création (seuil configurable, défaut 24h).
 */
async function colisBloques(seuilHeures) {
  const result = await pool.query(
    `SELECT l.id, l.code_suivi, l.nom_destinataire, l.statut, l.date_creation, s.nom_societe,
            EXTRACT(EPOCH FROM (NOW() - l.date_creation)) / 3600 AS heures_ecoulees
     FROM livraisons l
     LEFT JOIN societes s ON l.societe_id = s.id_societe
     WHERE l.statut NOT IN ('livree', 'annulee')
       AND l.date_creation < NOW() - ($1 || ' hours')::interval
     ORDER BY l.date_creation ASC`,
    [seuilHeures]
  );
  return result.rows.map((r) => ({ ...r, heures_ecoulees: Math.round(r.heures_ecoulees) }));
}

/**
 * Livreurs "inactifs" : statut différent de 'hors_ligne' (donc censés être
 * disponibles ou en mission) mais dont la position GPS n'a pas été mise à
 * jour depuis un certain temps (seuil configurable, défaut 30 minutes) —
 * signe probable que l'app est fermée ou le téléphone éteint.
 */
async function livreursInactifs(seuilMinutes) {
  const result = await pool.query(
    `SELECT u.id, u.nom, u.prenom, u.telephone, l.statut, l.derniere_maj_position,
            EXTRACT(EPOCH FROM (NOW() - l.derniere_maj_position)) / 60 AS minutes_ecoulees
     FROM livreurs l
     JOIN users u ON u.id = l.id
     WHERE l.statut != 'hors_ligne'
       AND (l.derniere_maj_position IS NULL OR l.derniere_maj_position < NOW() - ($1 || ' minutes')::interval)
     ORDER BY l.derniere_maj_position ASC NULLS FIRST`,
    [seuilMinutes]
  );
  return result.rows.map((r) => ({
    ...r,
    minutes_ecoulees: r.minutes_ecoulees ? Math.round(r.minutes_ecoulees) : null,
  }));
}

// Vue d'ensemble des alertes (Admin) — regroupe les deux types
async function listerAlertes(req, res) {
  try {
    const seuilHeures = parseInt(req.query.heures) || 24;
    const seuilMinutes = parseInt(req.query.minutes) || 30;
    const [colis, livreurs] = await Promise.all([
      colisBloques(seuilHeures),
      livreursInactifs(seuilMinutes),
    ]);
    res.json({
      colis_bloques: colis,
      livreurs_inactifs: livreurs,
      total_alertes: colis.length + livreurs.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des alertes' });
  }
}

module.exports = { listerAlertes };
