import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Package, Users, Map, LogOut, Building2, Warehouse, BarChart3, Receipt,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo-supra-delivery.png";

const liensNavigation = [
  { to: "/dashboard", icone: LayoutDashboard, libelle: "Dashboard" },
  { to: "/analytics", icone: BarChart3, libelle: "Analytics" },
  { to: "/livraisons", icone: Package, libelle: "Livraisons" },
  { to: "/livreurs", icone: Users, libelle: "Livreurs" },
  { to: "/societes", icone: Building2, libelle: "Sociétés" },
  { to: "/facturation", icone: Receipt, libelle: "Facturation" },
  { to: "/depot", icone: Warehouse, libelle: "Dépôt" },
  { to: "/carte", icone: Map, libelle: "Carte temps réel" },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function gererDeconnexion() {
    logout();
    navigate("/login");
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-primary-dark text-white flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center overflow-hidden">
            <img src={logo} alt="Supra Delivery" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-wide leading-none">SUPRA DELIVERY</h1>
            <p className="text-xs text-white/60">Administration</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-6 space-y-1">
          {liensNavigation.map(({ to, icone: Icone, libelle }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl transition text-sm font-medium ${
                  isActive
                    ? "bg-white text-primary-dark shadow"
                    : "text-white/80 hover:bg-white/10"
                }`
              }
            >
              <Icone size={18} />
              {libelle}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-2 mb-3">
            <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-sm font-bold text-primary-dark">
              {user?.prenom?.[0]}
              {user?.nom?.[0]}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium truncate">
                {user?.prenom} {user?.nom}
              </p>
              <p className="text-xs text-white/50 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={gererDeconnexion}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:bg-white/10 transition"
          >
            <LogOut size={16} />
            Se déconnecter
          </button>
        </div>
      </aside>

      {/* Contenu principal */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
