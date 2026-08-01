import { useEffect, useState } from "react";
import { Plus, X, Bike, Car, Truck as TruckIcon, MapPinned, Check, Ban, Star, Package, TrendingUp } from "lucide-react";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import * as api from "../services/api";
import StatutBadge from "../components/StatutBadge";

const ICONES_VEHICULE = { moto: Bike, voiture: Car, camionnette: TruckIcon, velo: Bike };

const iconeLivreur = new L.DivIcon({
  html: `<div style="background:#6A1FB0;width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
  className: "",
  iconSize: [16, 16],
});

export default function LivreursPage() {
  const [livreurs, setLivreurs] = useState([]);
  const [zones, setZones] = useState([]);
  const [demandesZone, setDemandesZone] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [livreurSelectionne, setLivreurSelectionne] = useState(null);
  const [filtreZone, setFiltreZone] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("");

  useEffect(() => {
    chargerLivreurs();
    api.listerZones().then(setZones).catch(console.error);
    chargerDemandesZone();
  }, []);

  async function chargerLivreurs() {
    setChargement(true);
    try {
      const data = await api.listerLivreurs();
      setLivreurs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  async function chargerDemandesZone() {
    try {
      setDemandesZone(await api.listerDemandesZoneEnAttente());
    } catch (err) {
      console.error(err);
    }
  }

  async function gererValidationZone(id) {
    try {
      await api.validerDemandeZone(id);
      chargerDemandesZone();
      chargerLivreurs();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la validation");
    }
  }

  async function gererRefusZone(id) {
    const motif = window.prompt("Motif du refus (optionnel) :") || "";
    try {
      await api.refuserDemandeZone(id, motif);
      chargerDemandesZone();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors du refus");
    }
  }

  const livreursFiltres = livreurs.filter((l) => {
    if (filtreZone && l.code_zone !== filtreZone) return false;
    if (filtreStatut && l.statut !== filtreStatut) return false;
    return true;
  });

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">Livreurs</h1>
          <p className="text-gray-500">Gérer la flotte de livreurs</p>
        </div>
        <button
          onClick={() => setModalOuvert(true)}
          className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-medium transition"
        >
          <Plus size={18} />
          Nouveau livreur
        </button>
      </div>

      {demandesZone.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <MapPinned size={16} className="text-warning" />
            <h2 className="font-semibold text-gray-700">
              Demandes de changement de zone ({demandesZone.length})
            </h2>
          </div>
          <div className="space-y-2">
            {demandesZone.map((d) => (
              <div key={d.id} className="flex items-center justify-between bg-warning/5 border border-warning/20 rounded-xl px-5 py-3">
                <div>
                  <p className="font-medium text-gray-800">{d.prenom} {d.nom}</p>
                  <p className="text-xs text-gray-500">
                    {d.ancienne_zone || "—"} → <strong>{d.nouvelle_zone_demandee}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => gererValidationZone(d.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-success bg-success/10 hover:bg-success/20 px-3 py-2 rounded-lg transition">
                    <Check size={14} /> Valider
                  </button>
                  <button onClick={() => gererRefusZone(d.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger bg-danger/10 hover:bg-danger/20 px-3 py-2 rounded-lg transition">
                    <Ban size={14} /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 mb-5">
        <select value={filtreZone} onChange={(e) => setFiltreZone(e.target.value)}
          className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white">
          <option value="">Toutes les zones</option>
          {zones.map((z) => <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>)}
        </select>
        <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)}
          className="px-4 py-2 rounded-xl text-sm border border-gray-200 bg-white">
          <option value="">Tous les statuts</option>
          <option value="disponible">Disponible</option>
          <option value="en_livraison">En mission</option>
          <option value="pause">En pause</option>
          <option value="hors_ligne">Hors ligne</option>
        </select>
      </div>

      {chargement ? (
        <p className="text-gray-400">Chargement...</p>
      ) : livreursFiltres.length === 0 ? (
        <p className="text-gray-400">Aucun livreur ne correspond à ces filtres</p>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {livreursFiltres.map((l) => {
            const Icone = ICONES_VEHICULE[l.type_vehicule] || Bike;
            return (
              <button
                key={l.id}
                onClick={() => setLivreurSelectionne(l)}
                className="text-left bg-white rounded-2xl shadow-sm p-5 hover:shadow-md transition"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Icone className="text-primary" size={22} />
                  </div>
                  <StatutBadge statut={l.statut} />
                </div>
                <h3 className="font-semibold text-gray-800">
                  {l.prenom} {l.nom}
                </h3>
                <p className="text-xs font-mono text-primary/70 mb-0.5">{l.code_livreur || "—"}</p>
                <p className="text-sm text-gray-500 mb-3">{l.telephone}</p>
                <div className="flex items-center justify-between text-sm text-gray-500 border-t border-gray-100 pt-3">
                  <span>{l.type_vehicule}</span>
                  <span>{l.nom_gouvernorat || "—"}</span>
                  <span>⭐ {l.note_moyenne || "5.0"}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {modalOuvert && (
        <ModalCreerLivreur
          onClose={() => setModalOuvert(false)}
          onCree={() => {
            setModalOuvert(false);
            chargerLivreurs();
          }}
        />
      )}

      {livreurSelectionne && (
        <ModalDetailLivreur
          livreurId={livreurSelectionne.id}
          zones={zones}
          onClose={() => setLivreurSelectionne(null)}
          onMaj={chargerLivreurs}
        />
      )}
    </div>
  );
}

function ModalDetailLivreur({ livreurId, zones, onClose, onMaj }) {
  const [detail, setDetail] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    chargerDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [livreurId]);

  async function chargerDetail() {
    setChargement(true);
    setErreur(null);
    try {
      setDetail(await api.detailLivreur(livreurId));
    } catch (err) {
      console.error(err);
      setErreur(err.response?.data?.erreur || "Erreur lors du chargement de la fiche livreur");
    } finally {
      setChargement(false);
    }
  }

  async function gererActivation() {
    try {
      await api.basculerActivationLivreur(livreurId);
      chargerDetail();
      onMaj();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur");
    }
  }

  async function gererChangementZone(e) {
    try {
      await api.changerZoneLivreur(livreurId, e.target.value);
      chargerDetail();
      onMaj();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur");
    }
  }

  const Icone = detail ? (ICONES_VEHICULE[detail.type_vehicule] || Bike) : Bike;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-800">Fiche livreur</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        {chargement ? (
          <p className="text-gray-400">Chargement...</p>
        ) : erreur ? (
          <div className="text-center py-6">
            <p className="text-danger text-sm mb-3">{erreur}</p>
            <button onClick={chargerDetail} className="text-primary text-sm font-semibold hover:underline">
              Réessayer
            </button>
          </div>
        ) : !detail ? (
          <p className="text-gray-400">Aucune donnée trouvée pour ce livreur</p>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                <Icone className="text-primary" size={26} />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-gray-800 text-lg">{detail.prenom} {detail.nom}</h3>
                <p className="text-sm text-gray-500">{detail.telephone} · {detail.email}</p>
                <p className="text-xs font-mono text-primary/70">{detail.code_livreur}</p>
              </div>
              <StatutBadge statut={detail.statut} />
            </div>

            <div className="grid grid-cols-4 gap-3">
              <MiniStat icone={Package} label="Total" valeur={detail.statistiques.total_livraisons} />
              <MiniStat icone={TrendingUp} label="En cours" valeur={detail.statistiques.en_cours} couleur="text-info" />
              <MiniStat icone={Check} label="Livrées" valeur={detail.statistiques.livrees} couleur="text-success" />
              <MiniStat icone={Star} label="Taux réussite" valeur={detail.statistiques.taux_reussite !== null ? `${detail.statistiques.taux_reussite}%` : "—"} couleur="text-primary" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Véhicule</label>
                <p className="text-sm text-gray-700">{detail.type_vehicule} — {detail.matricule_voiture || "—"}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Zone actuelle</label>
                <select
                  value={detail.code_zone || ""}
                  onChange={gererChangementZone}
                  className="w-full px-3 py-1.5 rounded-lg border border-gray-300 text-sm outline-none focus:border-primary"
                >
                  <option value="">— Aucune —</option>
                  {zones.map((z) => <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>)}
                </select>
              </div>
            </div>

            {detail.lat && detail.lng && (
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">Position actuelle</label>
                <div className="rounded-xl overflow-hidden border border-gray-200" style={{ height: 160 }}>
                  <MapContainer center={[detail.lat, detail.lng]} zoom={13} style={{ height: "100%", width: "100%" }}>
                    <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <Marker position={[detail.lat, detail.lng]} icon={iconeLivreur} />
                  </MapContainer>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-2">Dernières missions</label>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {detail.dernieres_missions.length === 0 ? (
                  <p className="text-sm text-gray-400">Aucune mission pour le moment</p>
                ) : (
                  detail.dernieres_missions.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-sm bg-gray-50 rounded-lg px-3 py-2">
                      <span className="font-mono text-xs text-gray-500">{m.code_suivi}</span>
                      <span className="text-gray-600 flex-1 px-3 truncate">{m.nom_destinataire}</span>
                      <StatutBadge statut={m.statut} />
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={gererActivation}
              className={`w-full font-semibold py-2.5 rounded-xl transition ${
                detail.statut === "hors_ligne"
                  ? "bg-success/10 text-success hover:bg-success/20"
                  : "bg-danger/10 text-danger hover:bg-danger/20"
              }`}
            >
              {detail.statut === "hors_ligne" ? "Réactiver ce livreur" : "Désactiver ce livreur (le passer hors ligne)"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function MiniStat({ icone: Icone, label, valeur, couleur = "text-gray-800" }) {
  return (
    <div className="bg-gray-50 rounded-xl p-3 text-center">
      <Icone size={16} className={`mx-auto mb-1 ${couleur}`} />
      <p className={`font-bold text-lg ${couleur}`}>{valeur}</p>
      <p className="text-xs text-gray-400">{label}</p>
    </div>
  );
}

function ModalCreerLivreur({ onClose, onCree }) {
  const [formulaire, setFormulaire] = useState({
    nom: "",
    prenom: "",
    email: "",
    telephone: "",
    mot_de_passe: "",
    type_vehicule: "moto",
    code_zone: "",
    carte_grise: "",
    matricule_voiture: "",
  });
  const [zones, setZones] = useState([]);
  const [erreurZones, setErreurZones] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    api.listerZones()
      .then((data) => {
        setZones(data);
        if (data.length === 0) {
          setErreurZones(
            "Aucune zone trouvée. Vérifie que la migration SQL (migration_supra_delivery.sql) a bien été exécutée sur ta base."
          );
        }
      })
      .catch((err) => {
        console.error(err);
        setErreurZones(
          err.response?.data?.erreur ||
            "Impossible de charger les zones. Vérifie que le backend est bien démarré et que la migration SQL a été exécutée."
        );
      });
  }, []);

  async function gererSoumission(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      // "Immatriculation" et "Matricule voiture" désignent la même chose
      // (le numéro de plaque du véhicule) — un seul champ affiché à
      // l'utilisateur, mais on renseigne les deux colonnes en base pour
      // rester compatible avec le code existant qui lit `immatriculation`.
      await api.inscription({
        ...formulaire,
        immatriculation: formulaire.matricule_voiture,
        role: "livreur",
      });
      onCree();
    } catch (err) {
      setErreur(err.response?.data?.erreur || "Erreur lors de la création");
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-800">Nouveau livreur</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={gererSoumission} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Champ
              label="Prénom"
              value={formulaire.prenom}
              onChange={(v) => setFormulaire({ ...formulaire, prenom: v })}
              requis
            />
            <Champ
              label="Nom"
              value={formulaire.nom}
              onChange={(v) => setFormulaire({ ...formulaire, nom: v })}
              requis
            />
          </div>
          <Champ
            label="Email"
            type="email"
            value={formulaire.email}
            onChange={(v) => setFormulaire({ ...formulaire, email: v })}
            requis
          />
          <Champ
            label="Téléphone"
            value={formulaire.telephone}
            onChange={(v) => setFormulaire({ ...formulaire, telephone: v })}
          />
          <Champ
            label="Mot de passe"
            type="password"
            value={formulaire.mot_de_passe}
            onChange={(v) => setFormulaire({ ...formulaire, mot_de_passe: v })}
            requis
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Type de véhicule
            </label>
            <select
              value={formulaire.type_vehicule}
              onChange={(e) => setFormulaire({ ...formulaire, type_vehicule: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
            >
              <option value="moto">Moto</option>
              <option value="voiture">Voiture</option>
              <option value="velo">Vélo</option>
              <option value="camionnette">Camionnette</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Zone / Gouvernorat
            </label>
            <select
              required
              value={formulaire.code_zone}
              onChange={(e) => setFormulaire({ ...formulaire, code_zone: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
            >
              <option value="">— Sélectionner —</option>
              {zones.map((z) => (
                <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>
              ))}
            </select>
            {erreurZones ? (
              <p className="text-xs text-danger mt-1">{erreurZones}</p>
            ) : (
              <p className="text-xs text-gray-400 mt-1">
                Détermine les livraisons affectées en priorité à ce livreur.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Champ
              label="Carte grise (n° document)"
              value={formulaire.carte_grise}
              onChange={(v) => setFormulaire({ ...formulaire, carte_grise: v })}
            />
            <Champ
              label="Matricule / immatriculation véhicule"
              value={formulaire.matricule_voiture}
              onChange={(v) => setFormulaire({ ...formulaire, matricule_voiture: v })}
            />
          </div>

          {erreur && <p className="text-danger text-sm">{erreur}</p>}

          <button
            type="submit"
            disabled={chargement}
            className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60"
          >
            {chargement ? "Création..." : "Créer le livreur"}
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