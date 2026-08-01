import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import * as api from "../services/api";
import { getSocket } from "../services/socket";
import StatutBadge from "../components/StatutBadge";

const iconeLivreur = new L.DivIcon({
  html: `<div style="background:#6A1FB0;width:18px;height:18px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;"></div>`,
  className: "",
  iconSize: [18, 18],
});

const iconeDestination = new L.DivIcon({
  html: `<div style="color:#E74C3C;font-size:28px;">📍</div>`,
  className: "",
  iconSize: [28, 28],
});

const CENTRE_PAR_DEFAUT = [35.8254, 10.6346]; // Sousse, Tunisie

function libelleStatutLivraison(statut) {
  const libelles = {
    affectee: "Livreur affecté :",
    en_preparation: "En préparation :",
    en_route: "Livraison en cours :",
    arrivee: "Arrivé chez le client :",
  };
  return libelles[statut] || "Livraison :";
}

export default function CartePage() {
  const [livreurs, setLivreurs] = useState([]);

  useEffect(() => {
    chargerLivreurs();

    const socket = getSocket();
    if (socket) {
      socket.on("position_livreur", (data) => {
        setLivreurs((prev) =>
          prev.map((l) => (l.id === data.livreur_id ? { ...l, lat: data.lat, lng: data.lng } : l))
        );
      });
    }

    // Rafraîchit la liste toutes les 15s pour capter les changements de livraison active
    const intervalle = setInterval(chargerLivreurs, 15000);

    return () => {
      if (socket) socket.off("position_livreur");
      clearInterval(intervalle);
    };
  }, []);

  async function chargerLivreurs() {
    try {
      const data = await api.listerLivreurs();
      setLivreurs(data.filter((l) => l.lat && l.lng));
    } catch (err) {
      console.error(err);
    }
  }

  const livreursEnMission = livreurs.filter((l) => l.livraison_id);
  const livreursDisponibles = livreurs.filter((l) => !l.livraison_id);

  return (
    <div className="p-8 h-full flex flex-col">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-1">Carte temps réel</h1>
          <p className="text-gray-500">
            {livreursEnMission.length} en mission · {livreursDisponibles.length} disponibles
          </p>
        </div>
      </div>

      <div className="flex-1 rounded-2xl overflow-hidden shadow-sm">
        <MapContainer center={CENTRE_PAR_DEFAUT} zoom={13} style={{ height: "100%", width: "100%" }}>
          <TileLayer
            attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />

          {livreurs.map((l) => (
            <div key={l.id}>
              {/* Marqueur du livreur */}
              <Marker position={[l.lat, l.lng]} icon={iconeLivreur}>
                <Popup>
                  <div className="text-sm">
                    <strong>{l.prenom} {l.nom}</strong>
                    <br />
                    {l.type_vehicule} · <StatutBadge statut={l.statut} />
                    {l.code_suivi && (
                      <>
                        <hr className="my-1.5" />
                        <strong>{libelleStatutLivraison(l.statut_livraison)}</strong>
                        <br />
                        {l.code_suivi} → {l.nom_destinataire}
                        <br />
                        {l.statut_livraison !== "arrivee" && l.duree_estimee_min ? (
                          <span className="text-primary font-semibold">
                            {l.duree_estimee_min} min · {l.distance_estimee_km} km restants
                          </span>
                        ) : l.statut_livraison === "arrivee" ? (
                          <span className="text-warning font-semibold">
                            En attente de validation par le livreur
                          </span>
                        ) : null}
                      </>
                    )}
                  </div>
                </Popup>
              </Marker>

              {/* Si ce livreur a une livraison active : marqueur destination + ligne */}
              {l.destination_lat && l.destination_lng && (
                <>
                  <Marker position={[l.destination_lat, l.destination_lng]} icon={iconeDestination}>
                    <Popup>
                      Destination : {l.nom_destinataire}
                      <br />
                      Code : {l.code_suivi}
                    </Popup>
                  </Marker>
                  <Polyline
                    positions={[
                      [l.lat, l.lng],
                      [l.destination_lat, l.destination_lng],
                    ]}
                    pathOptions={{ color: "#6A1FB0", weight: 2, dashArray: "6, 6" }}
                  />
                </>
              )}
            </div>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}