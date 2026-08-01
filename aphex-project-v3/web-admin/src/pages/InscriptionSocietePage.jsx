import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Mail, Lock, Phone, MapPin, CheckCircle2, AlertCircle } from "lucide-react";
import * as api from "../services/api";
import logo from "../assets/logo-supra-delivery.png";

export default function InscriptionSocietePage() {
  const navigate = useNavigate();
  const [zones, setZones] = useState([]);
  const [formulaire, setFormulaire] = useState({
    nom_societe: "",
    matricule_fiscal: "",
    nom: "",
    prenom: "",
    telephone: "",
    email: "",
    mot_de_passe: "",
    adresse: "",
    code_zone: "",
  });
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [succes, setSucces] = useState(false);

  useEffect(() => {
    api.listerZones().then(setZones).catch(console.error);
  }, []);

  async function gererSoumission(e) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);
    try {
      await api.inscriptionSociete(formulaire);
      setSucces(true);
    } catch (err) {
      setErreur(err.response?.data?.erreur || "Erreur lors de la création du compte");
    } finally {
      setChargement(false);
    }
  }

  if (succes) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-light/10 to-primary/10 px-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 text-center">
          <CheckCircle2 className="mx-auto text-success mb-4" size={48} />
          <h1 className="text-xl font-bold text-gray-800 mb-2">Demande envoyée !</h1>
          <p className="text-gray-500 text-sm mb-6">
            Votre compte a été créé pour <strong>{formulaire.nom_societe}</strong>. Il est en attente
            de validation par un administrateur Supra Delivery. Vous recevrez un email dès qu'il sera activé.
          </p>
          <Link
            to="/login"
            className="inline-block bg-primary hover:bg-primary-dark text-white font-semibold px-6 py-2.5 rounded-xl transition"
          >
            Aller à la connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-light/10 to-primary/10 px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="bg-white rounded-3xl shadow-xl p-8">
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center shadow-lg shadow-primary/30 mb-3 overflow-hidden border border-gray-100">
              <img src={logo} alt="Supra Delivery" className="w-full h-full object-contain p-1" />
            </div>
            <h1 className="text-2xl font-bold text-primary tracking-wide">Espace Société</h1>
            <p className="text-gray-500 text-sm mt-1 text-center">
              Créez votre compte pour déposer et suivre vos livraisons
            </p>
          </div>

          <form onSubmit={gererSoumission} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
              <Building2 size={14} /> Informations société
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Champ label="Nom de la société" value={formulaire.nom_societe}
                onChange={(v) => setFormulaire({ ...formulaire, nom_societe: v })} requis />
              <Champ label="Matricule fiscal" value={formulaire.matricule_fiscal}
                onChange={(v) => setFormulaire({ ...formulaire, matricule_fiscal: v })} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Adresse</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="text"
                  value={formulaire.adresse}
                  onChange={(e) => setFormulaire({ ...formulaire, adresse: e.target.value })}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Zone principale (gouvernorat)</label>
              <select
                value={formulaire.code_zone}
                onChange={(e) => setFormulaire({ ...formulaire, code_zone: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
              >
                <option value="">— Sélectionner —</option>
                {zones.map((z) => (
                  <option key={z.code_zone} value={z.code_zone}>{z.nom_gouvernorat}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase tracking-wide pt-2">
              <Mail size={14} /> Contact / connexion
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Champ label="Nom du contact" value={formulaire.nom}
                onChange={(v) => setFormulaire({ ...formulaire, nom: v })} requis />
              <Champ label="Prénom du contact" value={formulaire.prenom}
                onChange={(v) => setFormulaire({ ...formulaire, prenom: v })} requis />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Téléphone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="tel"
                  value={formulaire.telephone}
                  onChange={(e) => setFormulaire({ ...formulaire, telephone: e.target.value })}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email professionnel</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="email"
                  required
                  value={formulaire.email}
                  onChange={(e) => setFormulaire({ ...formulaire, email: e.target.value })}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-primary" size={16} />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={formulaire.mot_de_passe}
                  onChange={(e) => setFormulaire({ ...formulaire, mot_de_passe: e.target.value })}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary outline-none"
                />
              </div>
            </div>

            {erreur && (
              <div className="flex items-center gap-2 bg-danger/10 text-danger text-sm rounded-xl px-4 py-3">
                <AlertCircle size={16} />
                {erreur}
              </div>
            )}

            <p className="text-xs text-gray-400">
              Votre compte sera activé après validation par un administrateur Supra Delivery.
            </p>

            <button
              type="submit"
              disabled={chargement}
              className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3 rounded-xl transition disabled:opacity-60"
            >
              {chargement ? "Création du compte..." : "Créer mon compte société"}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-5">
            Déjà un compte ? <Link to="/login" className="text-primary font-semibold hover:underline">Se connecter</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function Champ({ label, value, onChange, requis, type = "text" }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <input
        type={type}
        required={requis}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition"
      />
    </div>
  );
}
