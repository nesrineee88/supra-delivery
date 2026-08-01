import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// `rolesAutorises` optionnel : si fourni, redirige automatiquement vers
// l'espace correspondant au rôle du compte connecté plutôt que d'afficher
// un simple refus (ex: une société qui tape /dashboard atterrit sur /espace-societe).
export default function RouteProtegee({ children, rolesAutorises }) {
  const { user, chargementInitial } = useAuth();

  if (chargementInitial) {
    return (
      <div className="h-screen flex items-center justify-center text-gray-400">
        Chargement...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (rolesAutorises && !rolesAutorises.includes(user.role)) {
    return <Navigate to={user.role === "societe" ? "/espace-societe" : "/dashboard"} replace />;
  }

  return children;
}
