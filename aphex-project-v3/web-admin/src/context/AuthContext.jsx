import { createContext, useContext, useState, useEffect } from "react";
import * as api from "../services/api";
import { connecterSocket, deconnecterSocket } from "../services/socket";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [chargementInitial, setChargementInitial] = useState(true);

  // Restaure la session si un token existe déjà (recharge de page)
  useEffect(() => {
    const token = localStorage.getItem("supra_delivery_token");
    const userSauvegarde = localStorage.getItem("supra_delivery_user");
    if (token && userSauvegarde) {
      setUser(JSON.parse(userSauvegarde));
      connecterSocket(token);
    }
    setChargementInitial(false);
  }, []);

  async function login(email, motDePasse) {
    const { token, user: utilisateur } = await api.connexion(email, motDePasse);

    // Cette interface web sert 3 profils : admin / agent_depot (back-office complet)
    // et societe (espace self-service limité). Les livreurs restent sur l'app mobile.
    if (!["admin", "agent_depot", "societe"].includes(utilisateur.role)) {
      throw new Error("Cette interface n'est pas accessible avec ce type de compte");
    }

    localStorage.setItem("supra_delivery_token", token);
    localStorage.setItem("supra_delivery_user", JSON.stringify(utilisateur));
    setUser(utilisateur);
    connecterSocket(token);
    return utilisateur;
  }

  function logout() {
    localStorage.removeItem("supra_delivery_token");
    localStorage.removeItem("supra_delivery_user");
    deconnecterSocket();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, chargementInitial }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
