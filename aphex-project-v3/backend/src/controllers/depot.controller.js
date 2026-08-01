// Contrôleur Dépôt : le colis est déjà pris en charge par le système dès sa
// création (affectation auto, comme toute livraison). Le dépôt sert désormais
// uniquement à la TRAÇABILITÉ PHYSIQUE et à l'ÉTIQUETAGE du colis quand il
// arrive réellement dans les locaux Supra Delivery — ce n'est plus une étape
// bloquante du circuit de livraison.
const pool = require('../config/db');
const factureService = require('../services/facture.service');

/**
 * Colis dont l'étiquette n'a pas encore été imprimée / dont le passage
 * physique au dépôt n'a pas encore été enregistré. C'est l'écran de travail
 * de l'agent dépôt : à l'arrivée du colis, il scanne/saisit le code pour
 * imprimer l'étiquette et tracer le passage — la livraison, elle, est déjà
 * en cours de traitement côté système (affectation déjà faite).
 */
async function listerColisEnAttenteDepot(req, res) {
  try {
    const result = await pool.query(
      `SELECT l.*, s.nom_societe
       FROM livraisons l
       LEFT JOIN societes s ON l.societe_id = s.id_societe
       WHERE l.statut_depot = 'annonce'
       ORDER BY l.date_creation ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des colis en attente d\'étiquetage' });
  }
}

/**
 * Passage physique d'un colis au dépôt : scan du code-barres ou saisie
 * manuelle du code_suivi par l'agent. Marque le colis comme passé au dépôt
 * (traçabilité) et renvoie directement l'aperçu de l'étiquette à imprimer.
 * N'a AUCUN effet sur l'affectation à un livreur (déjà faite à la création).
 */
async function recevoirColis(req, res) {
  try {
    const { code_suivi } = req.body;
    if (!code_suivi) {
      return res.status(400).json({ erreur: 'Code du colis requis' });
    }

    const livraisonRes = await pool.query('SELECT * FROM livraisons WHERE code_suivi = $1', [code_suivi]);
    if (livraisonRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Aucun colis trouvé avec ce code' });
    }
    const livraison = livraisonRes.rows[0];

    if (livraison.statut_depot === 'recu_au_depot' || livraison.statut_depot === 'sorti_pour_livraison') {
      return res.status(409).json({ erreur: 'Ce colis a déjà été enregistré comme passé au dépôt' });
    }

    const result = await pool.query(
      `UPDATE livraisons
       SET statut_depot = 'recu_au_depot', date_reception_depot = NOW()
       WHERE id = $1 RETURNING *`,
      [livraison.id]
    );

    await pool.query(
      `INSERT INTO historique_statuts_livraison (livraison_id, ancien_statut, nouveau_statut, commentaire)
       VALUES ($1, $2, $3, $4)`,
      [livraison.id, livraison.statut, livraison.statut, 'Colis physiquement passé au dépôt Supra Delivery — étiquette imprimée']
    );

    const colisMisAJour = result.rows[0];

    // Renvoie directement l'aperçu de l'étiquette pour impression immédiate
    let etiquette = null;
    try {
      etiquette = await factureService.genererApercuEtiquette(colisMisAJour.id);
    } catch (errEtiquette) {
      console.error('Erreur génération étiquette au dépôt :', errEtiquette);
    }

    res.json({ ...colisMisAJour, etiquette });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de l\'enregistrement du passage au dépôt' });
  }
}

/**
 * Recherche rapide d'un colis par son code (utilisé pour l'auto-remplissage
 * du formulaire de création de livraison côté web-admin, ou pour la
 * validation de réception au dépôt).
 */
async function rechercherParCode(req, res) {
  try {
    const { code } = req.params;
    const result = await pool.query(
      `SELECT l.*, s.nom_societe
       FROM livraisons l
       LEFT JOIN societes s ON l.societe_id = s.id_societe
       WHERE l.code_suivi = $1`,
      [code]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Aucun colis trouvé avec ce code' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la recherche du colis' });
  }
}

/**
 * Dashboard dépôt : total de colis à livrer du jour, toutes sociétés
 * confondues, + répartition par société (utilise la vue SQL dédiée).
 */
async function dashboardDuJour(req, res) {
  try {
    const parSociete = await pool.query('SELECT * FROM vue_colis_du_jour_par_societe ORDER BY nom_societe');

    const totaux = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE date_creation::date = CURRENT_DATE) AS total_colis_jour,
         COUNT(*) FILTER (WHERE date_creation::date = CURRENT_DATE AND statut NOT IN ('livree', 'annulee')) AS a_livrer_aujourdhui,
         COUNT(*) FILTER (WHERE date_creation::date = CURRENT_DATE AND statut = 'livree') AS livres_aujourdhui,
         COUNT(*) FILTER (WHERE statut_depot = 'annonce') AS en_attente_depot,
         COALESCE(SUM(prix) FILTER (WHERE date_creation::date = CURRENT_DATE), 0) AS montant_total_jour,
         COALESCE(SUM(prix), 0) AS montant_total_general
       FROM livraisons`
    );

    res.json({
      totaux: totaux.rows[0],
      par_societe: parSociete.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du dashboard dépôt' });
  }
}

/**
 * Montant total des livraisons par jour, sur les N derniers jours (défaut 14)
 * — utilisé pour le graphique d'évolution du dépôt.
 */
async function montantParJour(req, res) {
  try {
    const jours = parseInt(req.query.jours) || 14;
    const result = await pool.query(
      `SELECT date_creation::date AS jour, COUNT(*) AS nombre_colis, COALESCE(SUM(prix), 0) AS montant_total
       FROM livraisons
       WHERE date_creation >= CURRENT_DATE - ($1 || ' days')::interval
       GROUP BY date_creation::date
       ORDER BY jour ASC`,
      [jours]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du calcul du montant par jour' });
  }
}

module.exports = {
  listerColisEnAttenteDepot,
  recevoirColis,
  rechercherParCode,
  dashboardDuJour,
  montantParJour,
};
