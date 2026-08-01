import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import RouteProtegee from "./components/RouteProtegee";
import AdminLayout from "./components/AdminLayout";
import SocietePortalLayout from "./components/SocietePortalLayout";
import LoginPage from "./pages/LoginPage";
import InscriptionSocietePage from "./pages/InscriptionSocietePage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import DashboardPage from "./pages/DashboardPage";
import LivraisonsPage from "./pages/LivraisonsPage";
import LivreursPage from "./pages/LivreursPage";
import CartePage from "./pages/CartePage";
import SocietesPage from "./pages/SocietesPage";
import DepotPage from "./pages/DepotPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import FacturationPage from "./pages/FacturationPage";
import SocieteDashboardPage from "./pages/SocieteDashboardPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/inscription-societe" element={<InscriptionSocietePage />} />
          <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />

          <Route
            element={
              <RouteProtegee rolesAutorises={["admin", "agent_depot"]}>
                <AdminLayout />
              </RouteProtegee>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/livraisons" element={<LivraisonsPage />} />
            <Route path="/livreurs" element={<LivreursPage />} />
            <Route path="/societes" element={<SocietesPage />} />
            <Route path="/facturation" element={<FacturationPage />} />
            <Route path="/depot" element={<DepotPage />} />
            <Route path="/carte" element={<CartePage />} />
          </Route>

          <Route
            element={
              <RouteProtegee rolesAutorises={["societe"]}>
                <SocietePortalLayout />
              </RouteProtegee>
            }
          >
            <Route path="/espace-societe" element={<SocieteDashboardPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
