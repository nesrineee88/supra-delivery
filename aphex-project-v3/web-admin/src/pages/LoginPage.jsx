import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo-supra-delivery.png";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  async function gererSoumission(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      const utilisateur = await login(email, motDePasse);
      navigate(utilisateur.role === "societe" ? "/espace-societe" : "/dashboard");
    } catch (err) {
      setErreur(err.response?.data?.erreur || err.message || "Erreur de connexion");
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-light/10 to-primary/10 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl p-8">
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-20 h-20 rounded-2xl bg-white flex items-center justify-center shadow-lg shadow-primary/30 mb-4 overflow-hidden border border-gray-100">
              <img src={logo} alt="Supra Delivery" className="w-full h-full object-contain p-1" />
            </div>
            <h1 className="text-3xl font-bold text-primary tracking-wide">SUPRA DELIVERY</h1>
            <p className="text-gray-500 text-sm mt-1">Interface d'administration</p>
          </div>

          <form onSubmit={gererSoumission} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={18} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@supradelivery.tn"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={18} />
                <input
                  type={motDePasseVisible ? "text" : "password"}
                  required
                  value={motDePasse}
                  onChange={(e) => setMotDePasse(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-12 py-3 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setMotDePasseVisible(!motDePasseVisible)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {motDePasseVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {erreur && (
              <div className="flex items-center gap-2 bg-danger/10 text-danger text-sm rounded-xl px-4 py-3">
                <AlertCircle size={16} />
                {erreur}
              </div>
            )}

            <button
              type="submit"
              disabled={chargement}
              className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3 rounded-xl transition disabled:opacity-60 mt-2"
            >
              {chargement ? "Connexion..." : "Se connecter"}
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 mt-6">
            Interface réservée aux administrateurs, agents dépôt et sociétés partenaires
          </p>
          <p className="text-center text-sm text-gray-500 mt-3">
            <Link to="/mot-de-passe-oublie" className="text-gray-500 hover:underline">
              Mot de passe oublié ?
            </Link>
          </p>
          <p className="text-center text-sm text-gray-500 mt-3">
            Vous êtes une société et vous n'avez pas encore de compte ?{" "}
            <Link to="/inscription-societe" className="text-primary font-semibold hover:underline">
              Créer un compte société
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
