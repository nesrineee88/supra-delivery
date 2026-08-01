import { useEffect, useRef, useState } from "react";
import { Plus, X, MapPin, Loader2, Package, Clock, CheckCircle2, AlertTriangle, Search, Download, Upload, Copy, Star, FileSpreadsheet } from "lucide-react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import * as api from "../services/api";
import { rechercherAdresse } from "../services/geocoding";
import { useAuth } from "../context/AuthContext";
import StatutBadge from "../components/StatutBadge";

const iconeMarqueur = new L.DivIcon({
  html: `<div style="background:#6A1FB0;width:18px;height:18px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
  className: "",
  iconSize: [18, 18],
});

const STATUT_DEPOT_LIBELLE = {
  annonce: { texte: "Annoncé (pas encore au dépôt)", couleur: "bg-gray-100 text-gray-600", icone: Clock },
  recu_au_depot: { texte: "Reçu au dépôt", couleur: "bg-info/10 text-info", icone: Package },
  sorti_pour_livraison: { texte: "Sorti pour livraison", couleur: "bg-success/10 text-success", icone: CheckCircle2 },
};

const NOMS_MOIS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const COULEURS_STATUT = {
  en_attente: "#9CA3AF",
  affectee: "#3498DB",
  en_preparation: "#3498DB",
  en_route: "#F5A623",
  arrivee: "#F5A623",
  livree: "#2ECC71",
  annulee: "#E74C3C",
  echec_livraison: "#E74C3C",
  retour_planifie: "#C77DFF",
};

export default function SocieteDashboardPage() {
  const { user } = useAuth();
  const [profil, setProfil] = useState(null);
  const [livraisons, setLivraisons] = useState([]);
  const [evolution, setEvolution] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [livraisonDetail, setLivraisonDetail] = useState(null);
  const [filtres, setFiltres] = useState({ statut: "", code_zone_destination: "", code_suivi: "", date_debut: "", date_fin: "" });
  const [zones, setZones] = useState([]);
  const [factures, setFactures] = useState([]);
  const inputCsv = useRef(null);
  const [importEnCours, setImportEnCours] = useState(false);
  const [resultatImport, setResultatImport] = useState(null);

  useEffect(() => {
    chargerDonnees();
    api.listerZones().then(setZones).catch(console.error);
    api.mesFacturesMensuelles().then(setFactures).catch(console.error);
  }, [filtres]);

  async function chargerDonnees() {
    setChargement(true);
    try {
      const filtresNonVides = Object.fromEntries(Object.entries(filtres).filter(([, v]) => v));
      const [p, l] = await Promise.all([
        api.monProfilSociete(),
        api.mesLivraisonsSociete(filtresNonVides),
      ]);
      setProfil(p);
      setLivraisons(l);
      calculerEvolution(l);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  // Regroupe les livraisons des 14 derniers jours par jour, pour le graphique d'évolution
  function calculerEvolution(liste) {
    const parJour = {};
    const aujourdHui = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(aujourdHui);
      d.setDate(d.getDate() - i);
      const cle = d.toISOString().substring(0, 10);
      parJour[cle] = { jour: d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }), nombre: 0 };
    }
    liste.forEach((l) => {
      const cle = new Date(l.date_creation).toISOString().substring(0, 10);
      if (parJour[cle]) parJour[cle].nombre += 1;
    });
    setEvolution(Object.values(parJour));
  }

  async function gererDuplication(id) {
    try {
      await api.dupliquerLivraisonSociete(id);
      chargerDonnees();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la duplication");
    }
  }

  async function gererExportExcel() {
    try {
      await api.exporterMonHistoriqueExcel(Object.fromEntries(Object.entries(filtres).filter(([, v]) => v)));
    } catch (err) {
      alert("Erreur lors de l'export Excel");
    }
  }

  async function gererImportCsv(e) {
    const fichier = e.target.files[0];
    if (!fichier) return;
    setImportEnCours(true);
    setResultatImport(null);
    try {
      const resultat = await api.importerLivraisonsCsv(fichier);
      setResultatImport(resultat);
      chargerDonnees();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de l'import CSV");
    } finally {
      setImportEnCours(false);
      if (inputCsv.current) inputCsv.current.value = "";
    }
  }

  async function gererTelechargementFacture(facture) {
    try {
      await api.telechargerFactureMensuelle(facture.id, `facture_${facture.mois}_${facture.annee}.pdf`);
    } catch (err) {
      alert("Erreur lors du téléchargement de la facture");
    }
  }

  const enAttenteValidation = profil?.statut_validation === "en_attente";
  const refusee = profil?.statut_validation === "refusee";

  const totaux = {
    total: livraisons.length,
    enCours: livraisons.filter((l) => !["livree", "annulee", "echec_livraison"].includes(l.statut)).length,
    livrees: livraisons.filter((l) => l.statut === "livree").length,
    montant: livraisons.reduce((acc, l) => acc + Number(l.prix || 0), 0),
  };
  const tauxReussite = totaux.total > 0 ? Math.round((totaux.livrees / totaux.total) * 100) : null;

  const repartitionStatut = Object.entries(
    livraisons.reduce((acc, l) => {
      acc[l.statut] = (acc[l.statut] || 0) + 1;
      return acc;
    }, {})
  ).map(([statut, valeur]) => ({ statut, valeur }));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">Bonjour, {profil?.nom_societe || "..."}</h1>
          <p className="text-gray-500">Gérez vos livraisons et suivez vos colis en temps réel</p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={inputCsv} type="file" accept=".csv" className="hidden" onChange={gererImportCsv} />
          <button
            onClick={() => inputCsv.current?.click()}
            disabled={enAttenteValidation || refusee || importEnCours}
            className="flex items-center gap-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 px-4 py-2.5 rounded-xl font-medium transition disabled:opacity-40"
          >
            <Upload size={16} /> {importEnCours ? "Import..." : "Importer CSV"}
          </button>
          <button
            onClick={gererExportExcel}
            className="flex items-center gap-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 px-4 py-2.5 rounded-xl font-medium transition"
          >
            <FileSpreadsheet size={16} /> Exporter Excel
          </button>
          <button
            onClick={() => setModalOuvert(true)}
            disabled={enAttenteValidation || refusee}
            className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-medium transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus size={18} />
            Nouvelle demande
          </button>
        </div>
      </div>

      {resultatImport && (
        <div className="flex items-start gap-3 bg-info/10 text-info border border-info/20 rounded-2xl px-5 py-4 mb-6">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">{resultatImport.nombre_creees} livraison(s) créée(s) avec succès</p>
            {resultatImport.erreurs?.length > 0 && (
              <p className="text-sm opacity-90">
                {resultatImport.erreurs.length} ligne(s) en erreur : {resultatImport.erreurs.map((e) => `L${e.ligne}`).join(", ")}
              </p>
            )}
          </div>
          <button onClick={() => setResultatImport(null)} className="ml-auto text-info/60 hover:text-info"><X size={16} /></button>
        </div>
      )}

      {enAttenteValidation && (
        <div className="flex items-start gap-3 bg-warning/10 text-warning border border-warning/20 rounded-2xl px-5 py-4 mb-6">
          <AlertTriangle size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Compte en attente de validation</p>
            <p className="text-sm opacity-90">
              Un administrateur Supra Delivery doit valider votre dossier avant que vous puissiez créer
              des livraisons. Vous recevrez un email dès que ce sera fait.
            </p>
          </div>
        </div>
      )}

      {refusee && (
        <div className="flex items-start gap-3 bg-danger/10 text-danger border border-danger/20 rounded-2xl px-5 py-4 mb-6">
          <AlertTriangle size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Compte refusé</p>
            {profil?.motif_refus && <p className="text-sm opacity-90">Motif : {profil.motif_refus}</p>}
          </div>
        </div>
      )}

      {/* Cartes statistiques */}
      <div className="grid grid-cols-5 gap-4 mb-6">
        <CarteStat titre="Total colis" valeur={totaux.total} />
        <CarteStat titre="En cours" valeur={totaux.enCours} couleur="text-info" />
        <CarteStat titre="Livrés" valeur={totaux.livrees} couleur="text-success" />
        <CarteStat titre="Taux de réussite" valeur={tauxReussite !== null ? `${tauxReussite}%` : "—"} couleur="text-primary" />
        <CarteStat titre="Montant total" valeur={`${totaux.montant.toFixed(3)} DT`} couleur="text-primary" />
      </div>

      {/* Graphiques */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="col-span-2 bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">Évolution des livraisons (14 derniers jours)</p>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={evolution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
              <XAxis dataKey="jour" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="nombre" stroke="#6A1FB0" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">Répartition par statut</p>
          {repartitionStatut.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">Pas encore de données</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={repartitionStatut} dataKey="valeur" nameKey="statut" innerRadius={35} outerRadius={65}>
                  {repartitionStatut.map((entry, i) => (
                    <Cell key={i} fill={COULEURS_STATUT[entry.statut] || "#ccc"} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Filtres avancés */}
      <div className="bg-white rounded-2xl shadow-sm p-4 mb-5 flex flex-wrap items-end gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
          <input
            type="text" placeholder="Rechercher un code de suivi..."
            value={filtres.code_suivi}
            onChange={(e) => setFiltres({ ...filtres, code_suivi: e.target.value })}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-primary outline-none"
          />
        </div>
        <select value={filtres.statut} onChange={(e) => setFiltres({ ...filtres, statut: e.target.value })}
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-primary outline-none">
          <option value="">Tous les statuts</option>
          <option value="en_attente">En attente</option>
          <option value="affectee">Affectée</option>
          <option value="en_route">En route</option>
          <option value="livree">Livrée</option>
          <option value="echec_livraison">Échec</option>
          <option value="annulee">Annulée</option>
        </select>
        <select value={filtres.code_zone_destination} onChange={(e) => setFiltres({ ...filtres, code_zone_destination: e.target.value })}
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-primary outline-none">
          <option value="">Toutes les zones</option>
          {zones.map((z) => <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>)}
        </select>
        <input type="date" value={filtres.date_debut} onChange={(e) => setFiltres({ ...filtres, date_debut: e.target.value })}
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-primary outline-none" />
        <input type="date" value={filtres.date_fin} onChange={(e) => setFiltres({ ...filtres, date_fin: e.target.value })}
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-primary outline-none" />
      </div>

      {factures.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm p-5 mb-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">Mes factures mensuelles</p>
          <div className="space-y-1.5">
            {factures.map((f) => (
              <div key={f.id} className="flex items-center justify-between text-sm bg-gray-50 rounded-lg px-4 py-2.5">
                <span className="font-medium text-gray-700">{NOMS_MOIS[f.mois - 1]} {f.annee}</span>
                <span className="text-gray-500">{f.nombre_colis} colis</span>
                <span className="font-semibold text-primary">{Number(f.montant_net).toFixed(3)} DT</span>
                <button onClick={() => gererTelechargementFacture(f)} className="text-gray-400 hover:text-primary transition">
                  <Download size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-left">
              <th className="px-6 py-3 font-medium">Code</th>
              <th className="px-6 py-3 font-medium">Destinataire</th>
              <th className="px-6 py-3 font-medium">Prix</th>
              <th className="px-6 py-3 font-medium">Créé le</th>
              <th className="px-6 py-3 font-medium">Livraison prévue</th>
              <th className="px-6 py-3 font-medium">Statut dépôt</th>
              <th className="px-6 py-3 font-medium">Statut livraison</th>
              <th className="px-6 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {chargement ? (
              <tr><td colSpan={8} className="px-6 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : livraisons.length === 0 ? (
              <tr><td colSpan={8} className="px-6 py-8 text-center text-gray-400">Aucune livraison pour le moment</td></tr>
            ) : (
              livraisons.map((l) => {
                const infoDepot = STATUT_DEPOT_LIBELLE[l.statut_depot] || STATUT_DEPOT_LIBELLE.annonce;
                const IconeDepot = infoDepot.icone;
                return (
                  <tr key={l.id} className="border-t border-gray-100 hover:bg-gray-50/50">
                    <td className="px-6 py-4 font-medium text-gray-800 cursor-pointer" onClick={() => setLivraisonDetail(l)}>
                      {l.code_suivi}
                    </td>
                    <td className="px-6 py-4 text-gray-600">{l.nom_destinataire}</td>
                    <td className="px-6 py-4 text-gray-600">{Number(l.prix || 0).toFixed(3)} DT</td>
                    <td className="px-6 py-4 text-gray-500">{new Date(l.date_creation).toLocaleDateString("fr-FR")}</td>
                    <td className="px-6 py-4 text-gray-500">
                      {l.date_livraison_prevue ? new Date(l.date_livraison_prevue).toLocaleDateString("fr-FR") : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${infoDepot.couleur}`}>
                        <IconeDepot size={12} /> {infoDepot.texte}
                      </span>
                    </td>
                    <td className="px-6 py-4"><StatutBadge statut={l.statut} /></td>
                    <td className="px-6 py-4">
                      <button
                        onClick={(e) => { e.stopPropagation(); gererDuplication(l.id); }}
                        title="Dupliquer cette demande"
                        className="text-gray-400 hover:text-primary transition"
                      >
                        <Copy size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalOuvert && (
        <ModalCreerLivraisonSociete
          onClose={() => setModalOuvert(false)}
          onCree={() => {
            setModalOuvert(false);
            chargerDonnees();
          }}
        />
      )}

      {livraisonDetail && (
        <ModalDetailLivraison
          livraison={livraisonDetail}
          onClose={() => setLivraisonDetail(null)}
          onEvalue={chargerDonnees}
        />
      )}
    </div>
  );
}

function ModalDetailLivraison({ livraison, onClose, onEvalue }) {
  const [historique, setHistorique] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState("");
  const [evaluationEnvoyee, setEvaluationEnvoyee] = useState(false);

  useEffect(() => {
    api.historiqueStatutsLivraison(livraison.id)
      .then(setHistorique)
      .catch(console.error)
      .finally(() => setChargement(false));
  }, [livraison.id]);

  async function gererEvaluation() {
    try {
      await api.evaluerLivreur(livraison.id, note, commentaire);
      setEvaluationEnvoyee(true);
      onEvalue();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de l'évaluation");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-gray-800">{livraison.code_suivi}</h2>
            <p className="text-sm text-gray-500">{livraison.nom_destinataire} — {livraison.adresse_livraison}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <h4 className="text-sm font-semibold text-gray-600 mb-3">Timeline du colis</h4>
        {chargement ? (
          <p className="text-sm text-gray-400">Chargement...</p>
        ) : historique.length === 0 ? (
          <p className="text-sm text-gray-400">Aucun évènement enregistré</p>
        ) : (
          <div className="space-y-3 mb-6">
            {historique.map((h, i) => (
              <div key={h.id || i} className="flex items-start gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-700">{h.nouveau_statut?.replace(/_/g, " ")}</p>
                  <p className="text-xs text-gray-400">{new Date(h.date_changement).toLocaleString("fr-FR")}</p>
                  {h.commentaire && <p className="text-xs text-gray-500 mt-0.5">{h.commentaire}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        {livraison.statut === "livree" && !evaluationEnvoyee && (
          <div className="border-t border-gray-100 pt-4">
            <p className="text-sm font-semibold text-gray-600 mb-2">Évaluer le livreur</p>
            <div className="flex items-center gap-1 mb-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setNote(n)}>
                  <Star size={22} className={n <= note ? "fill-warning text-warning" : "text-gray-300"} />
                </button>
              ))}
            </div>
            <textarea
              placeholder="Commentaire (optionnel)"
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-primary outline-none mb-3"
            />
            <button
              onClick={gererEvaluation}
              disabled={note === 0}
              className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2 rounded-xl transition disabled:opacity-40"
            >
              Envoyer l'évaluation
            </button>
          </div>
        )}
        {evaluationEnvoyee && (
          <p className="text-success text-sm font-medium text-center">Merci pour votre évaluation !</p>
        )}
      </div>
    </div>
  );
}

function CarteStat({ titre, valeur, couleur = "text-gray-800" }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-5">
      <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">{titre}</p>
      <p className={`text-2xl font-bold ${couleur}`}>{valeur}</p>
    </div>
  );
}

function SelecteurPosition({ lat, lng, onChange }) {
  function GestionnaireClics() {
    useMapEvents({ click(e) { onChange(e.latlng.lat, e.latlng.lng); } });
    return null;
  }
  return (
    <div className="rounded-xl overflow-hidden border border-gray-300" style={{ height: 200 }}>
      <MapContainer center={[lat, lng]} zoom={14} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Marker position={[lat, lng]} icon={iconeMarqueur} />
        <GestionnaireClics />
      </MapContainer>
    </div>
  );
}

function ModalCreerLivraisonSociete({ onClose, onCree }) {
  const [zones, setZones] = useState([]);
  const [formulaire, setFormulaire] = useState({
    nom_destinataire: "",
    telephone_destinataire: "",
    email_destinataire: "",
    adresse_livraison: "",
    lat: 35.8254,
    lng: 10.6346,
    priorite: "normale",
    prix: "",
    code_zone_destination: "",
    date_livraison_prevue: "",
    categorie_vehicule_requis: "moto_velo",
    creneau_horaire: "",
    colis_fragile: false,
    colis_refrigere: false,
  });
  const [prixSuggere, setPrixSuggere] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [positionConfirmee, setPositionConfirmee] = useState(false);
  const delaiRecherche = useRef(null);

  useEffect(() => {
    api.listerZones().then(setZones).catch(console.error);
  }, []);

  useEffect(() => {
    api.obtenirPrixSuggere(formulaire.categorie_vehicule_requis)
      .then((r) => setPrixSuggere(r.prix_suggere))
      .catch(console.error);
  }, [formulaire.categorie_vehicule_requis]);

  function gererChangementAdresse(valeur) {
    setFormulaire({ ...formulaire, adresse_livraison: valeur });
    setPositionConfirmee(false);
    if (delaiRecherche.current) clearTimeout(delaiRecherche.current);
    delaiRecherche.current = setTimeout(async () => {
      if (valeur.trim().length < 3) { setSuggestions([]); return; }
      setRechercheEnCours(true);
      try {
        setSuggestions(await rechercherAdresse(valeur));
      } catch (err) {
        console.error(err);
      } finally {
        setRechercheEnCours(false);
      }
    }, 500);
  }

  function choisirSuggestion(s) {
    setFormulaire({ ...formulaire, adresse_livraison: s.label, lat: s.lat, lng: s.lng });
    setSuggestions([]);
    setPositionConfirmee(true);
  }

  async function gererSoumission(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      await api.creerLivraisonSociete(formulaire);
      onCree();
    } catch (err) {
      setErreur(err.response?.data?.erreur || "Erreur lors de la création");
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-800">Nouvelle demande de livraison</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <form onSubmit={gererSoumission} className="space-y-4">
          <Champ label="Nom du destinataire" value={formulaire.nom_destinataire}
            onChange={(v) => setFormulaire({ ...formulaire, nom_destinataire: v })} requis />
          <Champ label="Téléphone" value={formulaire.telephone_destinataire}
            onChange={(v) => setFormulaire({ ...formulaire, telephone_destinataire: v })} requis />
          <Champ label="Email (pour le code de suivi)" type="email" value={formulaire.email_destinataire}
            onChange={(v) => setFormulaire({ ...formulaire, email_destinataire: v })} />

          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Adresse</label>
            <div className="relative">
              <input
                type="text" required value={formulaire.adresse_livraison}
                onChange={(e) => gererChangementAdresse(e.target.value)}
                placeholder="Tape pour rechercher une adresse..."
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
              />
              {rechercheEnCours && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-primary" size={18} />}
              {positionConfirmee && !rechercheEnCours && <MapPin className="absolute right-3 top-1/2 -translate-y-1/2 text-success" size={18} />}
            </div>
            {suggestions.length > 0 && (
              <div className="absolute z-[9999] w-full bg-white border border-gray-200 rounded-xl shadow-lg mt-1 max-h-48 overflow-y-auto">
                {suggestions.map((s, i) => (
                  <button key={i} type="button" onClick={() => choisirSuggestion(s)}
                    className="w-full text-left px-4 py-2.5 hover:bg-primary/5 text-sm text-gray-700 border-b border-gray-100 last:border-0">
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Position exacte (clique sur la carte pour ajuster si besoin)
            </label>
            <SelecteurPosition lat={formulaire.lat} lng={formulaire.lng}
              onChange={(lat, lng) => { setFormulaire({ ...formulaire, lat, lng }); setPositionConfirmee(true); }} />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Catégorie de véhicule requise</label>
            <select
              value={formulaire.categorie_vehicule_requis}
              onChange={(e) => setFormulaire({ ...formulaire, categorie_vehicule_requis: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
            >
              <option value="moto_velo">Moto / Vélo — colis léger (&lt;5kg)</option>
              <option value="voiture">Voiture — colis moyen (5-20kg)</option>
              <option value="camionnette">Camionnette — gros volume (&gt;20kg)</option>
            </select>
            {prixSuggere !== null && (
              <p className="text-xs text-gray-400 mt-1">
                Prix suggéré pour cette catégorie : <strong>{prixSuggere} DT</strong> (modifiable ci-dessous)
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Champ label="Prix du colis (DT)" type="number" value={formulaire.prix}
              onChange={(v) => setFormulaire({ ...formulaire, prix: v })} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Zone destination</label>
              <select
                value={formulaire.code_zone_destination}
                onChange={(e) => setFormulaire({ ...formulaire, code_zone_destination: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
              >
                <option value="">— Sélectionner —</option>
                {zones.map((z) => <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Créneau horaire souhaité</label>
              <select
                value={formulaire.creneau_horaire}
                onChange={(e) => setFormulaire({ ...formulaire, creneau_horaire: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
              >
                <option value="">Pas de préférence</option>
                <option value="matin">Matin (8h-12h)</option>
                <option value="apres_midi">Après-midi (12h-17h)</option>
                <option value="soir">Soir (17h-20h)</option>
              </select>
            </div>
            <div className="flex items-end gap-4 pb-2.5">
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" checked={formulaire.colis_fragile}
                  onChange={(e) => setFormulaire({ ...formulaire, colis_fragile: e.target.checked })}
                  className="rounded border-gray-300 text-primary focus:ring-primary" />
                Fragile
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" checked={formulaire.colis_refrigere}
                  onChange={(e) => setFormulaire({ ...formulaire, colis_refrigere: e.target.checked })}
                  className="rounded border-gray-300 text-primary focus:ring-primary" />
                Réfrigéré
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date de livraison souhaitée</label>
              <input
                type="date"
                value={formulaire.date_livraison_prevue}
                onChange={(e) => setFormulaire({ ...formulaire, date_livraison_prevue: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Priorité</label>
              <select
                value={formulaire.priorite}
                onChange={(e) => setFormulaire({ ...formulaire, priorite: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
              >
                <option value="basse">Basse</option>
                <option value="normale">Normale</option>
                <option value="haute">Haute</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2">
            Votre colis est pris en charge directement par le système (affectation automatique d'un
            livreur compatible avec la catégorie choisie). Le dépôt se charge ensuite de l'étiquetage
            et de la traçabilité physique du colis à son arrivée.
          </p>

          {erreur && <p className="text-danger text-sm">{erreur}</p>}

          <button type="submit" disabled={chargement}
            className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60">
            {chargement ? "Création..." : "Créer la demande de livraison"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Champ({ label, value, onChange, requis, type = "text" }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <input
        type={type} required={requis} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
      />
    </div>
  );
}
