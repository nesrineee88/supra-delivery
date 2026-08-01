// Service de géocodage via Nominatim (OpenStreetMap) - gratuit, pas de clé API requise
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

export async function rechercherAdresse(texte) {
  if (!texte || texte.trim().length < 3) return [];

  const params = new URLSearchParams({
    q: texte,
    format: "json",
    limit: 5,
    countrycodes: "tn", // Tunisie - retire cette ligne si besoin international
  });

  const response = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: { "Accept-Language": "fr" },
  });

  if (!response.ok) throw new Error("Erreur de géocodage");

  const data = await response.json();
  return data.map((r) => ({
    label: r.display_name,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
  }));
}