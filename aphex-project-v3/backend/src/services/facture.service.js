// =====================================================
// Service Factures : génération automatique d'une facture
// et d'une étiquette d'expédition (avec vrai code-barres
// Code128, comme les grandes sociétés de livraison) pour
// chaque colis, à la création
// =====================================================
const fs = require('fs');
const path = require('path');
const bwipjs = require('bwip-js');
const PDFDocument = require('pdfkit');
const pool = require('../config/db');

const DOSSIER_FACTURES = path.join(__dirname, '..', '..', 'factures');

// S'assure que le dossier de stockage des PDF existe
function assurerDossierFactures() {
  if (!fs.existsSync(DOSSIER_FACTURES)) {
    fs.mkdirSync(DOSSIER_FACTURES, { recursive: true });
  }
}

/**
 * Génère l'image (buffer PNG) d'un vrai code-barres Code128 — le même
 * format que celui utilisé par les grandes sociétés de livraison
 * (Colissimo, Aramex, etc.). Le scanner de l'app livreur (mobile_scanner,
 * format `BarcodeFormat.code128`) le lit nativement.
 *
 * @param {string} valeur - la valeur encodée (ici le code_suivi du colis)
 * @param {number} echelle - largeur des barres (plus grand = plus lisible)
 * @param {number} hauteur - hauteur des barres en mm
 */
async function genererImageCodeBarre(valeur, echelle = 3, hauteur = 14) {
  return bwipjs.toBuffer({
    bcid: 'code128',
    text: valeur,
    scale: echelle,
    height: hauteur,
    includetext: false, // on affiche le texte nous-mêmes dans le PDF, mieux positionné
  });
}

/**
 * Génère une facture pour une livraison (colis) donnée :
 *  - crée une ligne dans `factures` avec un numéro et un code-barres uniques
 *  - le code-barres encode le `code_suivi` du colis (donc scannable et
 *    vérifiable directement dans l'app livreur au moment de la validation)
 *  - génère un PDF (facture imprimable) stocké sur disque
 *
 * @param {string} livraisonId
 * @returns {object} la ligne facture créée (avec pdf_path et code_barre)
 */
async function genererFacture(livraisonId) {
  assurerDossierFactures();

  const livraison = await recupererLivraisonAvecSociete(livraisonId);

  const numeroFactureRes = await pool.query('SELECT generer_numero_facture() AS numero');
  const numeroFacture = numeroFactureRes.rows[0].numero;
  const codeBarre = livraison.code_suivi;

  const nomFichier = `${numeroFacture}.pdf`;
  const cheminFichier = path.join(DOSSIER_FACTURES, nomFichier);

  await genererPdfFacture({ numeroFacture, codeBarre, livraison, cheminSortie: cheminFichier });

  const result = await pool.query(
    `INSERT INTO factures (livraison_id, societe_id, numero_facture, code_barre, montant, pdf_path)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (livraison_id) DO UPDATE SET pdf_path = EXCLUDED.pdf_path
     RETURNING *`,
    [livraisonId, livraison.societe_id, numeroFacture, codeBarre, livraison.prix || 0, `/factures/${nomFichier}`]
  );

  return result.rows[0];
}

async function recupererLivraisonAvecSociete(livraisonId) {
  const livraisonRes = await pool.query(
    `SELECT l.*, s.nom_societe, s.adresse AS societe_adresse
     FROM livraisons l
     LEFT JOIN societes s ON l.societe_id = s.id_societe
     WHERE l.id = $1`,
    [livraisonId]
  );
  if (livraisonRes.rows.length === 0) {
    throw new Error('Livraison introuvable');
  }
  return livraisonRes.rows[0];
}

/**
 * Construit le PDF de la facture avec un vrai code-barres Code128 imprimé.
 */
async function genererPdfFacture({ numeroFacture, codeBarre, livraison, cheminSortie }) {
  const barcodeBuffer = await genererImageCodeBarre(codeBarre, 2, 12);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', margin: 40 });
    const stream = fs.createWriteStream(cheminSortie);
    doc.pipe(stream);

    doc.fontSize(20).fillColor('#6A1FB0').text('SUPRA DELIVERY', { align: 'left' });
    doc.fontSize(9).fillColor('#666').text('Facture de transport de colis', { align: 'left' });
    doc.moveDown(1);

    doc.fontSize(11).fillColor('#000');
    doc.text(`Facture N° : ${numeroFacture}`);
    doc.text(`Code colis : ${codeBarre}`);
    doc.text(`Date : ${new Date(livraison.date_creation).toLocaleDateString('fr-FR')}`);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#6A1FB0').text('Société expéditrice');
    doc.fontSize(10).fillColor('#000');
    doc.text(livraison.nom_societe || 'Non spécifiée');
    if (livraison.societe_adresse) doc.text(livraison.societe_adresse);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#6A1FB0').text('Destinataire');
    doc.fontSize(10).fillColor('#000');
    doc.text(livraison.nom_destinataire);
    doc.text(livraison.telephone_destinataire);
    doc.text(livraison.adresse_livraison);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#6A1FB0').text('Montant');
    doc.fontSize(14).fillColor('#000').text(`${Number(livraison.prix || 0).toFixed(3)} DT`);
    doc.moveDown(1);

    // Code-barres à scanner par le livreur pour valider la livraison
    doc.image(barcodeBuffer, doc.page.width - 200, 40, { width: 160 });

    doc.end();

    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

/**
 * Rassemble les données nécessaires pour afficher un APERÇU de l'étiquette
 * (sans écrire de PDF sur disque) : c'est ce qu'utilise le bouton "Aperçu"
 * du web-admin pour prévisualiser avant impression.
 * Le code-barres est renvoyé en base64 pour être affiché directement en <img>.
 */
async function genererApercuEtiquette(livraisonId) {
  const livraison = await recupererLivraisonAvecSociete(livraisonId);
  const barcodeBuffer = await genererImageCodeBarre(livraison.code_suivi, 3, 14);

  return {
    code_suivi: livraison.code_suivi,
    code_zone_destination: livraison.code_zone_destination,
    nom_destinataire: livraison.nom_destinataire,
    telephone_destinataire: livraison.telephone_destinataire,
    adresse_livraison: livraison.adresse_livraison,
    nom_societe: livraison.nom_societe,
    prix: livraison.prix,
    date_creation: livraison.date_creation,
    date_livraison_prevue: livraison.date_livraison_prevue,
    code_barre_image: `data:image/png;base64,${barcodeBuffer.toString('base64')}`,
  };
}

/**
 * Construit une ÉTIQUETTE D'EXPÉDITION compacte (format ~10x15cm, comme une
 * étiquette de colis classique) — différente de la facture A5. C'est CE
 * document qui doit être imprimé et collé physiquement sur le colis :
 * gros code-barres Code128 bien visible (comme les grandes sociétés de
 * livraison), code de suivi en grand texte, infos essentielles seulement
 * (pas de détail de prix/montant qui n'a rien à faire sur un colis).
 */
async function genererEtiquettePdf(livraisonId) {
  assurerDossierFactures();

  const livraison = await recupererLivraisonAvecSociete(livraisonId);
  const codeBarre = livraison.code_suivi;
  const barcodeBuffer = await genererImageCodeBarre(codeBarre, 3, 16);

  const nomFichier = `etiquette_${codeBarre}.pdf`;
  const cheminSortie = path.join(DOSSIER_FACTURES, nomFichier);

  await new Promise((resolve, reject) => {
    // Format ~10x15cm (dimensions en points PDF : 1cm ≈ 28.35pt)
    const doc = new PDFDocument({ size: [283, 425], margin: 16 });
    const stream = fs.createWriteStream(cheminSortie);
    doc.pipe(stream);

    dessinerEtiquette(doc, { codeBarre, livraison, barcodeBuffer });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  return { pdf_path: `/factures/${nomFichier}`, code_suivi: codeBarre };
}

/**
 * Dessine le contenu de l'étiquette sur un document PDFKit déjà ouvert.
 * Extrait en fonction séparée pour ne dessiner qu'une seule fois la mise
 * en page (utilisée par genererEtiquettePdf).
 */
function dessinerEtiquette(doc, { codeBarre, livraison, barcodeBuffer }) {
  // En-tête Supra Delivery
  doc.rect(0, 0, doc.page.width, 50).fill('#6A1FB0');
  doc.fillColor('#fff').fontSize(16).font('Helvetica-Bold')
    .text('SUPRA DELIVERY', 16, 16);
  doc.fontSize(8).font('Helvetica').text('Étiquette de colis', 16, 36);

  let y = 66;

  // Zone destination bien visible (aide le tri/dispatch visuel au dépôt)
  if (livraison.code_zone_destination) {
    doc.rect(0, y, doc.page.width, 26).fill('#F3EEFB');
    doc.fillColor('#6A1FB0').fontSize(14).font('Helvetica-Bold')
      .text(`ZONE : ${livraison.code_zone_destination}`, 16, y + 6);
    y += 36;
  }

  // Gros code-barres Code128 centré — c'est CE code que le livreur scanne
  const largeurBarcode = doc.page.width - 40;
  const ratio = 534 / 152; // ratio largeur/hauteur natif de bwip-js pour ces réglages
  const hauteurBarcode = largeurBarcode / ratio;
  doc.rect(16, y, doc.page.width - 32, hauteurBarcode + 16).fillColor('#fff').fill();
  doc.image(barcodeBuffer, 20, y + 8, { width: doc.page.width - 40 });
  y += hauteurBarcode + 24;

  // Code de suivi en grand texte, lisible même sans scanner
  doc.fillColor('#000').fontSize(14).font('Helvetica-Bold')
    .text(codeBarre, 16, y, { align: 'center', width: doc.page.width - 32 });
  y += 26;

  doc.moveTo(16, y).lineTo(doc.page.width - 16, y).strokeColor('#ddd').stroke();
  y += 10;

  // Prix du colis (payable à la livraison — utile en contre-remboursement,
  // comme sur les étiquettes des grandes sociétés de livraison)
  doc.rect(16, y, doc.page.width - 32, 24).fillColor('#F3EEFB').fill();
  doc.fillColor('#6A1FB0').fontSize(12).font('Helvetica-Bold')
    .text(`PRIX : ${Number(livraison.prix || 0).toFixed(3)} DT`, 16, y + 6, { align: 'center', width: doc.page.width - 32 });
  y += 34;

  // Destinataire
  doc.fontSize(9).fillColor('#666').font('Helvetica').text('DESTINATAIRE', 16, y);
  y += 12;
  doc.fontSize(11).fillColor('#000').font('Helvetica-Bold')
    .text(livraison.nom_destinataire, 16, y, { width: doc.page.width - 32 });
  y += 16;
  doc.fontSize(10).font('Helvetica').text(livraison.telephone_destinataire, 16, y);
  y += 14;
  doc.fontSize(9).text(livraison.adresse_livraison, 16, y, { width: doc.page.width - 32 });
  y += 26;

  doc.moveTo(16, y).lineTo(doc.page.width - 16, y).strokeColor('#ddd').stroke();
  y += 10;

  // Dates : création du colis + date proposée/souhaitée de livraison
  doc.fontSize(8).fillColor('#666').font('Helvetica')
    .text(`Créé le : ${new Date(livraison.date_creation).toLocaleDateString('fr-FR')}`, 16, y);
  if (livraison.date_livraison_prevue) {
    doc.text(
      `Livraison prévue : ${new Date(livraison.date_livraison_prevue).toLocaleDateString('fr-FR')}`,
      16, y, { align: 'right', width: doc.page.width - 32 }
    );
  }
  y += 20;

  // Société expéditrice, en bas
  doc.fontSize(8).fillColor('#999')
    .text(`Expéditeur : ${livraison.nom_societe || 'Supra Delivery'}`, 16, doc.page.height - 30);
}

module.exports = {
  genererFacture,
  genererEtiquettePdf,
  genererApercuEtiquette,
  DOSSIER_FACTURES,
};