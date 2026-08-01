// =====================================================
// Contrôleur Analytics : vision globale pour l'admin (revenus, volumes,
// performance), carte de chaleur des zones les plus demandées, et
// prévision de charge simple (moyenne mobile) pour anticiper la demande.
// =====================================================
const pool = require('../config/db');

/**
 * Dashboard analytics global : revenus par mois (6 derniers mois), volumes
 * par zone, top sociétés par volume, taux de réussite global, temps moyen
 * de livraison (en minutes, entre la création et la livraison effective).
 */
async function dashboardGlobal(req, res) {
  try {
    const revenusParMois = await pool.query(
      `SELECT TO_CHAR(date_creation, 'YYYY-MM') AS mois,
              COUNT(*) AS nombre_colis,
              COALESCE(SUM(prix), 0) AS montant_total
       FROM livraisons
       WHERE date_creation >= NOW() - INTERVAL '6 months'
       GROUP BY TO_CHAR(date_creation, 'YYYY-MM')
       ORDER BY mois ASC`
    );

    const volumesParZone = await pool.query(
      `SELECT z.code_zone, z.nom_gouvernorat, COUNT(l.id) AS nombre_colis
       FROM zones z
       LEFT JOIN livraisons l ON l.code_zone_destination = z.code_zone
       GROUP BY z.code_zone, z.nom_gouvernorat
       ORDER BY nombre_colis DESC`
    );

    const topSocietes = await pool.query(
      `SELECT s.id_societe, s.nom_societe, COUNT(l.id) AS nombre_colis, COALESCE(SUM(l.prix), 0) AS montant_total
       FROM societes s
       JOIN livraisons l ON l.societe_id = s.id_societe
       GROUP BY s.id_societe, s.nom_societe
       ORDER BY nombre_colis DESC
       LIMIT 10`
    );

    const performanceGlobale = await pool.query(
      `SELECT
         COUNT(*) AS total_livraisons,
         COUNT(*) FILTER (WHERE statut = 'livree') AS livrees,
         COUNT(*) FILTER (WHERE statut IN ('annulee', 'echec_livraison')) AS echouees,
         COALESCE(SUM(prix), 0) AS revenu_total,
         AVG(EXTRACT(EPOCH FROM (date_livraison - date_creation)) / 60) FILTER (WHERE statut = 'livree' AND date_livraison IS NOT NULL) AS temps_moyen_minutes
       FROM livraisons`
    );

    const stats = performanceGlobale.rows[0];
    const total = parseInt(stats.total_livraisons) || 0;
    const tauxReussite = total > 0 ? Math.round((parseInt(stats.livrees) / total) * 100) : null;

    res.json({
      revenus_par_mois: revenusParMois.rows,
      volumes_par_zone: volumesParZone.rows,
      top_societes: topSocietes.rows,
      performance_globale: {
        ...stats,
        taux_reussite: tauxReussite,
        temps_moyen_minutes: stats.temps_moyen_minutes ? Math.round(stats.temps_moyen_minutes) : null,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du dashboard analytics' });
  }
}

/**
 * Carte de chaleur : nombre de colis par zone, avec les coordonnées du
 * centre de chaque gouvernorat (pour affichage sur une carte Leaflet).
 */
async function carteChaleurZones(req, res) {
  try {
    const result = await pool.query(
      `SELECT z.code_zone, z.nom_gouvernorat, z.lat, z.lng, COUNT(l.id) AS nombre_colis
       FROM zones z
       LEFT JOIN livraisons l ON l.code_zone_destination = z.code_zone
       WHERE z.lat IS NOT NULL AND z.lng IS NOT NULL
       GROUP BY z.code_zone, z.nom_gouvernorat, z.lat, z.lng
       ORDER BY nombre_colis DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du calcul de la carte de chaleur' });
  }
}

/**
 * Prévision de charge simple : moyenne mobile du nombre de colis/jour sur
 * les N derniers jours (défaut 14), utilisée pour projeter la charge
 * attendue pour les prochains jours. Volontairement simple (pas de vrai
 * modèle ML) — suffisant pour anticiper les pics et cohérent avec un
 * hébergement léger, sans dépendance supplémentaire.
 */
async function previsionCharge(req, res) {
  try {
    const joursHistorique = parseInt(req.query.jours) || 14;
    const joursPrevision = parseInt(req.query.prevision) || 7;

    const historique = await pool.query(
      `SELECT date_creation::date AS jour, COUNT(*) AS nombre_colis
       FROM livraisons
       WHERE date_creation >= CURRENT_DATE - ($1 || ' days')::interval
       GROUP BY date_creation::date
       ORDER BY jour ASC`,
      [joursHistorique]
    );

    const valeurs = historique.rows.map((r) => parseInt(r.nombre_colis));
    const moyenne = valeurs.length > 0 ? valeurs.reduce((a, b) => a + b, 0) / valeurs.length : 0;

    // Tendance simple : régression linéaire basique sur l'historique
    const n = valeurs.length;
    let pente = 0;
    if (n > 1) {
      const xMoyenne = (n - 1) / 2;
      const numerateur = valeurs.reduce((acc, y, x) => acc + (x - xMoyenne) * (y - moyenne), 0);
      const denominateur = valeurs.reduce((acc, _, x) => acc + Math.pow(x - xMoyenne, 2), 0);
      pente = denominateur !== 0 ? numerateur / denominateur : 0;
    }

    const prevision = [];
    for (let i = 1; i <= joursPrevision; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      const valeurPrevue = Math.max(0, Math.round(moyenne + pente * (n - 1 + i)));
      prevision.push({ jour: date.toISOString().substring(0, 10), colis_prevus: valeurPrevue });
    }

    res.json({ historique: historique.rows, moyenne_journaliere: Math.round(moyenne * 10) / 10, prevision });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du calcul de la prévision de charge' });
  }
}

module.exports = { dashboardGlobal, carteChaleurZones, previsionCharge };
