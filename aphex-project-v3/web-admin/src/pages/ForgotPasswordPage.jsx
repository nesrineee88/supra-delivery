import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, KeyRound, Lock, CheckCircle2, AlertCircle } from "lucide-react";
import * as api from "../services/api";
import logo from "../assets/logo-supra-delivery.png";

export default function ForgotPasswordPage() {
  const [etape, setEtape] = useState("demande"); // demande -> code -> termine
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [nouveauMotDePasse, setNouveauMotDePasse] = useState("");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function gererDemande(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      await api.motDePasseOublie(email);
      setEtape("code");
    } catch (err) {
      setErreur(err.response?.data?.erreur || "Erreur lors de la demande");
    } finally {
      setChargement(false);
    }
  }

  async function gererReinitialisation(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      await api.reinitialiserMotDePasse(email, code, nouveauMotDePasse);
      setEtape("termine");
    } catch (err) {
      setErreur(err.response?.data?.erreur || "Code invalide ou expiré");
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-light/10 to-primary/10 px-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center shadow-lg shadow-primary/30 mb-3 overflow-hidden border border-gray-100">
            <img src={logo} alt="Supra Delivery" className="w-full h-full object-contain p-1" />
          </div>
          <h1 className="text-xl font-bold text-primary tracking-wide">Mot de passe oublié</h1>
        </div>

        {etape === "demande" && (
          <form onSubmit={gererDemande} className="space-y-4">
            <p className="text-sm text-gray-500 text-center">
              Entre ton email, on t'enverra un code de réinitialisation valable 1 heure.
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
                />
              </div>
            </div>
            {erreur && (
              <div className="flex items-center gap-2 bg-danger/10 text-danger text-sm rounded-xl px-4 py-3">
                <AlertCircle size={16} /> {erreur}
              </div>
            )}
            <button type="submit" disabled={chargement}
              className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3 rounded-xl transition disabled:opacity-60">
              {chargement ? "Envoi..." : "Envoyer le code"}
            </button>
          </form>
        )}

        {etape === "code" && (
          <form onSubmit={gererReinitialisation} className="space-y-4">
            <p className="text-sm text-gray-500 text-center">
              Un code à 6 chiffres a été envoyé à <strong>{email}</strong>.
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Code de vérification</label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="text" required maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition tracking-[6px] font-bold text-center"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Nouveau mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="password" required minLength={6} value={nouveauMotDePasse}
                  onChange={(e) => setNouveauMotDePasse(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
                />
              </div>
            </div>
            {erreur && (
              <div className="flex items-center gap-2 bg-danger/10 text-danger text-sm rounded-xl px-4 py-3">
                <AlertCircle size={16} /> {erreur}
              </div>
            )}
            <button type="submit" disabled={chargement}
              className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3 rounded-xl transition disabled:opacity-60">
              {chargement ? "Réinitialisation..." : "Réinitialiser le mot de passe"}
            </button>
            <button type="button" onClick={() => setEtape("demande")} className="w-full text-sm text-gray-400 hover:text-gray-600">
              Renvoyer le code
            </button>
          </form>
        )}

        {etape === "termine" && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto text-success mb-4" size={48} />
            <p className="text-gray-600 mb-6">Ton mot de passe a été réinitialisé avec succès.</p>
            <Link to="/login" className="inline-block bg-primary hover:bg-primary-dark text-white font-semibold px-6 py-2.5 rounded-xl transition">
              Se connecter
            </Link>
          </div>
        )}

        {etape !== "termine" && (
          <p className="text-center text-sm text-gray-500 mt-5">
            <Link to="/login" className="text-primary font-semibold hover:underline">Retour à la connexion</Link>
          </p>
        )}
      </div>
    </div>
  );
}
