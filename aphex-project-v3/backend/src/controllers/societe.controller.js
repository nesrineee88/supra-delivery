// Contrôleur Sociétés partenaires
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const pool = require('../config/db');
const livraisonController = require('./livraison.controller');
const emailService = require('../services/email.service');
const geocodingService = require('../services/geocoding.service');

// Lister toutes les sociétés partenaires
async function listerSocietes(req, res) {
  try {
    const result = await pool.query(
      `SELECT s.*,
              COUNT(l.id) FILTER (WHERE l.statut NOT IN ('livree', 'annulee')) AS colis_en_cours,
              COUNT(l.id) FILTER (WHERE l.statut = 'livree') AS colis_livres,
              COUNT(l.id) AS total_colis
       FROM societes s
       LEFT JOIN livraisons l ON l.societe_id = s.id_societe
       GROUP BY s.id_societe
       ORDER BY s.nom_societe`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des sociétés' });
  }
}

// Créer une nouvelle société partenaire
async function creerSociete(req, res) {
  try {
    const { nom_societe, matricule_fiscal, contact_nom, contact_tel, email, adresse, code_zone } = req.body;

    if (!nom_societe) {
      return res.status(400).json({ erreur: 'Le nom de la société est obligatoire' });
    }

    const result = await pool.query(
      `INSERT INTO societes (nom_societe, matricule_fiscal, contact_nom, contact_tel, email, adresse, code_zone)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [nom_societe, matricule_fiscal || null, contact_nom || null, contact_tel || null, email || null, adresse || null, code_zone || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Ce matricule fiscal est déjà enregistré' });
    }
    res.status(500).json({ erreur: 'Erreur lors de la création de la société' });
  }
}

// Détail d'une société
async function detailSociete(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM societes WHERE id_societe = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Société introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de la société' });
  }
}

/**
 * Historique des livraisons (colis) d'une société, avec filtres :
 *  - mois / année
 *  - statut (en_cours, livree, annulee)
 * C'est ce qui alimente l'écran "cliquer sur une société -> voir extrait"
 */
async function historiqueSociete(req, res) {
  try {
    const { id } = req.params;
    const { annee, mois, statut } = req.query;

    let query = `
      SELECT l.*, f.numero_facture, f.code_barre
      FROM livraisons l
      LEFT JOIN factures f ON f.livraison_id = l.id
      WHERE l.societe_id = $1
    `;
    const params = [id];

    if (annee) {
      params.push(annee);
      query += ` AND EXTRACT(YEAR FROM l.date_creation) = $${params.length}`;
    }
    if (mois) {
      params.push(mois);
      query += ` AND EXTRACT(MONTH FROM l.date_creation) = $${params.length}`;
    }
    if (statut === 'en_cours') {
      query += ` AND l.statut NOT IN ('livree', 'annulee')`;
    } else if (statut === 'livree' || statut === 'annulee') {
      params.push(statut);
      query += ` AND l.statut = $${params.length}`;
    }

    query += ' ORDER BY l.date_creation DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de la récupération de l'historique" });
  }
}

/**
 * Export PDF de l'historique d'une société (mêmes filtres que historiqueSociete)
 */
async function exporterHistoriquePdf(req, res) {
  try {
    const { id } = req.params;
    const { annee, mois, statut } = req.query;

    const societeRes = await pool.query('SELECT * FROM societes WHERE id_societe = $1', [id]);
    if (societeRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Société introuvable' });
    }
    const societe = societeRes.rows[0];

    let query = `SELECT * FROM livraisons WHERE societe_id = $1`;
    const params = [id];
    if (annee) {
      params.push(annee);
      query += ` AND EXTRACT(YEAR FROM date_creation) = $${params.length}`;
    }
    if (mois) {
      params.push(mois);
      query += ` AND EXTRACT(MONTH FROM date_creation) = $${params.length}`;
    }
    if (statut === 'en_cours') {
      query += ` AND statut NOT IN ('livree', 'annulee')`;
    } else if (statut === 'livree' || statut === 'annulee') {
      params.push(statut);
      query += ` AND statut = $${params.length}`;
    }
    query += ' ORDER BY date_creation DESC';

    const livraisons = (await pool.query(query, params)).rows;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="historique_${societe.nom_societe.replace(/\s+/g, '_')}.pdf"`);

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    doc.pipe(res);

    doc.fontSize(18).fillColor('#6A1FB0').text('SUPRA DELIVERY', { align: 'left' });
    doc.fontSize(10).fillColor('#666').text(`Historique des colis — ${societe.nom_societe}`);
    if (annee || mois) {
      doc.text(`Période : ${mois ? mois + '/' : ''}${annee || ''}`);
    }
    doc.moveDown(1);

    doc.fontSize(9).fillColor('#000');
    livraisons.forEach((l) => {
      doc.text(
        `${l.code_suivi}  |  ${l.nom_destinataire}  |  ${l.statut}  |  ${Number(l.prix || 0).toFixed(3)} DT  |  ${new Date(l.date_creation).toLocaleDateString('fr-FR')}`
      );
    });

    if (livraisons.length === 0) {
      doc.fontSize(10).fillColor('#999').text('Aucun colis trouvé pour cette période.');
    }

    doc.moveDown(1);
    doc.fontSize(11).fillColor('#000').text(`Total colis : ${livraisons.length}`);
    const totalMontant = livraisons.reduce((acc, l) => acc + Number(l.prix || 0), 0);
    doc.text(`Montant total : ${totalMontant.toFixed(3)} DT`);

    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de l'export PDF" });
  }
}

// =====================================================
// ADMIN : validation des inscriptions société (auto-inscription)
// =====================================================

// Liste des sociétés en attente de validation (badge "à traiter" côté admin)
async function listerSocietesEnAttente(req, res) {
  try {
    const result = await pool.query(
      `SELECT * FROM societes WHERE statut_validation = 'en_attente' ORDER BY date_creation ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des sociétés en attente' });
  }
}

// Valider une société (active son accès à l'espace self-service)
async function validerSociete(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE societes SET statut_validation = 'validee', date_validation = NOW(), motif_refus = NULL
       WHERE id_societe = $1 RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Société introuvable' });
    }
    const societe = result.rows[0];
    emailService.envoyerStatutValidationSociete(societe.email, societe.nom_societe, true);
    res.json(societe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la validation de la société' });
  }
}

// Refuser une société (avec motif optionnel)
async function refuserSociete(req, res) {
  try {
    const { id } = req.params;
    const { motif } = req.body;
    const result = await pool.query(
      `UPDATE societes SET statut_validation = 'refusee', motif_refus = $1, date_validation = NOW()
       WHERE id_societe = $2 RETURNING *`,
      [motif || null, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Société introuvable' });
    }
    const societe = result.rows[0];
    emailService.envoyerStatutValidationSociete(societe.email, societe.nom_societe, false, motif);
    res.json(societe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du refus de la société' });
  }
}

// =====================================================
// ESPACE SOCIÉTÉ (self-service) : accessible uniquement au propriétaire
// du compte (id_societe injecté dans le token JWT à la connexion)
// =====================================================

// Profil de la société connectée
async function monProfil(req, res) {
  try {
    const result = await pool.query('SELECT * FROM societes WHERE id_societe = $1', [req.user.id_societe]);
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Société introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du profil' });
  }
}

// La société met à jour ses propres informations (pas le statut de validation ni le matricule)
async function modifierMonProfil(req, res) {
  try {
    const { contact_nom, contact_tel, adresse, code_zone } = req.body;
    const result = await pool.query(
      `UPDATE societes SET contact_nom = COALESCE($1, contact_nom), contact_tel = COALESCE($2, contact_tel),
              adresse = COALESCE($3, adresse), code_zone = COALESCE($4, code_zone)
       WHERE id_societe = $5 RETURNING *`,
      [contact_nom, contact_tel, adresse, code_zone, req.user.id_societe]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Société introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la mise à jour du profil' });
  }
}

// Livraisons de la société connectée, avec filtres avancés :
// statut, statut_depot, plage de dates, zone de destination, recherche par code
async function mesLivraisons(req, res) {
  try {
    const { statut, statut_depot, code_zone_destination, code_suivi, date_debut, date_fin } = req.query;
    let query = 'SELECT * FROM livraisons WHERE societe_id = $1';
    const params = [req.user.id_societe];

    if (statut) {
      params.push(statut);
      query += ` AND statut = $${params.length}`;
    }
    if (statut_depot) {
      params.push(statut_depot);
      query += ` AND statut_depot = $${params.length}`;
    }
    if (code_zone_destination) {
      params.push(code_zone_destination);
      query += ` AND code_zone_destination = $${params.length}`;
    }
    if (code_suivi) {
      params.push(`%${code_suivi}%`);
      query += ` AND code_suivi ILIKE $${params.length}`;
    }
    if (date_debut) {
      params.push(date_debut);
      query += ` AND date_creation >= $${params.length}`;
    }
    if (date_fin) {
      params.push(date_fin);
      query += ` AND date_creation <= $${params.length}::date + INTERVAL '1 day'`;
    }
    query += ' ORDER BY date_creation DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de vos livraisons' });
  }
}

/**
 * Duplique une de SES propres livraisons (envoi récurrent). La vérification
 * d'appartenance (societe_id) est faite dans dupliquerLivraisonInterne.
 */
async function dupliquerMaLivraison(req, res) {
  try {
    const { id } = req.params;
    const livraison = await livraisonController.dupliquerLivraisonInterne(id, req.app.get('io'), req.user.id_societe);
    res.status(201).json(livraison);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ erreur: err.message });
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la duplication de la livraison' });
  }
}

/**
 * Export Excel (.xlsx) de l'historique de la société connectée, mêmes
 * filtres que mesLivraisons.
 */
async function exporterMonHistoriqueExcel(req, res) {
  try {
    const ExcelJS = require('exceljs');
    const { statut, date_debut, date_fin } = req.query;

    let query = 'SELECT * FROM livraisons WHERE societe_id = $1';
    const params = [req.user.id_societe];
    if (statut) { params.push(statut); query += ` AND statut = $${params.length}`; }
    if (date_debut) { params.push(date_debut); query += ` AND date_creation >= $${params.length}`; }
    if (date_fin) { params.push(date_fin); query += ` AND date_creation <= $${params.length}::date + INTERVAL '1 day'`; }
    query += ' ORDER BY date_creation DESC';

    const livraisons = (await pool.query(query, params)).rows;

    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet('Livraisons');
    feuille.columns = [
      { header: 'Code suivi', key: 'code_suivi', width: 20 },
      { header: 'Destinataire', key: 'nom_destinataire', width: 25 },
      { header: 'Téléphone', key: 'telephone_destinataire', width: 16 },
      { header: 'Adresse', key: 'adresse_livraison', width: 35 },
      { header: 'Prix (DT)', key: 'prix', width: 12 },
      { header: 'Catégorie véhicule', key: 'categorie_vehicule_requis', width: 18 },
      { header: 'Statut', key: 'statut', width: 16 },
      { header: 'Créé le', key: 'date_creation', width: 18 },
      { header: 'Livraison prévue', key: 'date_livraison_prevue', width: 18 },
    ];
    feuille.getRow(1).font = { bold: true };
    livraisons.forEach((l) => {
      feuille.addRow({
        ...l,
        date_creation: new Date(l.date_creation).toLocaleDateString('fr-FR'),
        date_livraison_prevue: l.date_livraison_prevue ? new Date(l.date_livraison_prevue).toLocaleDateString('fr-FR') : '',
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="mes_livraisons.xlsx"');
    await classeur.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de l'export Excel" });
  }
}

/**
 * Import CSV : création en masse de plusieurs livraisons d'un coup.
 * Colonnes obligatoires : nom_destinataire,telephone_destinataire,adresse_livraison
 * Colonnes optionnelles : prix,categorie_vehicule_requis,lat,lng
 * Si lat/lng ne sont pas fournis, l'adresse est géocodée automatiquement
 * (comme dans le formulaire manuel) — pas besoin de connaître les coordonnées GPS.
 * Les lignes en erreur sont ignorées et renvoyées dans la réponse (`erreurs`)
 * pour que la société puisse corriger et réessayer, sans bloquer les lignes valides.
 */
async function importerLivraisonsCsv(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ erreur: 'Fichier CSV requis (champ "fichier")' });
    }
    const contenu = req.file.buffer.toString('utf-8');
    const lignes = contenu.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lignes.length < 2) {
      return res.status(400).json({ erreur: 'Le fichier CSV doit contenir un en-tête et au moins une ligne' });
    }

    const entetes = lignes[0].split(',').map((h) => h.trim());
    const creees = [];
    const erreurs = [];

    for (let i = 1; i < lignes.length; i++) {
      const valeurs = lignes[i].split(',').map((v) => v.trim());
      const ligne = {};
      entetes.forEach((h, idx) => { ligne[h] = valeurs[idx]; });

      try {
        let lat = ligne.lat ? parseFloat(ligne.lat) : null;
        let lng = ligne.lng ? parseFloat(ligne.lng) : null;

        // Pas de coordonnées fournies (ou invalides) -> géocodage automatique de l'adresse
        if (!lat || !lng || Number.isNaN(lat) || Number.isNaN(lng)) {
          const position = await geocodingService.geocoderAdresse(ligne.adresse_livraison);
          if (!position) {
            erreurs.push({ ligne: i + 1, erreur: `Adresse introuvable : "${ligne.adresse_livraison}"` });
            continue;
          }
          lat = position.lat;
          lng = position.lng;
        }

        const livraison = await livraisonController.creerLivraisonInterne({
          nom_destinataire: ligne.nom_destinataire,
          telephone_destinataire: ligne.telephone_destinataire,
          adresse_livraison: ligne.adresse_livraison,
          lat,
          lng,
          prix: ligne.prix ? parseFloat(ligne.prix) : undefined,
          categorie_vehicule_requis: ligne.categorie_vehicule_requis || 'moto_velo',
          societe_id: req.user.id_societe,
          affectation_auto: true,
        }, req.app.get('io'));
        creees.push(livraison.code_suivi);
      } catch (errLigne) {
        erreurs.push({ ligne: i + 1, erreur: errLigne.message });
      }
    }

    res.status(201).json({ nombre_creees: creees.length, codes_suivi: creees, erreurs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de l'import CSV" });
  }
}

/**
 * La société note le livreur après une livraison effectuée (1 à 5), avec
 * commentaire optionnel. Une seule évaluation par livraison (contrainte
 * UNIQUE en base). Met aussi à jour la note moyenne du livreur.
 */
async function evaluerLivreur(req, res) {
  try {
    const { livraisonId } = req.params;
    const { note, commentaire } = req.body;

    if (!note || note < 1 || note > 5) {
      return res.status(400).json({ erreur: 'La note doit être comprise entre 1 et 5' });
    }

    const livraisonRes = await pool.query(
      `SELECT * FROM livraisons WHERE id = $1 AND societe_id = $2`,
      [livraisonId, req.user.id_societe]
    );
    if (livraisonRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Livraison introuvable pour votre société' });
    }
    const livraison = livraisonRes.rows[0];
    if (livraison.statut !== 'livree') {
      return res.status(400).json({ erreur: 'Seule une livraison effectuée peut être évaluée' });
    }
    if (!livraison.livreur_id) {
      return res.status(400).json({ erreur: 'Aucun livreur associé à cette livraison' });
    }

    await pool.query(
      `INSERT INTO evaluations_livreur (livraison_id, livreur_id, societe_id, note, commentaire)
       VALUES ($1, $2, $3, $4, $5)`,
      [livraisonId, livraison.livreur_id, req.user.id_societe, note, commentaire || null]
    );

    // Recalcule la note moyenne du livreur à partir de toutes ses évaluations
    const moyenne = await pool.query(
      `SELECT ROUND(AVG(note)::numeric, 2) AS moyenne FROM evaluations_livreur WHERE livreur_id = $1`,
      [livraison.livreur_id]
    );
    await pool.query(`UPDATE livreurs SET note_moyenne = $1 WHERE id = $2`, [moyenne.rows[0].moyenne, livraison.livreur_id]);

    res.status(201).json({ ok: true, note_moyenne_livreur: moyenne.rows[0].moyenne });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Cette livraison a déjà été évaluée' });
    }
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de l'évaluation du livreur" });
  }
}

/**
 * La société crée elle-même une demande de livraison depuis son espace.
 * Réutilise exactement la même logique que la création admin (societe_id
 * est forcé côté serveur — jamais depuis le body — pour qu'une société ne
 * puisse jamais créer un colis au nom d'une autre).
 *
 * NOUVEAU SCÉNARIO : le colis est pris en charge directement par le système
 * dès sa création (affectation automatique d'un livreur, comme pour une
 * livraison créée côté admin) — pas besoin qu'un agent "valide" manuellement
 * la réception au dépôt pour que ça démarre. Le dépôt garde uniquement un
 * rôle d'étiquetage/traçabilité physique (voir depot.controller.js), il ne
 * bloque plus rien dans le circuit de livraison.
 */
async function creerLivraisonSociete(req, res) {
  try {
    const donnees = { ...req.body, societe_id: req.user.id_societe, affectation_auto: true };
    const livraison = await livraisonController.creerLivraisonInterne(donnees, req.app.get('io'));
    res.status(201).json(livraison);
  } catch (err) {
    if (err.statusCode === 400) {
      return res.status(400).json({ erreur: err.message });
    }
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la création de la livraison' });
  }
}

module.exports = {
  listerSocietes,
  creerSociete,
  detailSociete,
  historiqueSociete,
  exporterHistoriquePdf,
  listerSocietesEnAttente,
  validerSociete,
  refuserSociete,
  monProfil,
  modifierMonProfil,
  mesLivraisons,
  creerLivraisonSociete,
  dupliquerMaLivraison,
  exporterMonHistoriqueExcel,
  importerLivraisonsCsv,
  evaluerLivreur,
};
