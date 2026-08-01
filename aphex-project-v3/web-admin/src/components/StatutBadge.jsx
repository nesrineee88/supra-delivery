const COULEURS_STATUT = {
  en_attente: "bg-gray-100 text-gray-600",
  affectee: "bg-info/10 text-info",
  en_preparation: "bg-warning/10 text-warning",
  en_route: "bg-primary-light/15 text-primary-light",
  arrivee: "bg-accent/15 text-accent",
  livree: "bg-success/10 text-success",
  annulee: "bg-danger/10 text-danger",
  disponible: "bg-success/10 text-success",
  en_livraison: "bg-info/10 text-info",
  hors_ligne: "bg-gray-100 text-gray-500",
  pause: "bg-warning/10 text-warning",
};

const LIBELLES_STATUT = {
  en_attente: "En attente",
  affectee: "Affectée",
  en_preparation: "En préparation",
  en_route: "En route",
  arrivee: "Arrivé",
  livree: "Livrée",
  annulee: "Annulée",
  disponible: "Disponible",
  en_livraison: "En livraison",
  hors_ligne: "Hors ligne",
  pause: "En pause",
};

export default function StatutBadge({ statut }) {
  const couleur = COULEURS_STATUT[statut] || "bg-gray-100 text-gray-600";
  const libelle = LIBELLES_STATUT[statut] || statut;

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${couleur}`}>
      {libelle}
    </span>
  );
}
