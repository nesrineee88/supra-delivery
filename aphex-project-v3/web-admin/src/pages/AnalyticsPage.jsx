import { useEffect, useState } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { MapContainer, TileLayer, CircleMarker, Tooltip as MapTooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { TrendingUp, AlertTriangle, Package, Clock, DollarSign, Percent } from "lucide-react";
import * as api from "../services/api";

export default function AnalyticsPage() {
  const [dashboard, setDashboard] = useState(null);
  const [chaleur, setChaleur] = useState([]);
  const [prevision, setPrevision] = useState(null);
  const [alertes, setAlertes] = useState(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    chargerTout();
  }, []);

  async function chargerTout() {
    setChargement(true);
    try {
      const [d, c, p, a] = await Promise.all([
        api.dashboardAnalyticsGlobal(),
        api.carteChaleurZones(),
        api.previsionCharge(),
        api.listerAlertes(),
      ]);
      setDashboard(d);
      setChaleur(c);
      setPrevision(p);
      setAlertes(a);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  if (chargement) {
    return <div className="p-8 text-gray-400">Chargement des statistiques...</div>;
  }

  const perf = dashboard?.performance_globale || {};
  const maxColisZone = Math.max(1, ...chaleur.map((z) => Number(z.nombre_colis)));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">Analytics</h1>
        <p className="text-gray-500">Vue d'ensemble globale de la plateforme</p>
      </div>

      {alertes && alertes.total_alertes > 0 && (
        <div className="bg-warning/10 border border-warning/20 rounded-2xl p-5 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="text-warning" size={18} />
            <h2 className="font-semibold text-gray-800">{alertes.total_alertes} alerte(s) active(s)</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {alertes.colis_bloques.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-600 mb-2">
                  Colis bloqués ({alertes.colis_bloques.length})
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {alertes.colis_bloques.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex items-center justify-between text-xs bg-white rounded-lg px-3 py-2">
                      <span className="font-medium">{c.code_suivi}</span>
                      <span className="text-gray-500">{c.nom_societe || "—"}</span>
                      <span className="text-warning font-semibold">{c.heures_ecoulees}h</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {alertes.livreurs_inactifs.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-600 mb-2">
                  Livreurs inactifs ({alertes.livreurs_inactifs.length})
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {alertes.livreurs_inactifs.slice(0, 5).map((l) => (
                    <div key={l.id} className="flex items-center justify-between text-xs bg-white rounded-lg px-3 py-2">
                      <span className="font-medium">{l.prenom} {l.nom}</span>
                      <span className="text-danger font-semibold">
                        {l.minutes_ecoulees !== null ? `${l.minutes_ecoulees} min` : "jamais connecté"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cartes de performance */}
      <div className="grid grid-cols-5 gap-4 mb-6">
        <CarteStat titre="Total livraisons" valeur={perf.total_livraisons} icone={Package} />
        <CarteStat titre="Revenu total" valeur={`${Number(perf.revenu_total || 0).toFixed(0)} DT`} icone={DollarSign} couleur="text-primary" />
        <CarteStat titre="Taux de réussite" valeur={perf.taux_reussite !== null ? `${perf.taux_reussite}%` : "—"} icone={Percent} couleur="text-success" />
        <CarteStat titre="Temps moyen livraison" valeur={perf.temps_moyen_minutes ? `${perf.temps_moyen_minutes} min` : "—"} icone={Clock} couleur="text-info" />
        <CarteStat titre="Colis échoués" valeur={perf.echouees || 0} icone={AlertTriangle} couleur="text-danger" />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">Revenus par mois (6 derniers mois)</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dashboard?.revenus_par_mois || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
              <XAxis dataKey="mois" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="montant_total" fill="#6A1FB0" radius={[6, 6, 0, 0]} name="Montant (DT)" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">
            Prévision de charge — {prevision?.moyenne_journaliere} colis/jour en moyenne
          </p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={[...(prevision?.historique || []).map((h) => ({ jour: h.jour, colis: Number(h.nombre_colis), type: "Historique" })), ...(prevision?.prevision || []).map((p) => ({ jour: p.jour, prevu: p.colis_prevus, type: "Prévision" }))]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
              <XAxis dataKey="jour" tick={{ fontSize: 9 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="colis" stroke="#6A1FB0" strokeWidth={2} dot={false} name="Historique" />
              <Line type="monotone" dataKey="prevu" stroke="#C77DFF" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} name="Prévision" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">Top sociétés par volume</p>
          <div className="space-y-2">
            {(dashboard?.top_societes || []).slice(0, 8).map((s, i) => (
              <div key={s.id_societe} className="flex items-center justify-between text-sm">
                <span className="text-gray-700">{i + 1}. {s.nom_societe}</span>
                <span className="text-gray-500">{s.nombre_colis} colis — {Number(s.montant_total).toFixed(0)} DT</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm font-semibold text-gray-600 mb-3">Carte de chaleur — zones les plus demandées</p>
          <div className="rounded-xl overflow-hidden" style={{ height: 260 }}>
            <MapContainer center={[35.0, 9.5]} zoom={6} style={{ height: "100%", width: "100%" }}>
              <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {chaleur.map((z) => {
                const intensite = Number(z.nombre_colis) / maxColisZone;
                return (
                  <CircleMarker
                    key={z.code_zone}
                    center={[z.lat, z.lng]}
                    radius={6 + intensite * 24}
                    pathOptions={{
                      color: "#6A1FB0",
                      fillColor: "#6A1FB0",
                      fillOpacity: 0.15 + intensite * 0.5,
                      weight: 1,
                    }}
                  >
                    <MapTooltip>{z.nom_gouvernorat} — {z.nombre_colis} colis</MapTooltip>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function CarteStat({ titre, valeur, icone: Icone, couleur = "text-gray-800" }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-5">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">{titre}</p>
        <Icone size={16} className={couleur} />
      </div>
      <p className={`text-2xl font-bold ${couleur}`}>{valeur}</p>
    </div>
  );
}
