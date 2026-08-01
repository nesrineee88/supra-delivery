// Contrôleur Zones (gouvernorats)
const pool = require('../config/db');

async function listerZones(req, res) {
  try {
    const result = await pool.query('SELECT * FROM zones ORDER BY nom_gouvernorat');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erreur: 'Erreur lors de la récupération des zones' });
  }
}

module.exports = { listerZones };
