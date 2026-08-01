// Contrôleur Livreurs
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const affectationService = require('../services/affectation.service');

// Mettre à jour la position GPS du livreur (appelé très fréquemment depuis l'app mobile)
async function majPosition(req, res) {
  try {
    const livreurId = req.user.id; // déduit du token JWT
    const { lat, lng, vitesse } = req.body;

    await pool.query(
      `UPDATE livreurs
       SET position = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           derniere_maj_position = NOW()
       WHERE id = $3`,
      [lng, lat, livreurId]
    );

    // Historique pour la trace GPS
    await pool.query(
      `INSERT INTO historique_positions (livreur_id, position, vitesse)
       VALUES ($1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4)`,
      [livreurId, lng, lat, vitesse || null]
    );

    // Diffuser la nouvelle position en temps réel (à l'admin + au(x) client(s) concerné(s))
    const io = req.app.get('io');
    io.to('admins').emit('position_livreur', { livreur_id: livreurId, lat, lng });

    // Notifier les clients dont la livraison est en cours avec ce livreur
    const livraisonsActives = await pool.query(
      `SELECT client_id FROM livraisons
       WHERE livreur_id = $1 AND statut IN ('en_route', 'arrivee') AND client_id IS NOT NULL`,
      [livreurId]
    );
    livraisonsActives.rows.forEach((row) => {
      io.to(`client_${row.client_id}`).emit('position_livreur', { livreur_id: livreurId, lat, lng });
    });

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la mise à jour de la position' });
  }
}

// Changer son statut (disponible / pause / hors_ligne)
async function changerStatutLivreur(req, res) {
  try {
    const livreurId = req.user.id;
    const { statut } = req.body;

    const result = await pool.query(
      `UPDATE livreurs SET statut = $1 WHERE id = $2 RETURNING *`,
      [statut, livreurId]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du changement de statut' });
  }
}

async function maTournee(req, res) {
  try {
    const livreurId = req.user.id;
    const result = await pool.query(
      `SELECT *, ST_X(position_livraison::geometry) AS lng, ST_Y(position_livraison::geometry) AS lat
       FROM livraisons
       WHERE livreur_id = $1 AND statut IN ('affectee', 'en_preparation', 'en_route', 'arrivee')
       ORDER BY ordre_tournee ASC NULLS LAST, priorite DESC`,
      [livreurId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de la tournée' });
  }
}
// Historique des livraisons terminées du livreur connecté
async function monHistorique(req, res) {
  try {
    const livreurId = req.user.id;
    const result = await pool.query(
      `SELECT *, ST_X(position_livraison::geometry) AS lng, ST_Y(position_livraison::geometry) AS lat
       FROM livraisons
       WHERE livreur_id = $1 AND statut IN ('livree', 'annulee')
       ORDER BY date_livraison DESC NULLS LAST`,
      [livreurId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de la récupération de l'historique" });
  }
}

// Demander une réoptimisation manuelle de la tournée (normalement automatique aussi)
async function reoptimiserMaTournee(req, res) {
  try {
    const livreurId = req.user.id;
    const nouvelleTournee = await affectationService.reoptimiserTournee(livreurId);

    const io = req.app.get('io');
    io.to(`livreur_${livreurId}`).emit('tournee_reoptimisee', nouvelleTournee);

    res.json(nouvelleTournee);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la réoptimisation' });
  }
}

// Liste de tous les livreurs (pour l'admin)
async function listerLivreurs(req, res) {
  try {
    const result = await pool.query(
      `SELECT u.id, u.nom, u.prenom, u.telephone, u.email, l.type_vehicule, l.statut,
              l.note_moyenne, l.nombre_livraisons,
              l.code_livreur, l.code_zone, l.carte_grise, l.matricule_voiture,
              z.nom_gouvernorat,
              ST_X(l.position::geometry) AS lng, ST_Y(l.position::geometry) AS lat,
              liv.id AS livraison_id, liv.code_suivi, liv.nom_destinataire,
              liv.statut AS statut_livraison, liv.duree_estimee_min, liv.distance_estimee_km,
              ST_X(liv.position_livraison::geometry) AS destination_lng,
              ST_Y(liv.position_livraison::geometry) AS destination_lat
       FROM livreurs l
       JOIN users u ON l.id = u.id
       LEFT JOIN zones z ON l.code_zone = z.code_zone
       LEFT JOIN LATERAL (
         SELECT * FROM livraisons
         WHERE livraisons.livreur_id = l.id
           AND statut IN ('affectee', 'en_preparation', 'en_route', 'arrivee')
         ORDER BY date_affectation DESC NULLS LAST
         LIMIT 1
       ) liv ON true
       ORDER BY u.nom`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des livreurs' });
  }
}

// =====================================================
// ESPACE PROFIL DU LIVREUR (self-service, app mobile)
// =====================================================

// Voir ses propres infos (utilisateur + spécifiques livreur)
async function monProfilLivreur(req, res) {
  try {
    const result = await pool.query(
      `SELECT u.id, u.nom, u.prenom, u.email, u.telephone,
              l.type_vehicule, l.statut, l.code_livreur, l.code_zone,
              l.carte_grise, l.matricule_voiture, l.note_moyenne, l.nombre_livraisons,
              z.nom_gouvernorat
       FROM users u
       JOIN livreurs l ON l.id = u.id
       LEFT JOIN zones z ON l.code_zone = z.code_zone
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livreur introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du profil' });
  }
}

// Modifier ses propres informations (téléphone uniquement — pas la zone,
// qui passe par une demande de changement soumise à validation admin, voir
// demanderChangementZone ci-dessous ; ni le véhicule/immatriculation qui
// nécessitent une vérification physique).
async function modifierMonProfilLivreur(req, res) {
  try {
    const { telephone } = req.body;
    const result = await pool.query(
      `UPDATE users SET telephone = COALESCE($1, telephone), updated_at = NOW() WHERE id = $2
       RETURNING id, nom, prenom, email, telephone`,
      [telephone, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la mise à jour du profil' });
  }
}

// Changer son mot de passe (ancien mot de passe requis pour confirmer)
async function changerMonMotDePasse(req, res) {
  try {
    const { ancien_mot_de_passe, nouveau_mot_de_passe } = req.body;
    if (!ancien_mot_de_passe || !nouveau_mot_de_passe) {
      return res.status(400).json({ erreur: 'Ancien et nouveau mot de passe requis' });
    }
    if (nouveau_mot_de_passe.length < 6) {
      return res.status(400).json({ erreur: 'Le nouveau mot de passe doit contenir au moins 6 caractères' });
    }

    const userRes = await pool.query('SELECT mot_de_passe FROM users WHERE id = $1', [req.user.id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable' });
    }

    const valide = await bcrypt.compare(ancien_mot_de_passe, userRes.rows[0].mot_de_passe);
    if (!valide) {
      return res.status(401).json({ erreur: "L'ancien mot de passe est incorrect" });
    }

    const hache = await bcrypt.hash(nouveau_mot_de_passe, 10);
    await pool.query('UPDATE users SET mot_de_passe = $1, updated_at = NOW() WHERE id = $2', [hache, req.user.id]);

    res.json({ ok: true, message: 'Mot de passe mis à jour' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du changement de mot de passe' });
  }
}

// Demander un changement de zone (gouvernorat) — reste en_attente jusqu'à validation admin
async function demanderChangementZone(req, res) {
  try {
    const { nouvelle_zone } = req.body;
    if (!nouvelle_zone) {
      return res.status(400).json({ erreur: 'La nouvelle zone est requise' });
    }

    const enAttente = await pool.query(
      `SELECT id FROM demandes_changement_zone WHERE livreur_id = $1 AND statut = 'en_attente'`,
      [req.user.id]
    );
    if (enAttente.rows.length > 0) {
      return res.status(409).json({ erreur: 'Vous avez déjà une demande de changement de zone en attente' });
    }

    const livreurActuel = await pool.query('SELECT code_zone FROM livreurs WHERE id = $1', [req.user.id]);

    const result = await pool.query(
      `INSERT INTO demandes_changement_zone (livreur_id, ancienne_zone, nouvelle_zone_demandee)
       VALUES ($1, $2, $3) RETURNING *`,
      [req.user.id, livreurActuel.rows[0]?.code_zone || null, nouvelle_zone]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la demande de changement de zone' });
  }
}

// Voir ses propres demandes de changement de zone (historique + statut)
async function mesDemandesZone(req, res) {
  try {
    const result = await pool.query(
      `SELECT * FROM demandes_changement_zone WHERE livreur_id = $1 ORDER BY date_creation DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de vos demandes' });
  }
}

// =====================================================
// ADMIN : validation des demandes de changement de zone
// =====================================================

async function listerDemandesZoneEnAttente(req, res) {
  try {
    const result = await pool.query(
      `SELECT d.*, u.nom, u.prenom, u.telephone
       FROM demandes_changement_zone d
       JOIN users u ON u.id = d.livreur_id
       WHERE d.statut = 'en_attente'
       ORDER BY d.date_creation ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des demandes de zone' });
  }
}

// Valider une demande : LE SYSTÈME applique lui-même le changement de zone
// sur le livreur (pas besoin de repasser à la main dans sa fiche).
async function validerDemandeZone(req, res) {
  try {
    const { id } = req.params;
    const demandeRes = await pool.query('SELECT * FROM demandes_changement_zone WHERE id = $1', [id]);
    if (demandeRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Demande introuvable' });
    }
    const demande = demandeRes.rows[0];

    await pool.query('UPDATE livreurs SET code_zone = $1 WHERE id = $2', [demande.nouvelle_zone_demandee, demande.livreur_id]);
    const result = await pool.query(
      `UPDATE demandes_changement_zone SET statut = 'validee', date_traitement = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );

    const io = req.app.get('io');
    io.to(`livreur_${demande.livreur_id}`).emit('demande_zone_traitee', result.rows[0]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la validation de la demande' });
  }
}

async function refuserDemandeZone(req, res) {
  try {
    const { id } = req.params;
    const { motif } = req.body;
    const result = await pool.query(
      `UPDATE demandes_changement_zone SET statut = 'refusee', motif_refus = $1, date_traitement = NOW()
       WHERE id = $2 RETURNING *`,
      [motif || null, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Demande introuvable' });
    }

    const io = req.app.get('io');
    io.to(`livreur_${result.rows[0].livreur_id}`).emit('demande_zone_traitee', result.rows[0]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du refus de la demande' });
  }
}

// =====================================================
// ADMIN : fiche détail d'un livreur (infos + stats + historique + position)
// =====================================================
async function detailLivreur(req, res) {
  try {
    const { id } = req.params;

    const infosRes = await pool.query(
      `SELECT u.id, u.nom, u.prenom, u.telephone, u.email,
              l.type_vehicule, l.statut, l.note_moyenne, l.nombre_livraisons,
              l.code_livreur, l.code_zone, l.carte_grise, l.matricule_voiture,
              z.nom_gouvernorat,
              ST_X(l.position::geometry) AS lng, ST_Y(l.position::geometry) AS lat,
              l.derniere_maj_position
       FROM livreurs l
       JOIN users u ON l.id = u.id
       LEFT JOIN zones z ON l.code_zone = z.code_zone
       WHERE l.id = $1`,
      [id]
    );
    if (infosRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livreur introuvable' });
    }

    const statsRes = await pool.query(
      `SELECT
         COUNT(*) AS total_livraisons,
         COUNT(*) FILTER (WHERE statut NOT IN ('livree', 'annulee', 'echec_livraison')) AS en_cours,
         COUNT(*) FILTER (WHERE statut = 'livree') AS livrees,
         COUNT(*) FILTER (WHERE statut IN ('annulee', 'echec_livraison')) AS echouees
       FROM livraisons WHERE livreur_id = $1`,
      [id]
    );
    const stats = statsRes.rows[0];
    const total = parseInt(stats.total_livraisons) || 0;
    const tauxReussite = total > 0 ? Math.round((parseInt(stats.livrees) / total) * 100) : null;

    const historiqueRes = await pool.query(
      `SELECT id, code_suivi, nom_destinataire, statut, date_creation, date_livraison, prix
       FROM livraisons WHERE livreur_id = $1
       ORDER BY date_creation DESC LIMIT 10`,
      [id]
    );

    res.json({
      ...infosRes.rows[0],
      statistiques: { ...stats, taux_reussite: tauxReussite },
      dernieres_missions: historiqueRes.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du détail du livreur' });
  }
}

// Activer/désactiver un compte livreur (Admin)
async function basculerActivationLivreur(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE livreurs SET statut = CASE WHEN statut = 'hors_ligne' THEN 'disponible' ELSE 'hors_ligne' END
       WHERE id = $1 RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livreur introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors du changement d'activation" });
  }
}

// Changer directement la zone d'un livreur (Admin, sans passer par une demande)
async function changerZoneLivreur(req, res) {
  try {
    const { id } = req.params;
    const { code_zone } = req.body;
    if (!code_zone) {
      return res.status(400).json({ erreur: 'code_zone requis' });
    }
    const result = await pool.query('UPDATE livreurs SET code_zone = $1 WHERE id = $2 RETURNING *', [code_zone, id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livreur introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du changement de zone' });
  }
}

module.exports = {
  majPosition,
  changerStatutLivreur,
  maTournee,
  monHistorique,
  reoptimiserMaTournee,
  listerLivreurs,
  monProfilLivreur,
  modifierMonProfilLivreur,
  changerMonMotDePasse,
  demanderChangementZone,
  mesDemandesZone,
  listerDemandesZoneEnAttente,
  validerDemandeZone,
  refuserDemandeZone,
  detailLivreur,
  basculerActivationLivreur,
  changerZoneLivreur,
};
