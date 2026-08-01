import axios from "axios";

// Backend Node.js déjà existant — même API que l'app mobile Flutter
const API_BASE_URL = "http://localhost:3000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Ajoute automatiquement le token JWT à chaque requête (s'il existe)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("supra_delivery_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redirige vers le login si le token est invalide/expiré — mais jamais si on
// est déjà sur une page publique (sinon ça "clignote" : la page se charge
// puis se fait rediriger avant même que l'utilisateur ait eu le temps d'agir).
const PAGES_PUBLIQUES = ["/login", "/inscription-societe", "/mot-de-passe-oublie"];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const surPagePublique = PAGES_PUBLIQUES.includes(window.location.pathname);
    if (error.response?.status === 401 && !surPagePublique) {
      localStorage.removeItem("supra_delivery_token");
      localStorage.removeItem("supra_delivery_user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// ----------------- AUTHENTIFICATION -----------------

export async function connexion(email, mot_de_passe) {
  const { data } = await api.post("/auth/login", { email, mot_de_passe });
  return data; // { token, user }
}

export async function inscription(donnees) {
  const { data } = await api.post("/auth/register", donnees);
  return data;
}

// Auto-inscription d'une société partenaire (role: "societe", en_attente de validation)
export async function inscriptionSociete(donnees) {
  const { data } = await api.post("/auth/register", { ...donnees, role: "societe" });
  return data;
}

export async function motDePasseOublie(email) {
  const { data } = await api.post("/auth/mot-de-passe-oublie", { email });
  return data;
}

export async function reinitialiserMotDePasse(email, code, nouveau_mot_de_passe) {
  const { data } = await api.post("/auth/reinitialiser-mot-de-passe", { email, code, nouveau_mot_de_passe });
  return data;
}

// ----------------- LIVRAISONS -----------------

export async function listerLivraisons(filtres = {}) {
  const { data } = await api.get("/livraisons", { params: filtres });
  return data;
}

export async function creerLivraison(donnees) {
  const { data } = await api.post("/livraisons", donnees);
  return data;
}

export async function affecterManuellement(livraisonId, livreurId) {
  const { data } = await api.patch(`/livraisons/${livraisonId}/affecter`, {
    livreur_id: livreurId,
  });
  return data;
}

export async function affecterAutomatiquement(livraisonId) {
  const { data } = await api.post(`/livraisons/${livraisonId}/affecter-auto`);
  return data;
}

export async function suivreLivraison(codeSuivi) {
  const { data } = await api.get(`/livraisons/suivi/${codeSuivi}`);
  return data;
}

export async function changerStatutLivraison(livraisonId, statut) {
  const { data } = await api.patch(`/livraisons/${livraisonId}/statut`, { statut });
  return data;
}

export async function historiqueStatutsLivraison(livraisonId) {
  const { data } = await api.get(`/livraisons/${livraisonId}/historique`);
  return data;
}

export async function obtenirPrixSuggere(categorie) {
  const { data } = await api.get("/livraisons/prix-suggere", { params: { categorie } });
  return data;
}

export async function declarerEchecLivraison(livraisonId, motif) {
  const { data } = await api.post(`/livraisons/${livraisonId}/echec`, { motif });
  return data;
}

export async function replanifierRetourLivraison(livraisonId) {
  const { data } = await api.post(`/livraisons/${livraisonId}/replanifier`);
  return data;
}

export async function dupliquerLivraison(livraisonId) {
  const { data } = await api.post(`/livraisons/${livraisonId}/dupliquer`);
  return data;
}

// ----------------- LIVREURS -----------------

export async function listerLivreurs() {
  const { data } = await api.get("/livreurs");
  return data;
}

export async function detailLivreur(id) {
  const { data } = await api.get(`/livreurs/${id}`);
  return data;
}

export async function basculerActivationLivreur(id) {
  const { data } = await api.patch(`/livreurs/${id}/activation`);
  return data;
}

export async function changerZoneLivreur(id, code_zone) {
  const { data } = await api.patch(`/livreurs/${id}/zone`, { code_zone });
  return data;
}

export async function listerDemandesZoneEnAttente() {
  const { data } = await api.get("/livreurs/demandes-zone/en-attente");
  return data;
}

export async function validerDemandeZone(id) {
  const { data } = await api.patch(`/livreurs/demandes-zone/${id}/valider`);
  return data;
}

export async function refuserDemandeZone(id, motif) {
  const { data } = await api.patch(`/livreurs/demandes-zone/${id}/refuser`, { motif });
  return data;
}

// ----------------- ZONES (gouvernorats) -----------------

export async function listerZones() {
  const { data } = await api.get("/zones");
  return data;
}

// ----------------- SOCIÉTÉS PARTENAIRES -----------------

export async function listerSocietes() {
  const { data } = await api.get("/societes");
  return data;
}

export async function creerSociete(donnees) {
  const { data } = await api.post("/societes", donnees);
  return data;
}

export async function detailSociete(id) {
  const { data } = await api.get(`/societes/${id}`);
  return data;
}

export async function historiqueSociete(id, filtres = {}) {
  const { data } = await api.get(`/societes/${id}/historique`, { params: filtres });
  return data;
}

// Le token JWT n'est envoyé que via l'en-tête Authorization (pas en query param),
// donc le téléchargement PDF doit passer par axios (qui ajoute l'en-tête via
// l'intercepteur) puis déclencher le téléchargement via un Blob local.
export async function telechargerHistoriquePdf(id, filtres = {}, nomFichier = "historique.pdf") {
  const response = await api.get(`/societes/${id}/historique/pdf`, {
    params: filtres,
    responseType: "blob",
  });
  declencherTelechargement(response.data, nomFichier);
}

function declencherTelechargement(blob, nomFichier) {
  const url = window.URL.createObjectURL(new Blob([blob]));
  const lien = document.createElement("a");
  lien.href = url;
  lien.setAttribute("download", nomFichier);
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  window.URL.revokeObjectURL(url);
}

// ----------------- SOCIÉTÉS : validation admin des auto-inscriptions -----------------

export async function listerSocietesEnAttente() {
  const { data } = await api.get("/societes/en-attente");
  return data;
}

export async function validerSociete(id) {
  const { data } = await api.patch(`/societes/${id}/valider`);
  return data;
}

export async function refuserSociete(id, motif) {
  const { data } = await api.patch(`/societes/${id}/refuser`, { motif });
  return data;
}

// ----------------- ESPACE SOCIÉTÉ (self-service) -----------------

export async function monProfilSociete() {
  const { data } = await api.get("/societes/moi/profil");
  return data;
}

export async function modifierMonProfilSociete(donnees) {
  const { data } = await api.patch("/societes/moi/profil", donnees);
  return data;
}

export async function mesLivraisonsSociete(filtres = {}) {
  const { data } = await api.get("/societes/moi/livraisons", { params: filtres });
  return data;
}

export async function creerLivraisonSociete(donnees) {
  const { data } = await api.post("/societes/moi/livraisons", donnees);
  return data;
}

export async function dupliquerLivraisonSociete(id) {
  const { data } = await api.post(`/societes/moi/livraisons/${id}/dupliquer`);
  return data;
}

export async function evaluerLivreur(livraisonId, note, commentaire) {
  const { data } = await api.post(`/societes/moi/livraisons/${livraisonId}/evaluer`, { note, commentaire });
  return data;
}

export async function exporterMonHistoriqueExcel(filtres = {}, nomFichier = "mes_livraisons.xlsx") {
  const response = await api.get("/societes/moi/export/excel", { params: filtres, responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  window.URL.revokeObjectURL(url);
}

export async function importerLivraisonsCsv(fichier) {
  const formData = new FormData();
  formData.append("fichier", fichier);
  const { data } = await api.post("/societes/moi/import-csv", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// ----------------- DÉPÔT -----------------

export async function listerColisEnAttenteDepot() {
  const { data } = await api.get("/depot/en-attente");
  return data;
}

export async function recevoirColisAuDepot(codeSuivi) {
  const { data } = await api.post("/depot/recevoir", { code_suivi: codeSuivi });
  return data;
}

export async function rechercherColisParCode(code) {
  const { data } = await api.get(`/depot/colis/${code}`);
  return data;
}

export async function dashboardDepotDuJour() {
  const { data } = await api.get("/depot/dashboard");
  return data;
}

// ----------------- ANALYTICS (Admin) -----------------

export async function dashboardAnalyticsGlobal() {
  const { data } = await api.get("/analytics/dashboard");
  return data;
}

export async function carteChaleurZones() {
  const { data } = await api.get("/analytics/carte-chaleur");
  return data;
}

export async function previsionCharge(jours = 14, prevision = 7) {
  const { data } = await api.get("/analytics/prevision", { params: { jours, prevision } });
  return data;
}

// ----------------- ALERTES (Admin) -----------------

export async function listerAlertes(heures = 24, minutes = 30) {
  const { data } = await api.get("/alertes", { params: { heures, minutes } });
  return data;
}

// ----------------- FACTURATION MENSUELLE + CONTRATS (Admin) -----------------

export async function genererFacturesMensuelles(mois, annee) {
  const { data } = await api.post("/facturation/generer-mensuelle", { mois, annee });
  return data;
}

export async function listerFacturesMensuelles(filtres = {}) {
  const { data } = await api.get("/facturation/mensuelles", { params: filtres });
  return data;
}

export async function mesFacturesMensuelles() {
  const { data } = await api.get("/facturation/moi/mensuelles");
  return data;
}

export async function telechargerFactureMensuelle(id, nomFichier = "facture.pdf") {
  const response = await api.get(`/facturation/mensuelles/${id}/pdf`, { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  window.URL.revokeObjectURL(url);
}

export async function obtenirContratSociete(societeId) {
  const { data } = await api.get(`/facturation/contrats/${societeId}`);
  return data;
}

export async function definirContratSociete(societeId, seuil_volume_mensuel, remise_pourcentage) {
  const { data } = await api.patch(`/facturation/contrats/${societeId}`, { seuil_volume_mensuel, remise_pourcentage });
  return data;
}

export async function montantParJourDepot(jours = 14) {
  const { data } = await api.get("/depot/montant-par-jour", { params: { jours } });
  return data;
}

// ----------------- FACTURES -----------------

export async function detailFactureParLivraison(livraisonId) {
  const { data } = await api.get(`/factures/livraison/${livraisonId}`);
  return data;
}

export async function telechargerFacturePdf(livraisonId, nomFichier = "facture.pdf") {
  const response = await api.get(`/factures/livraison/${livraisonId}/pdf`, {
    responseType: "blob",
  });
  declencherTelechargement(response.data, nomFichier);
}

// Étiquette d'expédition compacte (à imprimer et coller sur le colis) —
// différente de la facture : gros code-barres Code128, pas de détail de prix.
export async function telechargerEtiquette(livraisonId, nomFichier = "etiquette.pdf") {
  const response = await api.get(`/factures/livraison/${livraisonId}/etiquette`, {
    responseType: "blob",
  });
  declencherTelechargement(response.data, nomFichier);
}

// Aperçu JSON de l'étiquette (avec code-barres en base64) pour prévisualiser
// avant impression, sans télécharger de fichier.
export async function apercuEtiquette(livraisonId) {
  const { data } = await api.get(`/factures/livraison/${livraisonId}/etiquette/apercu`);
  return data;
}

export default api;