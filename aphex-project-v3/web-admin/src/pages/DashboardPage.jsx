import { useEffect, useState } from "react";
import { Package, Truck, CheckCircle2, Clock } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import * as api from "../services/api";
import StatutBadge from "../components/StatutBadge";

export default function DashboardPage() {
  const [livraisons, setLivraisons] = useState([]);
  const [livreurs, setLivreurs] = useState([]);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    chargerDonnees();
  }, []);

  async function chargerDonnees() {
    setChargement(true);
    try {
      const [livraisonsData, livreursData] = await Promise.all([
        api.listerLivraisons(),
        api.listerLivreurs(),
      ]);
      setLivraisons(livraisonsData);
      setLivreurs(livreursData);
    } catch (err) {
      console.error(err);
    } finally {
      setChargement(false);
    }
  }

  const enAttente = livraisons.filter((l) => l.statut === "en_attente").length;
  const enCours = livraisons.filter((l) =>
    ["affectee", "en_preparation", "en_route", "arrivee"].includes(l.statut)
  ).length;
  const livrees = livraisons.filter((l) => l.statut === "livree").length;
  const livreursDisponibles = livreurs.filter((l) => l.statut === "disponible").length;

  // Données pour le graphique : nombre de livraisons par statut
  const donneesGraphique = [
    { nom: "En attente", valeur: enAttente },
    { nom: "En cours", valeur: enCours },
    { nom: "Livrées", valeur: livrees },
  ];

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-800 mb-1">Dashboard</h1>
      <p className="text-gray-500 mb-8">Vue d'ensemble de l'activité Supra Delivery</p>

      {/* Cartes statistiques */}
      <div className="grid grid-cols-4 gap-5 mb-8">
        <CarteStat
          icone={Clock}
          titre="En attente"
          valeur={enAttente}
          couleur="text-warning bg-warning/10"
        />
        <CarteStat
          icone={Truck}
          titre="En cours"
          valeur={enCours}
          couleur="text-info bg-info/10"
        />
        <CarteStat
          icone={CheckCircle2}
          titre="Livrées"
          valeur={livrees}
          couleur="text-success bg-success/10"
        />
        <CarteStat
          icone={Package}
          titre="Livreurs disponibles"
          valeur={`${livreursDisponibles} / ${livreurs.length}`}
          couleur="text-primary bg-primary/10"
        />
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Graphique */}
        <div className="col-span-1 bg-white rounded-2xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4">Répartition des livraisons</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={donneesGraphique}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
              <XAxis dataKey="nom" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="valeur" fill="#6A1FB0" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Activité récente */}
        <div className="col-span-2 bg-white rounded-2xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4">Activité récente</h2>
          {chargement ? (
            <p className="text-gray-400 text-sm">Chargement...</p>
          ) : livraisons.length === 0 ? (
            <p className="text-gray-400 text-sm">Aucune livraison pour le moment</p>
          ) : (
            <div className="space-y-3">
              {livraisons.slice(0, 6).map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
                >
                  <div>
                    <p className="font-medium text-sm text-gray-800">{l.code_suivi}</p>
                    <p className="text-xs text-gray-500">{l.nom_destinataire}</p>
                  </div>
                  <StatutBadge statut={l.statut} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CarteStat({ icone: Icone, titre, valeur, couleur }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-5">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${couleur}`}>
        <Icone size={22} />
      </div>
      <p className="text-2xl font-bold text-gray-800">{valeur}</p>
      <p className="text-sm text-gray-500">{titre}</p>
    </div>
  );
}
