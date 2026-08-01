import { useEffect, useState } from "react";
import { PackageCheck, Search, Warehouse } from "lucide-react";
import * as api from "../services/api";
import StatutBadge from "../components/StatutBadge";

export default function DepotPage() {
  const [enAttente, setEnAttente] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [codeSaisi, setCodeSaisi] = useState("");
  const [messageReception, setMessageReception] = useState(null);

  useEffect(() => {
    chargerDonnees();
  }, []);

  async function chargerDonnees() {
    setChargement(true);
    try {
      const [attente, dash] = await Promise.all([
        api.listerColisEnAttenteDepot(),
        api.dashboardDepotDuJour(),
      ]);
      setEnAttente(attente);
      setDashboard(dash);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  async function gererReception(e) {
    e.preventDefault();
    if (!codeSaisi.trim()) return;
    setMessageReception(null);
    try {
      await api.recevoirColisAuDepot(codeSaisi.trim());
      setMessageReception({ type: "succes", texte: `Colis ${codeSaisi} réceptionné au dépôt ✅` });
      setCodeSaisi("");
      chargerDonnees();
    } catch (err) {
      setMessageReception({
        type: "erreur",
        texte: err.response?.data?.erreur || "Erreur lors de la réception du colis",
      });
    }
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-1 flex items-center gap-2">
          <Warehouse className="text-primary" size={26} /> Dépôt
        </h1>
        <p className="text-gray-500">Réception des colis et suivi du jour, toutes sociétés confondues</p>
      </div>

      {/* Cartes stats du jour */}
      {dashboard && (
        <div className="grid grid-cols-3 gap-5 mb-5">
          <CarteStat titre="Colis créés aujourd'hui" valeur={dashboard.totaux.total_colis_jour} couleur="text-primary bg-primary/10" />
          <CarteStat titre="À livrer aujourd'hui" valeur={dashboard.totaux.a_livrer_aujourdhui} couleur="text-warning bg-warning/10" />
          <CarteStat titre="Livrés aujourd'hui" valeur={dashboard.totaux.livres_aujourdhui} couleur="text-success bg-success/10" />
        </div>
      )}
      {dashboard && (
        <div className="grid grid-cols-3 gap-5 mb-8">
          <CarteStat titre="En attente de dépôt" valeur={dashboard.totaux.en_attente_depot} couleur="text-info bg-info/10" />
          <CarteStat titre="Montant total du jour" valeur={`${Number(dashboard.totaux.montant_total_jour || 0).toFixed(3)} DT`} couleur="text-primary bg-primary/10" />
          <CarteStat titre="Montant total général" valeur={`${Number(dashboard.totaux.montant_total_general || 0).toFixed(3)} DT`} couleur="text-primary bg-primary/10" />
        </div>
      )}

      {/* Formulaire de réception */}
      <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
        <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <PackageCheck size={18} className="text-primary" /> Réceptionner un colis
        </h2>
        <p className="text-sm text-gray-500 mb-4">
          Scanne le code-barres du colis ou saisis le code de suivi manuellement pour
          confirmer son arrivée physique au dépôt Supra Delivery.
        </p>
        <form onSubmit={gererReception} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              value={codeSaisi}
              onChange={(e) => setCodeSaisi(e.target.value)}
              placeholder="Ex: APX-2026-00123"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
            />
          </div>
          <button
            type="submit"
            className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-xl font-medium transition"
          >
            Réceptionner
          </button>
        </form>
        {messageReception && (
          <p className={`text-sm mt-3 ${messageReception.type === "succes" ? "text-success" : "text-danger"}`}>
            {messageReception.texte}
          </p>
        )}
      </div>

      {/* Sociétés - totaux du jour */}
      {dashboard && dashboard.par_societe.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-8">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-700">Total de colis du jour par société</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-left">
                <th className="px-6 py-3 font-medium">Société</th>
                <th className="px-6 py-3 font-medium">En attente</th>
                <th className="px-6 py-3 font-medium">Livrés</th>
                <th className="px-6 py-3 font-medium">Annulés</th>
                <th className="px-6 py-3 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.par_societe.map((s) => (
                <tr key={s.id_societe} className="border-t border-gray-100">
                  <td className="px-6 py-3 font-medium text-gray-800">{s.nom_societe}</td>
                  <td className="px-6 py-3 text-gray-600">{s.colis_en_attente}</td>
                  <td className="px-6 py-3 text-gray-600">{s.colis_livres}</td>
                  <td className="px-6 py-3 text-gray-600">{s.colis_annules}</td>
                  <td className="px-6 py-3 font-semibold text-gray-800">{s.total_colis_jour}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Colis en attente de réception physique */}
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-700">Colis annoncés, en attente de réception au dépôt</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-gray-500 text-left">
              <th className="px-6 py-3 font-medium">Code</th>
              <th className="px-6 py-3 font-medium">Société</th>
              <th className="px-6 py-3 font-medium">Destinataire</th>
              <th className="px-6 py-3 font-medium">Statut colis</th>
              <th className="px-6 py-3 font-medium">Créé le</th>
            </tr>
          </thead>
          <tbody>
            {chargement ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400">Chargement...</td></tr>
            ) : enAttente.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400">Aucun colis en attente de réception</td></tr>
            ) : (
              enAttente.map((c) => (
                <tr key={c.id} className="border-t border-gray-100 hover:bg-gray-50/50">
                  <td className="px-6 py-4 font-medium text-gray-800">{c.code_suivi}</td>
                  <td className="px-6 py-4 text-gray-600">{c.nom_societe || "—"}</td>
                  <td className="px-6 py-4 text-gray-600">{c.nom_destinataire}</td>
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

function CarteStat({ titre, valeur, couleur }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-5">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${couleur}`}>
        <PackageCheck size={22} />
      </div>
      <p className="text-2xl font-bold text-gray-800">{valeur ?? 0}</p>
      <p className="text-sm text-gray-500">{titre}</p>
    </div>
  );
}
