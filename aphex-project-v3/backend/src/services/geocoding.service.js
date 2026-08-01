// Service de géocodage backend via Nominatim (OpenStreetMap) — gratuit, sans clé API.
// Utilisé quand une adresse est fournie sans coordonnées GPS (ex: import CSV société),
// pour éviter d'avoir à demander lat/lng manuellement à l'utilisateur.
const axios = require('axios');

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

/**
 * Convertit une adresse texte en coordonnées GPS.
 * Retourne { lat, lng } ou null si aucune correspondance trouvée.
 */
async function geocoderAdresse(texteAdresse) {
  if (!texteAdresse || texteAdresse.trim().length < 3) return null;

  try {
    const response = await axios.get(NOMINATIM_URL, {
      params: {
        q: texteAdresse,
        format: 'json',
        limit: 1,
        countrycodes: 'tn', // Tunisie — retirer si besoin international
      },
      headers: {
        'Accept-Language': 'fr',
        // Nominatim exige un User-Agent identifiable (politique d'usage gratuit)
        'User-Agent': 'SupraDelivery/1.0 (contact@supradelivery.tn)',
      },
      timeout: 5000,
    });

    if (!response.data || response.data.length === 0) return null;

    const resultat = response.data[0];
    return { lat: parseFloat(resultat.lat), lng: parseFloat(resultat.lon) };
  } catch (err) {
    console.error('Erreur de géocodage :', err.message);
    return null;
  }
}

module.exports = { geocoderAdresse };
