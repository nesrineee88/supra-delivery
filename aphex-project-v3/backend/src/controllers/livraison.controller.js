// Contrôleur Livraisons
const pool = require('../config/db');
const affectationService = require('../services/affectation.service');
const emailService = require('../services/email.service');
const factureService = require('../services/facture.service');
const { v4: uuidv4 } = require('uuid');


// Génère un code de suivi du type APX-2026-00123
function genererCodeSuivi() {
  const annee = new Date().getFullYear();
  const suffixe = Math.floor(Math.random() * 90000) + 10000;
  return `APX-${annee}-${suffixe}`;
}

// Grille de prix suggérés par catégorie de véhicule requise (en DT).
// Sert de valeur par défaut si la société/l'admin ne précise pas de prix ;
// reste modifiable manuellement dans tous les cas.
const PRIX_SUGGERE_PAR_CATEGORIE = {
  moto_velo: 7,     // colis léger, documents, <5kg
  voiture: 15,       // colis moyen, 5-20kg
  camionnette: 40,  // gros volume / palettes, >20kg
};

function calculerPrixSuggere(categorie) {
  return PRIX_SUGGERE_PAR_CATEGORIE[categorie] ?? PRIX_SUGGERE_PAR_CATEGORIE.moto_velo;
}

// GET /livraisons/prix-suggere?categorie=voiture
async function obtenirPrixSuggere(req, res) {
  const { categorie } = req.query;
  res.json({
    categorie: categorie || 'moto_velo',
    prix_suggere: calculerPrixSuggere(categorie),
    grille: PRIX_SUGGERE_PAR_CATEGORIE,
  });
}

/**
 * Cœur de la création d'une livraison/colis, indépendant de req/res pour être
 * appelable aussi bien depuis l'admin (creerLivraison) que depuis l'espace
 * société en libre-service (societe.controller.js -> creerLivraisonSociete).
 * `io` (socket.io) est optionnel (peut être null si appelé hors contexte HTTP).
 */
async function creerLivraisonInterne(donnees, io) {
  const {
    nom_destinataire, telephone_destinataire, email_destinataire,
    adresse_livraison, lat, lng, priorite,
    depart_lat, depart_lng, affectation_auto,
    societe_id, prix, code_zone_destination, date_livraison_prevue,
    categorie_vehicule_requis, creneau_horaire, colis_fragile, colis_refrigere,
  } = donnees;

  if (!nom_destinataire || !telephone_destinataire || !adresse_livraison || !lat || !lng) {
    const erreur = new Error('Champs obligatoires manquants');
    erreur.statusCode = 400;
    throw erreur;
  }

  const categorie = categorie_vehicule_requis || 'moto_velo';
  // Si aucun prix n'est fourni, on applique le prix suggéré selon la catégorie
  // de véhicule (moto/vélo, voiture, camionnette) plutôt que 0 par défaut.
  const prixFinal = (prix !== undefined && prix !== null && prix !== '') ? prix : calculerPrixSuggere(categorie);

  const codeSuivi = genererCodeSuivi();

  const result = await pool.query(
    `INSERT INTO livraisons
      (id, code_suivi, nom_destinataire, telephone_destinataire, email_destinataire,
       adresse_livraison, position_livraison, position_depart, priorite,
       societe_id, prix, code_zone_destination, date_livraison_prevue,
       categorie_vehicule_requis, creneau_horaire, colis_fragile, colis_refrigere)
     VALUES ($1, $2, $3, $4, $5, $6,
             ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography,
             ST_SetSRID(ST_MakePoint($9, $10), 4326)::geography,
             $11, $12, $13, $14, $15, $16, $17, $18, $19)
     RETURNING *`,
    [
      uuidv4(), codeSuivi, nom_destinataire, telephone_destinataire, email_destinataire || null,
      adresse_livraison, lng, lat,
      depart_lng || lng, depart_lat || lat,
      priorite || 'normale',
      societe_id || null, prixFinal, code_zone_destination || null,
      date_livraison_prevue || null,
      categorie, creneau_horaire || null, !!colis_fragile, !!colis_refrigere,
    ]
  );

  const livraison = result.rows[0];

  // Historique : trace la création dans la timeline du colis
  await pool.query(
    `INSERT INTO historique_statuts_livraison (livraison_id, ancien_statut, nouveau_statut, commentaire)
     VALUES ($1, NULL, $2, $3)`,
    [livraison.id, livraison.statut, 'Colis créé dans le système']
  );

  // Génère automatiquement la facture (numéro + code-barres + PDF)
  try {
    const facture = await factureService.genererFacture(livraison.id);
    livraison.facture = facture;
  } catch (errFacture) {
    console.error('Erreur génération facture :', errFacture);
    livraison._info_facture = 'La facture n\'a pas pu être générée automatiquement';
  }

  // Envoi automatique du code de suivi par email (si fourni)
  emailService.envoyerCodeSuivi(
    livraison.email_destinataire,
    livraison.nom_destinataire,
    livraison.code_suivi
  );

  // Affectation automatique si demandée : dès la création, que ce soit par
  // l'admin ou par une société via son espace self-service (le système
  // prend en charge la livraison immédiatement — le dépôt sert ensuite
  // uniquement à l'étiquetage/traçabilité physique du colis, il ne bloque
  // plus l'affectation d'un livreur, voir depot.controller.js).
  if (affectation_auto) {
    const affectation = await affectationService.affecterLivreurAutomatiquement(livraison.id);
    if (affectation) {
      livraison.livreur_id = affectation.livreur_id;
      livraison.distance_estimee_km = affectation.distance_km;
      livraison.duree_estimee_min = affectation.duree_min;
      livraison.affecte_par_zone = affectation.affecte_par_zone;

      if (io) io.to(`livreur_${affectation.livreur_id}`).emit('nouvelle_mission', livraison);
    } else {
      livraison._info = 'Aucun livreur disponible trouvé pour le moment';
    }
  }

  return livraison;
}

// Créer une nouvelle livraison / colis (Admin, agent dépôt)
async function creerLivraison(req, res) {
  try {
    const livraison = await creerLivraisonInterne(req.body, req.app.get('io'));
    res.status(201).json(livraison);
  } catch (err) {
    if (err.statusCode === 400) {
      return res.status(400).json({ erreur: err.message });
    }
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la création de la livraison' });
  }
}

// Affecter manuellement un livreur (Admin)
async function affecterManuellement(req, res) {
  try {
    const { id } = req.params;
    const { livreur_id } = req.body;

    const result = await pool.query(
      `UPDATE livraisons SET livreur_id = $1, statut = 'affectee', date_affectation = NOW()
       WHERE id = $2 RETURNING *`,
      [livreur_id, id]
    );

    await pool.query(`UPDATE livreurs SET statut = 'en_livraison' WHERE id = $1`, [livreur_id]);

    const io = req.app.get('io');
    io.to(`livreur_${livreur_id}`).emit('nouvelle_mission', result.rows[0]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de l'affectation" });
  }
}

// Déclencher l'affectation automatique pour une livraison existante
async function affecterAutomatiquement(req, res) {
  try {
    const { id } = req.params;
    const affectation = await affectationService.affecterLivreurAutomatiquement(id);

    if (!affectation) {
      return res.status(404).json({ erreur: 'Aucun livreur disponible trouvé' });
    }

    const io = req.app.get('io');
    io.to(`livreur_${affectation.livreur_id}`).emit('nouvelle_mission', { livraison_id: id, ...affectation });

    res.json(affectation);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de l'affectation automatique" });
  }
}

// Liste des livraisons (avec filtres optionnels)
async function listerLivraisons(req, res) {
  try {
    const { statut, livreur_id, societe_id } = req.query;
    let query = 'SELECT * FROM livraisons WHERE 1=1';
    const params = [];

    if (statut) {
      params.push(statut);
      query += ` AND statut = $${params.length}`;
    }
    if (livreur_id) {
      params.push(livreur_id);
      query += ` AND livreur_id = $${params.length}`;
    }
    if (societe_id) {
      params.push(societe_id);
      query += ` AND societe_id = $${params.length}`;
    }
    query += ' ORDER BY date_creation DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des livraisons' });
  }
}

// Timeline complète des changements de statut d'un colis (traçabilité)
async function historiqueStatutsLivraison(req, res) {
  try {
    const { id } = req.params;

    // Sécurité : une société ne doit voir la timeline que de SES PROPRES colis
    if (req.user.role === 'societe') {
      const proprietaire = await pool.query('SELECT societe_id FROM livraisons WHERE id = $1', [id]);
      if (proprietaire.rows.length === 0) {
        return res.status(404).json({ erreur: 'Livraison introuvable' });
      }
      if (proprietaire.rows[0].societe_id !== req.user.id_societe) {
        return res.status(403).json({ erreur: 'Accès refusé à cette livraison' });
      }
    }

    const result = await pool.query(
      `SELECT * FROM historique_statuts_livraison WHERE livraison_id = $1 ORDER BY date_changement ASC`,
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de la récupération de l'historique du colis" });
  }
}

// Détail d'une livraison par code de suivi (pour le client, sans authentification)
async function suivreLivraison(req, res) {
  try {
    const { code } = req.params;
    const result = await pool.query(
      `SELECT l.*, ST_X(l.position_livraison::geometry) AS lng, ST_Y(l.position_livraison::geometry) AS lat,
              u.nom AS livreur_nom, u.prenom AS livreur_prenom, u.telephone AS livreur_telephone,
              ST_X(lv.position::geometry) AS livreur_lng, ST_Y(lv.position::geometry) AS livreur_lat
       FROM livraisons l
       LEFT JOIN livreurs lv ON l.livreur_id = lv.id
       LEFT JOIN users u ON lv.id = u.id
       WHERE l.code_suivi = $1`,
      [code]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livraison introuvable' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du suivi de la livraison' });
  }
}

// Changer le statut d'une livraison (le livreur démarre, arrive, etc.)
async function changerStatut(req, res) {
  try {
    const { id } = req.params;
    const { statut } = req.body;

    const ancienRes = await pool.query('SELECT statut FROM livraisons WHERE id = $1', [id]);
    if (ancienRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livraison introuvable' });
    }
    const ancienStatut = ancienRes.rows[0].statut;

    const colonneDate = {
      en_route: 'date_debut_livraison',
      livree: 'date_livraison',
    }[statut];

    let query = `UPDATE livraisons SET statut = $1`;
    if (colonneDate) query += `, ${colonneDate} = NOW()`;
    query += ` WHERE id = $2 RETURNING *`;

    const result = await pool.query(query, [statut, id]);
    const livraison = result.rows[0];

    // Historique : trace le changement dans la timeline du colis
    await pool.query(
      `INSERT INTO historique_statuts_livraison (livraison_id, ancien_statut, nouveau_statut)
       VALUES ($1, $2, $3)`,
      [id, ancienStatut, statut]
    );

    // Si livrée, libérer le livreur
    if (statut === 'livree' && livraison.livreur_id) {
      const enCours = await pool.query(
        `SELECT COUNT(*) FROM livraisons WHERE livreur_id = $1 AND statut NOT IN ('livree', 'annulee')`,
        [livraison.livreur_id]
      );
      if (parseInt(enCours.rows[0].count) === 0) {
        await pool.query(`UPDATE livreurs SET statut = 'disponible' WHERE id = $1`, [livraison.livreur_id]);
      }
      await pool.query(`UPDATE livreurs SET nombre_livraisons = nombre_livraisons + 1 WHERE id = $1`, [livraison.livreur_id]);
    }

    // Notification temps réel : tout le monde qui suit cette livraison (basé sur le code de suivi)
    const io = req.app.get('io');
    io.to(`suivi_${livraison.code_suivi}`).emit('maj_statut_livraison', livraison);

    res.json(livraison);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du changement de statut' });
  }
}

// Valider la livraison (QR code, OTP, signature, ou photo)
async function validerLivraison(req, res) {
  try {
    const { id } = req.params;
    const { methode_validation, preuve_validation } = req.body;

    const ancienRes = await pool.query('SELECT statut FROM livraisons WHERE id = $1', [id]);
    if (ancienRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livraison introuvable' });
    }
    const ancienStatut = ancienRes.rows[0].statut;

    const result = await pool.query(
      `UPDATE livraisons
       SET statut = 'livree', date_livraison = NOW(),
           methode_validation = $1, preuve_validation = $2
       WHERE id = $3 RETURNING *`,
      [methode_validation, preuve_validation, id]
    );

    const livraison = result.rows[0];

    await pool.query(
      `INSERT INTO historique_statuts_livraison (livraison_id, ancien_statut, nouveau_statut, commentaire)
       VALUES ($1, $2, 'livree', $3)`,
      [id, ancienStatut, `Validée via ${methode_validation}`]
    );

    if (livraison.livreur_id) {
      await pool.query(`UPDATE livreurs SET statut = 'disponible', nombre_livraisons = nombre_livraisons + 1 WHERE id = $1`, [livraison.livreur_id]);
    }

    const io = req.app.get('io');
    io.to(`suivi_${livraison.code_suivi}`).emit('livraison_effectuee', livraison);

    res.json(livraison);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la validation de la livraison' });
  }
}

/**
 * Livraison échouée (absent, adresse incorrecte, refusé...). Libère le
 * livreur et incrémente le compteur de tentatives. Ne planifie pas
 * automatiquement de retour : c'est l'étape suivante (replanifier) qui
 * s'en charge, à la demande de l'admin/agent dépôt.
 */
async function declarerEchec(req, res) {
  try {
    const { id } = req.params;
    const { motif } = req.body; // 'absent' | 'adresse_incorrecte' | 'refuse' | 'autre'

    const ancienRes = await pool.query('SELECT * FROM livraisons WHERE id = $1', [id]);
    if (ancienRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livraison introuvable' });
    }
    const ancienne = ancienRes.rows[0];

    const result = await pool.query(
      `UPDATE livraisons
       SET statut = 'echec_livraison', motif_echec = $1, nombre_tentatives = nombre_tentatives + 1
       WHERE id = $2 RETURNING *`,
      [motif || 'autre', id]
    );
    const livraison = result.rows[0];

    await pool.query(
      `INSERT INTO historique_statuts_livraison (livraison_id, ancien_statut, nouveau_statut, commentaire)
       VALUES ($1, $2, 'echec_livraison', $3)`,
      [id, ancienne.statut, `Échec de livraison — motif : ${motif || 'non précisé'}`]
    );

    // Libérer le livreur s'il n'a plus d'autre course en cours
    if (livraison.livreur_id) {
      const enCours = await pool.query(
        `SELECT COUNT(*) FROM livraisons WHERE livreur_id = $1 AND statut NOT IN ('livree', 'annulee', 'echec_livraison')`,
        [livraison.livreur_id]
      );
      if (parseInt(enCours.rows[0].count) === 0) {
        await pool.query(`UPDATE livreurs SET statut = 'disponible' WHERE id = $1`, [livraison.livreur_id]);
      }
    }

    const io = req.app.get('io');
    io.to(`suivi_${livraison.code_suivi}`).emit('maj_statut_livraison', livraison);

    res.json(livraison);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de la déclaration d'échec" });
  }
}

/**
 * Replanifie un retour pour un colis en échec : repasse par le circuit
 * normal d'affectation automatique (nouveau livreur, ou le même si dispo).
 * Si aucun livreur n'est disponible, reste en 'retour_planifie' en attendant.
 */
async function replanifierRetour(req, res) {
  try {
    const { id } = req.params;
    const ancienRes = await pool.query('SELECT * FROM livraisons WHERE id = $1', [id]);
    if (ancienRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livraison introuvable' });
    }
    const ancienne = ancienRes.rows[0];

    await pool.query(
      `UPDATE livraisons SET statut = 'retour_planifie', livreur_id = NULL WHERE id = $1`,
      [id]
    );
    await pool.query(
      `INSERT INTO historique_statuts_livraison (livraison_id, ancien_statut, nouveau_statut, commentaire)
       VALUES ($1, $2, 'retour_planifie', 'Nouvelle tentative de livraison planifiée')`,
      [id, ancienne.statut]
    );

    const affectation = await affectationService.affecterLivreurAutomatiquement(id);
    const resultat = await pool.query('SELECT * FROM livraisons WHERE id = $1', [id]);
    const livraison = resultat.rows[0];

    if (affectation) {
      const io = req.app.get('io');
      io.to(`livreur_${affectation.livreur_id}`).emit('nouvelle_mission', livraison);
    }

    res.json({ ...livraison, _info: affectation ? null : 'Aucun livreur disponible pour le moment, retour en attente' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la replanification du retour' });
  }
}

/**
 * Duplique une livraison existante (même destinataire/adresse/prix/catégorie)
 * pour un envoi récurrent — pratique pour une société qui livre régulièrement
 * le même client. Repart de zéro : nouveau code de suivi, statut initial,
 * date de création = maintenant.
 */
async function dupliquerLivraisonInterne(livraisonId, io, forcerSocieteId) {
  const origineRes = await pool.query(
    `SELECT *, ST_X(position_livraison::geometry) AS lng, ST_Y(position_livraison::geometry) AS lat,
            ST_X(position_depart::geometry) AS depart_lng, ST_Y(position_depart::geometry) AS depart_lat
     FROM livraisons WHERE id = $1`,
    [livraisonId]
  );
  if (origineRes.rows.length === 0) {
    const erreur = new Error('Livraison introuvable');
    erreur.statusCode = 404;
    throw erreur;
  }
  const o = origineRes.rows[0];

  // Si appelé depuis l'espace société, on force le societe_id (sécurité : impossible
  // de dupliquer le colis d'une autre société).
  if (forcerSocieteId && o.societe_id !== forcerSocieteId) {
    const erreur = new Error("Vous ne pouvez dupliquer que vos propres livraisons");
    erreur.statusCode = 403;
    throw erreur;
  }

  return creerLivraisonInterne({
    nom_destinataire: o.nom_destinataire,
    telephone_destinataire: o.telephone_destinataire,
    email_destinataire: o.email_destinataire,
    adresse_livraison: o.adresse_livraison,
    lat: o.lat,
    lng: o.lng,
    depart_lat: o.depart_lat,
    depart_lng: o.depart_lng,
    priorite: o.priorite,
    societe_id: o.societe_id,
    prix: o.prix,
    code_zone_destination: o.code_zone_destination,
    categorie_vehicule_requis: o.categorie_vehicule_requis,
    creneau_horaire: o.creneau_horaire,
    colis_fragile: o.colis_fragile,
    colis_refrigere: o.colis_refrigere,
    affectation_auto: false,
  }, io);
}

async function dupliquerLivraison(req, res) {
  try {
    const { id } = req.params;
    const livraison = await dupliquerLivraisonInterne(id, req.app.get('io'));
    res.status(201).json(livraison);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ erreur: err.message });
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la duplication de la livraison' });
  }
}

module.exports = {
  creerLivraison,
  creerLivraisonInterne,
  obtenirPrixSuggere,
  affecterManuellement,
  affecterAutomatiquement,
  listerLivraisons,
  suivreLivraison,
  changerStatut,
  validerLivraison,
  historiqueStatutsLivraison,
  declarerEchec,
  replanifierRetour,
  dupliquerLivraison,
  dupliquerLivraisonInterne,
};