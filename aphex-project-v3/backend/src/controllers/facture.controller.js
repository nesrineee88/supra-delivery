// Contrôleur Factures
const path = require('path');
const fs = require('fs');
const pool = require('../config/db');
const factureService = require('../services/facture.service');
const { DOSSIER_FACTURES } = factureService;

// Détail de la facture liée à une livraison (numéro, code-barres, montant...)
async function detailFactureParLivraison(req, res) {
  try {
    const { livraisonId } = req.params;
    const result = await pool.query('SELECT * FROM factures WHERE livraison_id = $1', [livraisonId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Aucune facture trouvée pour ce colis' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération de la facture' });
  }
}

// Télécharger le PDF de la facture
async function telechargerFacturePdf(req, res) {
  try {
    const { livraisonId } = req.params;
    const result = await pool.query('SELECT * FROM factures WHERE livraison_id = $1', [livraisonId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Aucune facture trouvée pour ce colis' });
    }
    const facture = result.rows[0];
    const nomFichier = path.basename(facture.pdf_path);
    const cheminAbsolu = path.join(DOSSIER_FACTURES, nomFichier);

    if (!fs.existsSync(cheminAbsolu)) {
      return res.status(404).json({ erreur: 'Fichier PDF introuvable sur le serveur' });
    }

    res.download(cheminAbsolu, `${facture.numero_facture}.pdf`);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors du téléchargement de la facture' });
  }
}

// Génère (à la volée) et télécharge l'étiquette d'expédition compacte
// à imprimer et coller physiquement sur le colis.
async function telechargerEtiquettePdf(req, res) {
  try {
    const { livraisonId } = req.params;
    const { pdf_path } = await factureService.genererEtiquettePdf(livraisonId);
    const nomFichier = path.basename(pdf_path);
    const cheminAbsolu = path.join(DOSSIER_FACTURES, nomFichier);

    if (!fs.existsSync(cheminAbsolu)) {
      return res.status(404).json({ erreur: 'Fichier étiquette introuvable sur le serveur' });
    }

    res.download(cheminAbsolu, nomFichier);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de la génération de l'étiquette" });
  }
}

// Aperçu de l'étiquette (JSON avec code-barres en base64), sans écrire de
// fichier sur disque — utilisé par le web-admin pour prévisualiser avant
// impression, dans une modale.
async function apercuEtiquette(req, res) {
  try {
    const { livraisonId } = req.params;
    const apercu = await factureService.genererApercuEtiquette(livraisonId);
    res.json(apercu);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: "Erreur lors de la génération de l'aperçu de l'étiquette" });
  }
}

module.exports = {
  detailFactureParLivraison,
  telechargerFacturePdf,
  telechargerEtiquettePdf,
  apercuEtiquette,
};