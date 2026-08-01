import { useEffect, useState } from "react";
import { Plus, X, Building2, FileDown, ChevronLeft, Clock, Check, Ban } from "lucide-react";
import * as api from "../services/api";
import StatutBadge from "../components/StatutBadge";

const MOIS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export default function SocietesPage() {
  const [societes, setSocietes] = useState([]);
  const [enAttente, setEnAttente] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [modalOuvert, setModalOuvert] = useState(false);
  const [societeSelectionnee, setSocieteSelectionnee] = useState(null);
  const [societeARefuser, setSocieteARefuser] = useState(null);

  useEffect(() => {
    chargerSocietes();
  }, []);

  async function chargerSocietes() {
    setChargement(true);
    try {
      const [data, attente] = await Promise.all([
        api.listerSocietes(),
        api.listerSocietesEnAttente(),
      ]);
      setSocietes(data);
      setEnAttente(attente);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  async function gererValidation(id) {
    try {
      await api.validerSociete(id);
      chargerSocietes();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la validation");
    }
  }

  async function gererRefus(id, motif) {
    try {
      await api.refuserSociete(id, motif);
      setSocieteARefuser(null);
      chargerSocietes();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors du refus");
    }
  }

  if (societeSelectionnee) {
    return (
      <DetailSociete
        societe={societeSelectionnee}
        onRetour={() => setSocieteSelectionnee(null)}
      />
    );
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">Sociétés partenaires</h1>
          <p className="text-gray-500">Entreprises qui travaillent avec Supra Delivery</p>
        </div>
        <button
          onClick={() => setModalOuvert(true)}
          className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-medium transition"
        >
          <Plus size={18} />
          Nouvelle société
        </button>
      </div>

      {enAttente.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Clock size={16} className="text-warning" />
            <h2 className="font-semibold text-gray-700">
              Comptes en attente de validation ({enAttente.length})
            </h2>
          </div>
          <div className="space-y-2">
            {enAttente.map((s) => (
              <div
                key={s.id_societe}
                className="flex items-center justify-between bg-warning/5 border border-warning/20 rounded-xl px-5 py-3"
              >
                <div>
                  <p className="font-medium text-gray-800">{s.nom_societe}</p>
                  <p className="text-xs text-gray-500">
                    {s.contact_nom} · {s.email} {s.contact_tel ? `· ${s.contact_tel}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => gererValidation(s.id_societe)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-success bg-success/10 hover:bg-success/20 px-3 py-2 rounded-lg transition"
                  >
                    <Check size={14} /> Valider
                  </button>
                  <button
                    onClick={() => setSocieteARefuser(s)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger bg-danger/10 hover:bg-danger/20 px-3 py-2 rounded-lg transition"
                  >
                    <Ban size={14} /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {chargement ? (
        <p className="text-gray-400">Chargement...</p>
      ) : societes.length === 0 ? (
        <p className="text-gray-400">Aucune société partenaire enregistrée</p>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {societes.map((s) => (
            <button
              key={s.id_societe}
              onClick={() => setSocieteSelectionnee(s)}
              className="text-left bg-white rounded-2xl shadow-sm p-5 hover:shadow-md transition"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Building2 className="text-primary" size={22} />
                </div>
                <span className="text-xs font-semibold text-gray-400">{s.code_zone || "—"}</span>
              </div>
              <h3 className="font-semibold text-gray-800">{s.nom_societe}</h3>
              <p className="text-sm text-gray-500 mb-3">{s.contact_tel || s.email || "—"}</p>
              <div className="flex items-center justify-between text-sm text-gray-500 border-t border-gray-100 pt-3">
                <span>{s.colis_en_cours || 0} en cours</span>
                <span>{s.colis_livres || 0} livrés</span>
                <span>{s.total_colis || 0} total</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {modalOuvert && (
        <ModalCreerSociete
          onClose={() => setModalOuvert(false)}
          onCree={() => {
            setModalOuvert(false);
            chargerSocietes();
          }}
        />
      )}

      {societeARefuser && (
        <ModalRefuserSociete
          societe={societeARefuser}
          onClose={() => setSocieteARefuser(null)}
          onConfirmer={(motif) => gererRefus(societeARefuser.id_societe, motif)}
        />
      )}
    </div>
  );
}

function ModalRefuserSociete({ societe, onClose, onConfirmer }) {
  const [motif, setMotif] = useState("");
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-800">Refuser {societe.nom_societe}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Motif (optionnel, envoyé par email)</label>
        <textarea
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          rows={3}
          className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none mb-4"
        />
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 text-sm text-gray-500 hover:text-gray-700 py-2.5">
            Annuler
          </button>
          <button
            onClick={() => onConfirmer(motif)}
            className="flex-1 bg-danger hover:bg-danger/90 text-white font-semibold py-2.5 rounded-xl transition"
          >
            Confirmer le refus
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailSociete({ societe, onRetour }) {
  const [colis, setColis] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [filtreAnnee, setFiltreAnnee] = useState(new Date().getFullYear());
  const [filtreMois, setFiltreMois] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("");

  useEffect(() => {
    chargerHistorique();
  }, [filtreAnnee, filtreMois, filtreStatut]);

  async function chargerHistorique() {
    setChargement(true);
    try {
      const filtres = {};
      if (filtreAnnee) filtres.annee = filtreAnnee;
      if (filtreMois) filtres.mois = filtreMois;
      if (filtreStatut) filtres.statut = filtreStatut;
      const data = await api.historiqueSociete(societe.id_societe, filtres);
      setColis(data);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  async function gererExportPdf() {
    try {
      const filtres = {};
      if (filtreAnnee) filtres.annee = filtreAnnee;
      if (filtreMois) filtres.mois = filtreMois;
      if (filtreStatut) filtres.statut = filtreStatut;
      await api.telechargerHistoriquePdf(
        societe.id_societe,
        filtres,
        `historique_${societe.nom_societe.replace(/\s+/g, "_")}.pdf`
      );
    } catch (err) {
      console.error(err);
      alert("Erreur lors de l'export PDF");
    }
  }

  const anneesDisponibles = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  return (
    <div className="p-8">
      <button
        onClick={onRetour}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6"
      >
        <ChevronLeft size={16} /> Retour aux sociétés
      </button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">{societe.nom_societe}</h1>
          <p className="text-gray-500">
            {societe.contact_nom ? `${societe.contact_nom} · ` : ""}
            {societe.contact_tel || societe.email || ""}
          </p>
        </div>
        <button
          onClick={gererExportPdf}
          className="flex items-center gap-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2.5 rounded-xl font-medium transition"
        >
          <FileDown size={16} /> Export PDF
        </button>
      </div>

      <div className="flex gap-3 mb-5">
        <select
          value={filtreAnnee}
          onChange={(e) => setFiltreAnnee(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-300 text-sm"
        >
          {anneesDisponibles.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select
          value={filtreMois}
          onChange={(e) => setFiltreMois(e.target.value)}
          className="px-4 py-2 rounded-xl border border-gray-300 text-sm"
        >
          <option value="">Tous les mois</option>
          {MOIS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
        <div className="flex gap-2">
          {[
            { valeur: "", libelle: "Tous" },
            { valeur: "en_cours", libelle: "En cours" },
            { valeur: "livree", libelle: "Livrés" },
            { valeur: "annulee", libelle: "Annulés" },
          ].map((f) => (
            <button
              key={f.valeur}
              onClick={() => setFiltreStatut(f.valeur)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                filtreStatut === f.valeur ? "bg-primary text-white" : "bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              {f.libelle}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-left">
              <th className="px-6 py-3 font-medium">Code colis</th>
              <th className="px-6 py-3 font-medium">Destinataire</th>
              <th className="px-6 py-3 font-medium">Destination</th>
              <th className="px-6 py-3 font-medium">Prix</th>
              <th className="px-6 py-3 font-medium">Statut</th>
              <th className="px-6 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {chargement ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : colis.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-400">Aucun colis pour cette période</td></tr>
            ) : (
              colis.map((c) => (
                <tr key={c.id} className="border-t border-gray-100 hover:bg-gray-50/50">
                  <td className="px-6 py-4 font-medium text-gray-800">{c.code_suivi}</td>
                  <td className="px-6 py-4 text-gray-600">{c.nom_destinataire}</td>
                  <td className="px-6 py-4 text-gray-500 max-w-[200px] truncate">{c.adresse_livraison}</td>
                  <td className="px-6 py-4 text-gray-600">{Number(c.prix || 0).toFixed(3)} DT</td>
                  <td className="px-6 py-4"><StatutBadge statut={c.statut} /></td>
                  <td className="px-6 py-4 text-gray-500">
                    {new Date(c.date_creation).toLocaleDateString("fr-FR")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ModalCreerSociete({ onClose, onCree }) {
  const [formulaire, setFormulaire] = useState({
    nom_societe: "",
    matricule_fiscal: "",
    contact_nom: "",
    contact_tel: "",
    email: "",
    adresse: "",
    code_zone: "",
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
      await api.creerSociete(formulaire);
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
          <h2 className="text-lg font-bold text-gray-800">Nouvelle société partenaire</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={gererSoumission} className="space-y-4">
          <Champ
            label="Nom de la société"
            value={formulaire.nom_societe}
            onChange={(v) => setFormulaire({ ...formulaire, nom_societe: v })}
            requis
          />
          <Champ
            label="Matricule fiscal de la société"
            value={formulaire.matricule_fiscal}
            onChange={(v) => setFormulaire({ ...formulaire, matricule_fiscal: v })}
            placeholder="Ex: 1234567A/A/M/000"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Personne à contacter
            </label>
            <input
              type="text"
              value={formulaire.contact_nom}
              onChange={(e) => setFormulaire({ ...formulaire, contact_nom: e.target.value })}
              placeholder="Nom et prénom de la personne à contacter dans la société"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
            />
            <p className="text-xs text-gray-400 mt-1">
              Ce n'est pas un document — juste le nom de ton interlocuteur chez ce partenaire.
            </p>
          </div>
          <Champ
            label="Téléphone du contact"
            value={formulaire.contact_tel}
            onChange={(v) => setFormulaire({ ...formulaire, contact_tel: v })}
          />
          <Champ
            label="Email"
            type="email"
            value={formulaire.email}
            onChange={(v) => setFormulaire({ ...formulaire, email: v })}
          />
          <Champ
            label="Adresse"
            value={formulaire.adresse}
            onChange={(v) => setFormulaire({ ...formulaire, adresse: v })}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Zone / Gouvernorat</label>
            <select
              value={formulaire.code_zone}
              onChange={(e) => setFormulaire({ ...formulaire, code_zone: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
            >
              <option value="">— Sélectionner —</option>
              {zones.map((z) => (
                <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>
              ))}
            </select>
            {erreurZones && <p className="text-xs text-danger mt-1">{erreurZones}</p>}
          </div>

          {erreur && <p className="text-danger text-sm">{erreur}</p>}

          <button
            type="submit"
            disabled={chargement}
            className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60"
          >
            {chargement ? "Création..." : "Créer la société"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Champ({ label, value, onChange, requis, type = "text", placeholder }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <input
        type={type}
        required={requis}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
      />
    </div>
  );
}