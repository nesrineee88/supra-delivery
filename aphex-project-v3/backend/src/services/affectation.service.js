// =====================================================
// Service d'affectation automatique des livreurs
// C'est le coeur "intelligent" du système Aphex
// =====================================================
const pool = require('../config/db');
const osrmService = require('./osrm.service');

/**
 * Trouve et affecte automatiquement le livreur disponible le plus proche
 * à une livraison donnée.
 *
 * @param {string} livraisonId - ID de la livraison à affecter
 * @returns {object} le livreur affecté + infos itinéraire, ou null si aucun livreur disponible
 */
async function affecterLivreurAutomatiquement(livraisonId) {
  // 1. Récupérer la livraison (+ zone de destination et catégorie de véhicule requise)
  const livraisonRes = await pool.query(
    `SELECT id, position_livraison, code_zone_destination, categorie_vehicule_requis,
            ST_X(position_livraison::geometry) AS lng,
            ST_Y(position_livraison::geometry) AS lat
     FROM livraisons WHERE id = $1`,
    [livraisonId]
  );

  if (livraisonRes.rows.length === 0) {
    throw new Error('Livraison introuvable');
  }
  const livraison = livraisonRes.rows[0];
  const categorie = livraison.categorie_vehicule_requis || 'moto_velo';

  // 2. Chercher les livreurs disponibles les plus proches, dont le véhicule est
  //    compatible avec la catégorie requise par le colis (ex: un colis "camionnette"
  //    n'est jamais affecté à un livreur moto/vélo — voir vehicules_compatibles() en SQL).
  //    RÈGLE MÉTIER : si la livraison a une zone de destination connue,
  //    on affecte EN PRIORITÉ un livreur de cette même zone (gouvernorat).
  //    Si aucun livreur n'est disponible dans la zone, on retombe sur
  //    la recherche globale (à vol d'oiseau), pour ne jamais bloquer
  //    une livraison faute de livreur "local".
  let livreursProches;
  let rechercheParZone = false;

  if (livraison.code_zone_destination) {
    const parZone = await pool.query(
      `SELECT * FROM trouver_livreurs_proches_zone_categorie(
          ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3, $4, 5
       )`,
      [livraison.lng, livraison.lat, livraison.code_zone_destination, categorie]
    );
    if (parZone.rows.length > 0) {
      livreursProches = parZone;
      rechercheParZone = true;
    }
  }

  if (!livreursProches) {
    // Repli : aucune zone renseignée OU aucun livreur compatible dans la zone
    livreursProches = await pool.query(
      `SELECT * FROM trouver_livreurs_proches_categorie(
          ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3, 5
       )`,
      [livraison.lng, livraison.lat, categorie]
    );
  }

  if (livreursProches.rows.length === 0) {
    return null; // aucun livreur disponible, ni dans la zone ni ailleurs
  }

  // 3. Parmi les candidats proches (à vol d'oiseau), calculer le VRAI temps de trajet
  //    avec OSRM (qui prend en compte les routes réelles), et choisir le meilleur.
  let meilleurLivreur = null;
  let meilleureDuree = Infinity;

  for (const candidat of livreursProches.rows) {
    const posLivreur = await pool.query(
      `SELECT ST_X(position::geometry) AS lng, ST_Y(position::geometry) AS lat
       FROM livreurs WHERE id = $1`,
      [candidat.livreur_id]
    );
    if (posLivreur.rows.length === 0) continue;

    const { lng: lngL, lat: latL } = posLivreur.rows[0];

    try {
      const itineraire = await osrmService.calculerItineraire(
        { lat: latL, lng: lngL },
        { lat: livraison.lat, lng: livraison.lng }
      );

      if (itineraire.duree_min < meilleureDuree) {
        meilleureDuree = itineraire.duree_min;
        meilleurLivreur = {
          livreur_id: candidat.livreur_id,
          distance_km: itineraire.distance_km,
          duree_min: itineraire.duree_min,
        };
      }
    } catch (err) {
      console.error(`Erreur OSRM pour livreur ${candidat.livreur_id} :`, err.message);
      // En cas d'échec OSRM, on garde la distance à vol d'oiseau comme repli
      if (!meilleurLivreur) {
        meilleurLivreur = {
          livreur_id: candidat.livreur_id,
          distance_km: candidat.distance_metres / 1000,
          duree_min: null,
        };
      }
    }
  }

  if (!meilleurLivreur) return null;

  // 4. Affecter le livreur trouvé à la livraison
  await pool.query(
    `UPDATE livraisons
     SET livreur_id = $1, statut = 'affectee', date_affectation = NOW(),
         distance_estimee_km = $2, duree_estimee_min = $3
     WHERE id = $4`,
    [meilleurLivreur.livreur_id, meilleurLivreur.distance_km, meilleurLivreur.duree_min, livraisonId]
  );

  await pool.query(
    `UPDATE livreurs SET statut = 'en_livraison' WHERE id = $1`,
    [meilleurLivreur.livreur_id]
  );

  return { ...meilleurLivreur, affecte_par_zone: rechercheParZone };
}

/**
 * Réoptimise la tournée d'un livreur : recalcule l'ordre de ses livraisons
 * en fonction de sa position actuelle ET des événements de trafic en temps réel
 * (embouteillages, routes fermées, accidents).
 *
 * Stratégie : pour chaque livraison restante, on calcule le temps de trajet réel
 * via OSRM (qui intègre déjà la congestion du réseau routier), puis on trie
 * du trajet le plus rapide au plus lent (algorithme "plus proche voisin").
 *
 * @param {string} livreurId
 */
async function reoptimiserTournee(livreurId) {
  // 1. Position actuelle du livreur
  const livreurRes = await pool.query(
    `SELECT ST_X(position::geometry) AS lng, ST_Y(position::geometry) AS lat
     FROM livreurs WHERE id = $1`,
    [livreurId]
  );
  if (livreurRes.rows.length === 0) throw new Error('Livreur introuvable');
  let positionActuelle = livreurRes.rows[0];

  // 2. Toutes les livraisons en cours de ce livreur (pas encore livrées)
  const livraisonsRes = await pool.query(
    `SELECT id, ST_X(position_livraison::geometry) AS lng,
            ST_Y(position_livraison::geometry) AS lat, priorite
     FROM livraisons
     WHERE livreur_id = $1 AND statut IN ('affectee', 'en_preparation', 'en_route')`,
    [livreurId]
  );
  const livraisons = livraisonsRes.rows;
  if (livraisons.length === 0) return [];

  // 3. Vérifier les événements de trafic actifs (embouteillages, accidents, routes fermées)
  const evenementsRes = await pool.query(
    `SELECT type, ST_X(position::geometry) AS lng, ST_Y(position::geometry) AS lat,
            rayon_metres, severite
     FROM evenements_trafic WHERE actif = TRUE`
  );
  const evenements = evenementsRes.rows;

  // 4. Pour chaque livraison restante, calculer le temps réel via OSRM
  //    puis appliquer une pénalité si elle est proche d'un événement de trafic
  const ordreFinal = [];
  let restantes = [...livraisons];

  while (restantes.length > 0) {
    let meilleure = null;
    let meilleurScore = Infinity;

    for (const liv of restantes) {
      let itineraire;
      try {
        itineraire = await osrmService.calculerItineraire(
          { lat: positionActuelle.lat, lng: positionActuelle.lng },
          { lat: liv.lat, lng: liv.lng }
        );
      } catch (err) {
        itineraire = { duree_min: 9999, distance_km: 9999 };
      }

      // Pénalité de trafic : si la destination est dans le rayon d'un événement actif
      let penalite = 0;
      for (const ev of evenements) {
        const distMetres = distanceHaversine(liv.lat, liv.lng, ev.lat, ev.lng);
        if (distMetres <= ev.rayon_metres) {
          penalite += ev.severite * 5; // +5 min par niveau de sévérité
        }
      }

      // Bonus de priorité : urgente passe devant
      const bonusPriorite = liv.priorite === 'urgente' ? -15
                            : liv.priorite === 'haute' ? -7
                            : 0;

      const score = itineraire.duree_min + penalite + bonusPriorite;

      if (score < meilleurScore) {
        meilleurScore = score;
        meilleure = { ...liv, itineraire, penalite };
      }
    }

    ordreFinal.push(meilleure);
    restantes = restantes.filter((l) => l.id !== meilleure.id);
    positionActuelle = { lat: meilleure.lat, lng: meilleure.lng };
  }

  // 5. Mettre à jour l'ordre de tournée + estimations en base
  for (let i = 0; i < ordreFinal.length; i++) {
    const liv = ordreFinal[i];
    await pool.query(
      `UPDATE livraisons
       SET ordre_tournee = $1, distance_estimee_km = $2, duree_estimee_min = $3
       WHERE id = $4`,
      [i + 1, liv.itineraire.distance_km, liv.itineraire.duree_min, liv.id]
    );
  }

  return ordreFinal.map((l, i) => ({
    livraison_id: l.id,
    ordre: i + 1,
    duree_estimee_min: l.itineraire.duree_min,
    penalite_trafic_min: l.penalite,
  }));
}

// Distance approximative entre deux points GPS (formule de Haversine), en mètres
function distanceHaversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

module.exports = {
  affecterLivreurAutomatiquement,
  reoptimiserTournee,
};
