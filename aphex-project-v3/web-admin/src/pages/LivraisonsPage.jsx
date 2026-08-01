import { useEffect, useState, useRef } from "react";
import { Plus, Zap, User, X, MapPin, Loader2, Search, Tag, Copy, AlertTriangle, RotateCcw } from "lucide-react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import * as api from "../services/api";
import { rechercherAdresse } from "../services/geocoding";
import StatutBadge from "../components/StatutBadge";

const iconeMarqueur = new L.DivIcon({
  html: `<div style="background:#6A1FB0;width:18px;height:18px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
  className: "",
  iconSize: [18, 18],
});

export default function LivraisonsPage() {
  const [livraisons, setLivraisons] = useState([]);
  const [livreurs, setLivreurs] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [filtreStatut, setFiltreStatut] = useState("");
  const [livraisonAAffecter, setLivraisonAAffecter] = useState(null);
  const [livraisonEtiquette, setLivraisonEtiquette] = useState(null);

  useEffect(() => {
    chargerLivraisons();
    api.listerLivreurs().then(setLivreurs).catch(console.error);
    api.listerSocietes().then(setSocietes).catch(console.error);
  }, [filtreStatut]);

  async function chargerLivraisons() {
    setChargement(true);
    try {
      const data = await api.listerLivraisons(filtreStatut ? { statut: filtreStatut } : {});
      setLivraisons(data);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  async function gererAffectationAuto(livraisonId) {
    try {
      await api.affecterAutomatiquement(livraisonId);
      chargerLivraisons();
    } catch (err) {
      alert(err.response?.data?.erreur || "Aucun livreur disponible trouvé");
    }
  }

  async function gererAffectationManuelle(livraisonId, livreurId) {
    try {
      await api.affecterManuellement(livraisonId, livreurId);
      setLivraisonAAffecter(null);
      chargerLivraisons();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de l'affectation");
    }
  }

  async function gererEchec(livraisonId) {
    const motif = window.prompt("Motif de l'échec (absent / adresse_incorrecte / refuse / autre) :", "absent");
    if (motif === null) return;
    try {
      await api.declarerEchecLivraison(livraisonId, motif);
      chargerLivraisons();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la déclaration d'échec");
    }
  }

  async function gererReplanification(livraisonId) {
    try {
      await api.replanifierRetourLivraison(livraisonId);
      chargerLivraisons();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la replanification");
    }
  }

  async function gererDuplication(livraisonId) {
    try {
      await api.dupliquerLivraison(livraisonId);
      chargerLivraisons();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la duplication");
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">Livraisons</h1>
          <p className="text-gray-500">Gérer et affecter les livraisons</p>
        </div>
        <button
          onClick={() => setModalOuvert(true)}
          className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-medium transition"
        >
          <Plus size={18} />
          Nouvelle livraison
        </button>
      </div>

      <div className="flex gap-2 mb-5">
        {["", "en_attente", "affectee", "en_route", "livree"].map((s) => (
          <button
            key={s}
            onClick={() => setFiltreStatut(s)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
              filtreStatut === s ? "bg-primary text-white" : "bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            {s === "" ? "Toutes" : s.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-left">
              <th className="px-6 py-3 font-medium">Code</th>
              <th className="px-6 py-3 font-medium">Société</th>
              <th className="px-6 py-3 font-medium">Destinataire</th>
              <th className="px-6 py-3 font-medium">Adresse</th>
              <th className="px-6 py-3 font-medium">Prix</th>
              <th className="px-6 py-3 font-medium">Priorité</th>
              <th className="px-6 py-3 font-medium">Statut</th>
              <th className="px-6 py-3 font-medium">Livreur</th>
              <th className="px-6 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {chargement ? (
              <tr><td colSpan={9} className="px-6 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : livraisons.length === 0 ? (
              <tr><td colSpan={9} className="px-6 py-8 text-center text-gray-400">Aucune livraison trouvée</td></tr>
            ) : (
              livraisons.map((l) => {
                const livreur = livreurs.find((lv) => lv.id === l.livreur_id);
                const societe = societes.find((s) => s.id_societe === l.societe_id);
                return (
                  <tr key={l.id} className="border-t border-gray-100 hover:bg-gray-50/50">
                    <td className="px-6 py-4 font-medium text-gray-800">{l.code_suivi}</td>
                    <td className="px-6 py-4 text-gray-500">{societe ? societe.nom_societe : "—"}</td>
                    <td className="px-6 py-4 text-gray-600">{l.nom_destinataire}</td>
                    <td className="px-6 py-4 text-gray-500 max-w-[200px] truncate">{l.adresse_livraison}</td>
                    <td className="px-6 py-4 text-gray-600">{Number(l.prix || 0).toFixed(3)} DT</td>
                    <td className="px-6 py-4">
                      <span className={l.priorite === "urgente" ? "text-danger font-semibold" : l.priorite === "haute" ? "text-warning font-semibold" : "text-gray-500"}>
                        {l.priorite}
                      </span>
                    </td>
                    <td className="px-6 py-4"><StatutBadge statut={l.statut} /></td>
                    <td className="px-6 py-4 text-gray-600">{livreur ? `${livreur.prenom} ${livreur.nom}` : "—"}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setLivraisonEtiquette(l)}
                          title="Télécharger l'étiquette à coller sur le colis"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition"
                        >
                          <Tag size={14} /> Étiquette
                        </button>
                        {l.statut === "en_attente" && (
                          <>
                            <button
                              onClick={() => setLivraisonAAffecter(l.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition"
                            >
                              <User size={14} /> Choisir
                            </button>
                            <button
                              onClick={() => gererAffectationAuto(l.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-dark bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-lg transition"
                            >
                              <Zap size={14} /> Auto
                            </button>
                          </>
                        )}
                        {["affectee", "en_preparation", "en_route", "arrivee"].includes(l.statut) && (
                          <button
                            onClick={() => gererEchec(l.id)}
                            title="Déclarer un échec de livraison"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:text-danger/80 bg-danger/10 hover:bg-danger/20 px-3 py-1.5 rounded-lg transition"
                          >
                            <AlertTriangle size={14} /> Échec
                          </button>
                        )}
                        {["echec_livraison", "retour_planifie"].includes(l.statut) && (
                          <button
                            onClick={() => gererReplanification(l.id)}
                            title="Replanifier une nouvelle tentative"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-info hover:text-info/80 bg-info/10 hover:bg-info/20 px-3 py-1.5 rounded-lg transition"
                          >
                            <RotateCcw size={14} /> Replanifier
                          </button>
                        )}
                        <button
                          onClick={() => gererDuplication(l.id)}
                          title="Dupliquer cette livraison"
                          className="text-gray-400 hover:text-primary transition p-1.5"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {livraisonAAffecter && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <h3 className="font-bold text-gray-800 mb-4">Choisir un livreur</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {livreurs.filter((lv) => lv.statut === "disponible").map((lv) => (
                <button
                  key={lv.id}
                  onClick={() => gererAffectationManuelle(livraisonAAffecter, lv.id)}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-gray-200 hover:border-primary hover:bg-primary/5 transition text-left"
                >
                  <div>
                    <p className="font-medium text-sm text-gray-800">{lv.prenom} {lv.nom}</p>
                    <p className="text-xs text-gray-500">{lv.type_vehicule}</p>
                  </div>
                  <span className="text-xs text-success font-semibold">Disponible</span>
                </button>
              ))}
              {livreurs.filter((lv) => lv.statut === "disponible").length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">Aucun livreur disponible actuellement</p>
              )}
            </div>
            <button onClick={() => setLivraisonAAffecter(null)} className="w-full mt-4 text-sm text-gray-500 hover:text-gray-700">
              Annuler
            </button>
          </div>
        </div>
      )}

      {livraisonEtiquette && (
        <ModalApercuEtiquette
          livraison={livraisonEtiquette}
          onClose={() => setLivraisonEtiquette(null)}
        />
      )}

      {modalOuvert && (
        <ModalCreerLivraison
          onClose={() => setModalOuvert(false)}
          onCree={() => {
            setModalOuvert(false);
            chargerLivraisons();
          }}
        />
      )}
    </div>
  );
}

function SelecteurPosition({ lat, lng, onChange }) {
  function GestionnaireClics() {
    useMapEvents({
      click(e) {
        onChange(e.latlng.lat, e.latlng.lng);
      },
    });
    return null;
  }

  return (
    <div className="rounded-xl overflow-hidden border border-gray-300" style={{ height: 220 }}>
      <MapContainer center={[lat, lng]} zoom={14} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Marker position={[lat, lng]} icon={iconeMarqueur} />
        <GestionnaireClics />
      </MapContainer>
    </div>
  );
}

function ModalCreerLivraison({ onClose, onCree }) {
  const [formulaire, setFormulaire] = useState({
    nom_destinataire: "",
    telephone_destinataire: "",
    email_destinataire: "",
    adresse_livraison: "",
    lat: 35.8254,
    lng: 10.6346,
    priorite: "normale",
    affectation_auto: true,
    societe_id: "",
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

  const [societes, setSocietes] = useState([]);
  const [zones, setZones] = useState([]);
  const [codeColisRecherche, setCodeColisRecherche] = useState("");
  const [rechercheColisEnCours, setRechercheColisEnCours] = useState(false);
  const [messageRechercheColis, setMessageRechercheColis] = useState(null);

  useEffect(() => {
    api.listerSocietes().then(setSocietes).catch(console.error);
    api.listerZones().then(setZones).catch(console.error);
  }, []);

  useEffect(() => {
    api.obtenirPrixSuggere(formulaire.categorie_vehicule_requis)
      .then((r) => setPrixSuggere(r.prix_suggere))
      .catch(console.error);
  }, [formulaire.categorie_vehicule_requis]);

  // Recherche un colis existant par son code (ex: pour dupliquer un envoi
  // similaire déjà connu) et pré-remplit automatiquement le formulaire avec
  // les informations client + destination + prix + société retrouvées.
  async function gererRechercheColis() {
    if (!codeColisRecherche.trim()) return;
    setRechercheColisEnCours(true);
    setMessageRechercheColis(null);
    try {
      const colis = await api.rechercherColisParCode(codeColisRecherche.trim());
      setFormulaire({
        ...formulaire,
        nom_destinataire: colis.nom_destinataire,
        telephone_destinataire: colis.telephone_destinataire,
        adresse_livraison: colis.adresse_livraison,
        lat: colis.lat ?? formulaire.lat,
        lng: colis.lng ?? formulaire.lng,
        prix: colis.prix || "",
        societe_id: colis.societe_id || "",
        code_zone_destination: colis.code_zone_destination || "",
        date_livraison_prevue: colis.date_livraison_prevue ? colis.date_livraison_prevue.substring(0, 10) : "",
      });
      setPositionConfirmee(true);
      setMessageRechercheColis({ type: "succes", texte: "Colis trouvé — formulaire pré-rempli ✅" });
    } catch (err) {
      setMessageRechercheColis({
        type: "erreur",
        texte: err.response?.data?.erreur || "Aucun colis trouvé avec ce code",
      });
    } finally {
      setRechercheColisEnCours(false);
    }
  }

  function gererChangementAdresse(valeur) {
    setFormulaire({ ...formulaire, adresse_livraison: valeur });
    setPositionConfirmee(false);

    if (delaiRecherche.current) clearTimeout(delaiRecherche.current);
    delaiRecherche.current = setTimeout(async () => {
      if (valeur.trim().length < 3) {
        setSuggestions([]);
        return;
      }
      setRechercheEnCours(true);
      try {
        const resultats = await rechercherAdresse(valeur);
        setSuggestions(resultats);
      } catch (err) {
        console.error(err);
      } finally {
        setRechercheEnCours(false);
      }
    }, 500); // attend 500ms après la dernière frappe avant de chercher
  }

  function choisirSuggestion(suggestion) {
    setFormulaire({
      ...formulaire,
      adresse_livraison: suggestion.label,
      lat: suggestion.lat,
      lng: suggestion.lng,
    });
    setSuggestions([]);
    setPositionConfirmee(true);
  }

  async function gererSoumission(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      await api.creerLivraison(formulaire);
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
          <h2 className="text-lg font-bold text-gray-800">Nouvelle livraison</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={gererSoumission} className="space-y-4">
          {/* Recherche/autofill par code colis existant */}
          <div className="bg-gray-50 rounded-xl p-3">
            <label className="block text-xs font-medium text-gray-500 mb-1.5">
              Code colis existant (optionnel — pré-remplit le formulaire)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={codeColisRecherche}
                onChange={(e) => setCodeColisRecherche(e.target.value)}
                placeholder="Ex: APX-2026-00123"
                className="flex-1 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-primary outline-none"
              />
              <button
                type="button"
                onClick={gererRechercheColis}
                disabled={rechercheColisEnCours}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-sm font-medium text-gray-700 transition disabled:opacity-60"
              >
                {rechercheColisEnCours ? <Loader2 className="animate-spin" size={14} /> : <Search size={14} />}
                Rechercher
              </button>
            </div>
            {messageRechercheColis && (
              <p className={`text-xs mt-1.5 ${messageRechercheColis.type === "succes" ? "text-success" : "text-danger"}`}>
                {messageRechercheColis.texte}
              </p>
            )}
          </div>

          <Champ
            label="Nom du destinataire"
            value={formulaire.nom_destinataire}
            onChange={(v) => setFormulaire({ ...formulaire, nom_destinataire: v })}
            requis
          />
          <Champ
            label="Téléphone"
            value={formulaire.telephone_destinataire}
            onChange={(v) => setFormulaire({ ...formulaire, telephone_destinataire: v })}
            requis
          />
          <Champ
            label="Email (pour recevoir le code de suivi)"
            type="email"
            value={formulaire.email_destinataire}
            onChange={(v) => setFormulaire({ ...formulaire, email_destinataire: v })}
          />

          {/* Champ adresse avec autocomplétion */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Adresse</label>
            <div className="relative">
              <input
                type="text"
                required
                value={formulaire.adresse_livraison}
                onChange={(e) => gererChangementAdresse(e.target.value)}
                placeholder="Tape pour rechercher une adresse..."
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
              />
              {rechercheEnCours && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-primary" size={18} />
              )}
              {positionConfirmee && !rechercheEnCours && (
                <MapPin className="absolute right-3 top-1/2 -translate-y-1/2 text-success" size={18} />
              )}
            </div>

            {/* Liste de suggestions */}
            {suggestions.length > 0 &&  (
              <div className="absolute z-[9999] w-full bg-white border border-gray-200 rounded-xl shadow-lg mt-1 max-h-48 overflow-y-auto">
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => choisirSuggestion(s)}
                    className="w-full text-left px-4 py-2.5 hover:bg-primary/5 text-sm text-gray-700 border-b border-gray-100 last:border-0"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Carte de confirmation/ajustement */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Position exacte (clique sur la carte pour ajuster si besoin)
            </label>
            <SelecteurPosition
              lat={formulaire.lat}
              lng={formulaire.lng}
              onChange={(lat, lng) => {
                setFormulaire({ ...formulaire, lat, lng });
                setPositionConfirmee(true);
              }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Société expéditrice</label>
            <select
              value={formulaire.societe_id}
              onChange={(e) => setFormulaire({ ...formulaire, societe_id: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
            >
              <option value="">— Aucune (colis interne) —</option>
              {societes.map((s) => (
                <option key={s.id_societe} value={s.id_societe}>{s.nom_societe}</option>
              ))}
            </select>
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
              <p className="text-xs text-gray-400 mt-1">Prix suggéré : <strong>{prixSuggere} DT</strong></p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Champ
              label="Prix du colis (DT)"
              type="number"
              value={formulaire.prix}
              onChange={(v) => setFormulaire({ ...formulaire, prix: v })}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Zone destination (gouvernorat)
              </label>
              <select
                value={formulaire.code_zone_destination}
                onChange={(e) => setFormulaire({ ...formulaire, code_zone_destination: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
              >
                <option value="">— Sélectionner —</option>
                {zones.map((z) => (
                  <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-400 -mt-2">
            La zone détermine quel livreur sera affecté en priorité (même gouvernorat que la destination).
          </p>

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
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date de livraison prévue</label>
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

          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={formulaire.affectation_auto}
              onChange={(e) => setFormulaire({ ...formulaire, affectation_auto: e.target.checked })}
              className="rounded text-primary focus:ring-primary"
            />
            Affecter automatiquement le livreur le plus proche
          </label>

          {erreur && <p className="text-danger text-sm">{erreur}</p>}

          <button
            type="submit"
            disabled={chargement}
            className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60"
          >
            {chargement ? "Création..." : "Créer la livraison"}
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
        type={type}
        required={requis}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
      />
    </div>
  );
}

function ModalApercuEtiquette({ livraison, onClose }) {
  const [apercu, setApercu] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [telechargementEnCours, setTelechargementEnCours] = useState(false);

  useEffect(() => {
    api.apercuEtiquette(livraison.id)
      .then(setApercu)
      .catch((err) => {
        console.error(err);
        setErreur(err.response?.data?.erreur || "Erreur lors de la génération de l'aperçu");
      })
      .finally(() => setChargement(false));
  }, [livraison.id]);

  async function gererTelecharger() {
    setTelechargementEnCours(true);
    try {
      await api.telechargerEtiquette(livraison.id, `etiquette_${livraison.code_suivi}.pdf`);
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la génération du PDF");
    } finally {
      setTelechargementEnCours(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-800">Aperçu de l'étiquette</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        {chargement ? (
          <p className="text-gray-400 text-sm text-center py-8">Génération de l'aperçu...</p>
        ) : erreur ? (
          <p className="text-danger text-sm text-center py-8">{erreur}</p>
        ) : (
          // Reproduit visuellement la mise en page de l'étiquette PDF
          // (mêmes proportions ~10x15cm) pour un aperçu fidèle avant impression.
          <div className="rounded-xl overflow-hidden border border-gray-200">
            <div className="bg-primary text-white px-4 py-3">
              <p className="font-bold text-sm tracking-wide">SUPRA DELIVERY</p>
              <p className="text-xs text-white/80">Étiquette de colis</p>
            </div>

            {apercu.code_zone_destination && (
              <div className="bg-primary/10 px-4 py-2">
                <p className="text-primary font-bold text-sm">ZONE : {apercu.code_zone_destination}</p>
              </div>
            )}

            <div className="p-4 bg-white">
              <img
                src={apercu.code_barre_image}
                alt="Code-barres du colis"
                className="w-full h-auto mb-2"
              />
              <p className="text-center font-bold text-sm text-gray-800 mb-3">{apercu.code_suivi}</p>

              <div className="bg-primary/5 rounded-lg text-center py-2 mb-3">
                <p className="text-primary font-bold text-sm">
                  PRIX : {Number(apercu.prix || 0).toFixed(3)} DT
                </p>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <p className="text-[10px] font-semibold text-gray-400 mb-1">DESTINATAIRE</p>
                <p className="font-semibold text-sm text-gray-800">{apercu.nom_destinataire}</p>
                <p className="text-sm text-gray-600">{apercu.telephone_destinataire}</p>
                <p className="text-xs text-gray-500 mt-1">{apercu.adresse_livraison}</p>
              </div>

              <div className="flex justify-between text-[10px] text-gray-400 mt-3 pt-3 border-t border-gray-100">
                <span>Créé le : {new Date(apercu.date_creation).toLocaleDateString("fr-FR")}</span>
                {apercu.date_livraison_prevue && (
                  <span>Prévu le : {new Date(apercu.date_livraison_prevue).toLocaleDateString("fr-FR")}</span>
                )}
              </div>

              <p className="text-[10px] text-gray-400 mt-2">
                Expéditeur : {apercu.nom_societe || "Supra Delivery"}
              </p>
            </div>
          </div>
        )}

        <button
          onClick={gererTelecharger}
          disabled={chargement || erreur || telechargementEnCours}
          className="w-full mt-4 flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60"
        >
          {telechargementEnCours ? "Génération du PDF..." : "Télécharger en PDF"}
        </button>
      </div>
    </div>
  );
}