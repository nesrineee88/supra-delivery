import { useEffect, useState } from "react";
import { Receipt, Download, Loader2, Building2, X } from "lucide-react";
import * as api from "../services/api";

const NOMS_MOIS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export default function FacturationPage() {
  const [factures, setFactures] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [generation, setGeneration] = useState(false);
  const [mois, setMois] = useState(new Date().getMonth() === 0 ? 12 : new Date().getMonth());
  const [annee, setAnnee] = useState(new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear());
  const [societeContrat, setSocieteContrat] = useState(null);

  useEffect(() => {
    chargerTout();
  }, []);

  async function chargerTout() {
    setChargement(true);
    try {
      const [f, s] = await Promise.all([api.listerFacturesMensuelles(), api.listerSocietes()]);
      setFactures(f);
      setSocietes(s);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  async function gererGeneration() {
    setGeneration(true);
    try {
      const resultat = await api.genererFacturesMensuelles(mois, annee);
      alert(`${resultat.nombre_factures_generees} facture(s) générée(s) pour ${NOMS_MOIS[mois - 1]} ${annee}`);
      chargerTout();
    } catch (err) {
      alert(err.response?.data?.erreur || "Erreur lors de la génération");
    } finally {
      setGeneration(false);
    }
  }

  async function gererTelechargement(facture) {
    try {
      await api.telechargerFactureMensuelle(facture.id, `facture_${facture.nom_societe}_${facture.mois}_${facture.annee}.pdf`);
    } catch (err) {
      alert("Erreur lors du téléchargement");
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">Facturation</h1>
          <p className="text-gray-500">Facturation mensuelle automatique et contrats par société</p>
        </div>
      </div>

      {/* Génération mensuelle */}
      <div className="bg-white rounded-2xl shadow-sm p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Receipt className="text-primary" size={18} />
          <h2 className="font-semibold text-gray-800">Générer les factures du mois</h2>
        </div>
        <div className="flex items-end gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Mois</label>
            <select value={mois} onChange={(e) => setMois(Number(e.target.value))}
              className="px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none">
              {NOMS_MOIS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Année</label>
            <input type="number" value={annee} onChange={(e) => setAnnee(Number(e.target.value))}
              className="w-28 px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none" />
          </div>
          <button onClick={gererGeneration} disabled={generation}
            className="flex items-center gap-2 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-medium transition disabled:opacity-50">
            {generation ? <Loader2 size={16} className="animate-spin" /> : <Receipt size={16} />}
            {generation ? "Génération..." : "Générer les factures"}
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-3">
          Génère automatiquement une facture PDF pour chaque société ayant eu au moins une livraison
          sur la période choisie, avec application de la remise contractuelle si le seuil de volume est atteint.
        </p>
      </div>

      {/* Contrats par société */}
      <div className="bg-white rounded-2xl shadow-sm p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="text-primary" size={18} />
          <h2 className="font-semibold text-gray-800">Contrats / tarifs négociés</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {societes.map((s) => (
            <button
              key={s.id_societe}
              onClick={() => setSocieteContrat(s)}
              className="text-left border border-gray-200 hover:border-primary rounded-xl px-4 py-3 transition"
            >
              <p className="font-medium text-gray-800 text-sm">{s.nom_societe}</p>
              <p className="text-xs text-gray-400">Définir un seuil de remise</p>
            </button>
          ))}
        </div>
      </div>

      {/* Historique des factures générées */}
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-left">
              <th className="px-6 py-3 font-medium">Société</th>
              <th className="px-6 py-3 font-medium">Période</th>
              <th className="px-6 py-3 font-medium">Nb colis</th>
              <th className="px-6 py-3 font-medium">Montant brut</th>
              <th className="px-6 py-3 font-medium">Remise</th>
              <th className="px-6 py-3 font-medium">Montant net</th>
              <th className="px-6 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {chargement ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : factures.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-400">Aucune facture générée pour le moment</td></tr>
            ) : (
              factures.map((f) => (
                <tr key={f.id} className="border-t border-gray-100 hover:bg-gray-50/50">
                  <td className="px-6 py-4 font-medium text-gray-800">{f.nom_societe}</td>
                  <td className="px-6 py-4 text-gray-600">{NOMS_MOIS[f.mois - 1]} {f.annee}</td>
                  <td className="px-6 py-4 text-gray-600">{f.nombre_colis}</td>
                  <td className="px-6 py-4 text-gray-600">{Number(f.montant_brut).toFixed(3)} DT</td>
                  <td className="px-6 py-4 text-gray-600">
                    {Number(f.remise_pourcentage_appliquee) > 0 ? `-${f.remise_pourcentage_appliquee}%` : "—"}
                  </td>
                  <td className="px-6 py-4 font-semibold text-primary">{Number(f.montant_net).toFixed(3)} DT</td>
                  <td className="px-6 py-4">
                    <button onClick={() => gererTelechargement(f)} className="text-gray-400 hover:text-primary transition">
                      <Download size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {societeContrat && (
        <ModalContratSociete societe={societeContrat} onClose={() => setSocieteContrat(null)} />
      )}
    </div>
  );
}

function ModalContratSociete({ societe, onClose }) {
  const [seuil, setSeuil] = useState(0);
  const [remise, setRemise] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);

  useEffect(() => {
    api.obtenirContratSociete(societe.id_societe)
      .then((c) => {
        setSeuil(c.seuil_volume_mensuel || 0);
        setRemise(c.remise_pourcentage || 0);
      })
      .catch(console.error)
      .finally(() => setChargement(false));
  }, [societe.id_societe]);

  async function gererEnregistrement() {
    setEnregistrement(true);
    try {
      await api.definirContratSociete(societe.id_societe, seuil, remise);
      onClose();
    } catch (err) {
      alert("Erreur lors de l'enregistrement du contrat");
    } finally {
      setEnregistrement(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-800">Contrat — {societe.nom_societe}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        {chargement ? (
          <p className="text-gray-400 text-center py-6">Chargement...</p>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Seuil de volume mensuel (nombre de colis)
              </label>
              <input type="number" value={seuil} onChange={(e) => setSeuil(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none" />
              <p className="text-xs text-gray-400 mt-1">
                La remise s'applique automatiquement si le volume du mois atteint ce seuil.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Remise (%)</label>
              <input type="number" step="0.5" value={remise} onChange={(e) => setRemise(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none" />
            </div>
            <button onClick={gererEnregistrement} disabled={enregistrement}
              className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60">
              {enregistrement ? "Enregistrement..." : "Enregistrer le contrat"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
