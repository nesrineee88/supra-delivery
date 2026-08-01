// =====================================================
// Contrôleur Facturation mensuelle : génère, pour une société donnée (ou
// toutes), un PDF récapitulatif de toutes ses livraisons sur un mois, avec
// application automatique de la remise contractuelle si le volume du mois
// dépasse le seuil défini dans contrats_societe.
// =====================================================
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const pool = require('../config/db');

const DOSSIER_FACTURES_MENSUELLES = path.join(__dirname, '..', '..', 'factures_mensuelles');

function assurerDossier() {
  if (!fs.existsSync(DOSSIER_FACTURES_MENSUELLES)) {
    fs.mkdirSync(DOSSIER_FACTURES_MENSUELLES, { recursive: true });
  }
}

/**
 * Calcule le récapitulatif d'une société pour un mois/année donné, applique
 * la remise contractuelle éventuelle, génère le PDF, et enregistre (ou met à
 * jour) la ligne dans factures_mensuelles.
 */
async function genererFactureMensuelleSociete(societeId, mois, annee) {
  const societeRes = await pool.query('SELECT * FROM societes WHERE id_societe = $1', [societeId]);
  if (societeRes.rows.length === 0) {
    throw new Error('Société introuvable');
  }
  const societe = societeRes.rows[0];

  const livraisonsRes = await pool.query(
    `SELECT * FROM livraisons
     WHERE societe_id = $1
       AND EXTRACT(MONTH FROM date_creation) = $2
       AND EXTRACT(YEAR FROM date_creation) = $3
     ORDER BY date_creation ASC`,
    [societeId, mois, annee]
  );
  const livraisons = livraisonsRes.rows;
  const nombreColis = livraisons.length;
  const montantBrut = livraisons.reduce((acc, l) => acc + Number(l.prix || 0), 0);

  // Remise contractuelle (si un contrat existe et que le seuil est atteint)
  const contratRes = await pool.query('SELECT * FROM contrats_societe WHERE societe_id = $1', [societeId]);
  let remisePourcentage = 0;
  if (contratRes.rows.length > 0) {
    const contrat = contratRes.rows[0];
    if (nombreColis >= contrat.seuil_volume_mensuel) {
      remisePourcentage = Number(contrat.remise_pourcentage);
    }
  }
  const montantNet = montantBrut * (1 - remisePourcentage / 100);

  // Génère le PDF récapitulatif
  assurerDossier();
  const nomFichier = `facture_${societe.nom_societe.replace(/[^a-z0-9]/gi, '_')}_${mois}_${annee}.pdf`;
  const cheminPdf = path.join(DOSSIER_FACTURES_MENSUELLES, nomFichier);

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const stream = fs.createWriteStream(cheminPdf);
    doc.pipe(stream);

    doc.fontSize(20).fillColor('#6A1FB0').font('Helvetica-Bold').text('SUPRA DELIVERY', { align: 'center' });
    doc.fontSize(12).fillColor('#666').font('Helvetica').text('Facture récapitulative mensuelle', { align: 'center' });
    doc.moveDown(1.5);

    doc.fillColor('#000').fontSize(11).font('Helvetica-Bold').text(`Société : ${societe.nom_societe}`);
    doc.font('Helvetica').fontSize(10).text(`Matricule fiscal : ${societe.matricule_fiscal || '—'}`);
    doc.text(`Période : ${String(mois).padStart(2, '0')}/${annee}`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').text('Récapitulatif', { underline: true });
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(10);
    doc.text(`Nombre de colis livrés/traités : ${nombreColis}`);
    doc.text(`Montant brut : ${montantBrut.toFixed(3)} DT`);
    if (remisePourcentage > 0) {
      doc.fillColor('#2ECC71').text(`Remise contractuelle appliquée : -${remisePourcentage}% (volume ≥ ${contratRes.rows[0].seuil_volume_mensuel} colis)`);
    }
    doc.fillColor('#000').font('Helvetica-Bold').fontSize(13).text(`Montant net à payer : ${montantNet.toFixed(3)} DT`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(10).text('Détail des colis', { underline: true });
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(8);
    livraisons.forEach((l) => {
      doc.text(`${l.code_suivi}  |  ${l.nom_destinataire}  |  ${new Date(l.date_creation).toLocaleDateString('fr-FR')}  |  ${Number(l.prix || 0).toFixed(3)} DT  |  ${l.statut}`);
    });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  const result = await pool.query(
    `INSERT INTO factures_mensuelles (societe_id, mois, annee, nombre_colis, montant_brut, remise_pourcentage_appliquee, montant_net)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (societe_id, mois, annee)
     DO UPDATE SET nombre_colis = $4, montant_brut = $5, remise_pourcentage_appliquee = $6, montant_net = $7, date_generation = NOW()
     RETURNING *`,
    [societeId, mois, annee, nombreColis, montantBrut, remisePourcentage, montantNet]
  );

  return { ...result.rows[0], chemin_pdf: cheminPdf, nom_fichier: nomFichier };
}

/**
 * Génère les factures mensuelles pour TOUTES les sociétés ayant eu au moins
 * une livraison sur le mois donné (par défaut : le mois précédent). Bouton
 * "Générer les factures du mois" côté admin — pas de vraie tâche planifiée
 * (cron) pour rester simple à héberger, mais rien n'empêche d'y brancher
 * node-cron plus tard en appelant cette même fonction chaque 1er du mois.
 */
async function genererFacturesMensuelles(req, res) {
  try {
    const maintenant = new Date();
    const moisParDefaut = maintenant.getMonth() === 0 ? 12 : maintenant.getMonth();
    const anneeParDefaut = maintenant.getMonth() === 0 ? maintenant.getFullYear() - 1 : maintenant.getFullYear();
    const mois = parseInt(req.body.mois) || moisParDefaut;
    const annee = parseInt(req.body.annee) || anneeParDefaut;

    const societesRes = await pool.query(
      `SELECT DISTINCT societe_id FROM livraisons
       WHERE societe_id IS NOT NULL
         AND EXTRACT(MONTH FROM date_creation) = $1
         AND EXTRACT(YEAR FROM date_creation) = $2`,
      [mois, annee]
    );

    const factures = [];
    for (const row of societesRes.rows) {
      const facture = await genererFactureMensuelleSociete(row.societe_id, mois, annee);
      factures.push(facture);
    }

    res.status(201).json({ mois, annee, nombre_factures_generees: factures.length, factures });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la génération des factures mensuelles' });
  }
}

// Liste des factures mensuelles déjà générées (Admin), filtrable par société/mois/année
async function listerFacturesMensuelles(req, res) {
  try {
    const { societe_id, mois, annee } = req.query;
    let query = `SELECT f.*, s.nom_societe FROM factures_mensuelles f
                 JOIN societes s ON s.id_societe = f.societe_id WHERE 1=1`;
    const params = [];
    if (societe_id) { params.push(societe_id); query += ` AND f.societe_id = $${params.length}`; }
    if (mois) { params.push(mois); query += ` AND f.mois = $${params.length}`; }
    if (annee) { params.push(annee); query += ` AND f.annee = $${params.length}`; }
    query += ' ORDER BY f.annee DESC, f.mois DESC, s.nom_societe ASC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des factures mensuelles' });
  }
}

// Mes factures mensuelles (Société, self-service)
async function mesFacturesMensuelles(req, res) {
  try {
    const result = await pool.query(
      `SELECT * FROM factures_mensuelles WHERE societe_id = $1 ORDER BY annee DESC, mois DESC`,
      [req.user.id_societe]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de vos factures' });
  }
}

// Télécharger le PDF d'une facture mensuelle (régénéré à la volée si besoin)
async function telechargerFactureMensuelle(req, res) {
  try {
    const { id } = req.params;
    const factureRes = await pool.query('SELECT * FROM factures_mensuelles WHERE id = $1', [id]);
    if (factureRes.rows.length === 0) {
      return res.status(404).json({ erreur: 'Facture introuvable' });
    }
    const facture = factureRes.rows[0];

    // Sécurité : une société ne peut télécharger que SA propre facture
    if (req.user.role === 'societe' && req.user.id_societe !== facture.societe_id) {
      return res.status(403).json({ erreur: 'Accès refusé à cette facture' });
    }

    const { chemin_pdf, nom_fichier } = await genererFactureMensuelleSociete(facture.societe_id, facture.mois, facture.annee);
    res.download(chemin_pdf, nom_fichier);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du téléchargement de la facture' });
  }
}

// =====================================================
// CONTRATS / TARIFS NÉGOCIÉS PAR SOCIÉTÉ (Admin)
// =====================================================

async function obtenirContratSociete(req, res) {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM contrats_societe WHERE societe_id = $1', [id]);
    res.json(result.rows[0] || { societe_id: id, seuil_volume_mensuel: 0, remise_pourcentage: 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération du contrat' });
  }
}

async function definirContratSociete(req, res) {
  try {
    const { id } = req.params;
    const { seuil_volume_mensuel, remise_pourcentage } = req.body;

    const result = await pool.query(
      `INSERT INTO contrats_societe (societe_id, seuil_volume_mensuel, remise_pourcentage)
       VALUES ($1, $2, $3)
       ON CONFLICT (societe_id)
       DO UPDATE SET seuil_volume_mensuel = $2, remise_pourcentage = $3, date_modification = NOW()
       RETURNING *`,
      [id, seuil_volume_mensuel || 0, remise_pourcentage || 0]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la définition du contrat' });
  }
}

module.exports = {
  genererFacturesMensuelles,
  listerFacturesMensuelles,
  mesFacturesMensuelles,
  telechargerFactureMensuelle,
  obtenirContratSociete,
  definirContratSociete,
};
