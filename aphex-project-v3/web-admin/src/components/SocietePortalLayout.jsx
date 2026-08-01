import { Outlet, useNavigate } from "react-router-dom";
import { LogOut, Package } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo-supra-delivery.png";

export default function SocietePortalLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function gererDeconnexion() {
    logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-primary-dark text-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center overflow-hidden">
              <img src={logo} alt="Supra Delivery" className="w-full h-full object-contain" />
            </div>
            <div>
              <p className="font-bold leading-none">SUPRA DELIVERY</p>
              <p className="text-xs text-white/60 flex items-center gap-1">
                <Package size={11} /> Espace société — {user?.nom_societe}
              </p>
            </div>
          </div>
          <button
            onClick={gererDeconnexion}
            className="flex items-center gap-2 text-sm text-white/80 hover:text-white transition"
          >
            <LogOut size={16} /> Se déconnecter
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
