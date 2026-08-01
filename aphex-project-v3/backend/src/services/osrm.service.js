// =====================================================
// Service OSRM : calcul d'itinéraire réel (distance/durée)
// OSRM = Open Source Routing Machine (gratuit, open-source)
// =====================================================
const axios = require('axios');
require('dotenv').config();

const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';

/**
 * Calcule l'itinéraire le plus rapide entre deux points GPS.
 * @param {{lat:number, lng:number}} depart
 * @param {{lat:number, lng:number}} arrivee
 * @returns {{distance_km:number, duree_min:number, geometrie:object}}
 */
async function calculerItineraire(depart, arrivee) {
  // OSRM attend le format lng,lat (et non lat,lng !)
  const coords = `${depart.lng},${depart.lat};${arrivee.lng},${arrivee.lat}`;
  const url = `${OSRM_BASE_URL}/route/v1/driving/${coords}`;

  const response = await axios.get(url, {
    params: {
      overview: 'full',
      geometries: 'geojson',
      steps: false,
    },
    timeout: 8000,
  });

  if (!response.data.routes || response.data.routes.length === 0) {
    throw new Error('Aucun itinéraire trouvé par OSRM');
  }

  const route = response.data.routes[0];

  return {
    distance_km: Math.round((route.distance / 1000) * 100) / 100,
    duree_min: Math.round(route.duration / 60),
    geometrie: route.geometry, // GeoJSON LineString pour affichage sur la carte
  };
}

/**
 * Calcule une matrice de distances/durées entre plusieurs points en une seule requête.
 * Utile pour comparer plusieurs livreurs vs plusieurs livraisons à la fois.
 */
async function calculerMatrice(points) {
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `${OSRM_BASE_URL}/table/v1/driving/${coords}`;

  const response = await axios.get(url, { timeout: 10000 });

  return {
    durees: response.data.durations, // matrice en secondes
    distances: response.data.distances, // matrice en mètres
  };
}

module.exports = {
  calculerItineraire,
  calculerMatrice,
};
