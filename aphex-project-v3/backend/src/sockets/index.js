// =====================================================
// Configuration Socket.io - communication temps réel
// =====================================================
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const affectationService = require('../services/affectation.service');

function configurerSockets(io) {
  // Middleware d'authentification pour les connexions socket
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Token manquant'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Token invalide'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.user;
    console.log(`🔌 Connecté : ${role} (${id})`);

    // Chaque utilisateur rejoint une "room" personnelle selon son rôle
    if (role === 'admin') socket.join('admins');
    if (role === 'livreur') socket.join(`livreur_${id}`);
    if (role === 'client') socket.join(`client_${id}`);

    // -------------------------------------------------
    // Événement : un admin (ou un système externe) signale
    // un nouvel événement de trafic (embouteillage, accident, route fermée)
    // -------------------------------------------------
    socket.on('signaler_evenement_trafic', async (data) => {
      try {
        const { type, lat, lng, rayon_metres, severite, description } = data;

        const result = await pool.query(
          `INSERT INTO evenements_trafic (type, position, rayon_metres, severite, description)
           VALUES ($1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4, $5, $6)
           RETURNING *`,
          [type, lng, lat, rayon_metres || 200, severite || 1, description || null]
        );

        const evenement = result.rows[0];

        // Diffuser l'alerte à tous les admins
        io.to('admins').emit('nouvel_evenement_trafic', evenement);

        // Trouver les livreurs dont une livraison est proche de cet événement,
        // et déclencher automatiquement la réoptimisation de leur tournée
        const livreursImpactes = await pool.query(
          `SELECT DISTINCT livreur_id FROM livraisons
           WHERE statut IN ('affectee', 'en_preparation', 'en_route')
             AND livreur_id IS NOT NULL
             AND ST_DWithin(position_livraison, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)`,
          [lng, lat, (rayon_metres || 200) * 2] // marge de sécurité
        );

        for (const row of livreursImpactes.rows) {
          const nouvelleTournee = await affectationService.reoptimiserTournee(row.livreur_id);
          io.to(`livreur_${row.livreur_id}`).emit('tournee_reoptimisee', {
            raison: `Trafic détecté (${type})`,
            nouvelle_tournee: nouvelleTournee,
          });
          io.to('admins').emit('livreur_reoptimise', { livreur_id: row.livreur_id, nouvelle_tournee: nouvelleTournee });
        }
      } catch (err) {
        console.error('Erreur traitement événement trafic :', err);
      }
    });

    // -------------------------------------------------
    // Le livreur diffuse sa position en continu (alternative au endpoint REST,
    // utile pour un flux très fréquent sans recréer une requête HTTP à chaque fois)
    // -------------------------------------------------
    socket.on('position_update', async (data) => {
      try {
        const { lat, lng, vitesse } = data;
        await pool.query(
          `UPDATE livreurs SET position = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           derniere_maj_position = NOW() WHERE id = $3`,
          [lng, lat, id]
        );

        io.to('admins').emit('position_livreur', { livreur_id: id, lat, lng });

        const livraisonsActives = await pool.query(
          `SELECT client_id FROM livraisons
           WHERE livreur_id = $1 AND statut IN ('en_route','arrivee') AND client_id IS NOT NULL`,
          [id]
        );
        livraisonsActives.rows.forEach((row) => {
          io.to(`client_${row.client_id}`).emit('position_livreur', { livreur_id: id, lat, lng });
        });
      } catch (err) {
        console.error('Erreur position_update :', err);
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Déconnecté : ${role} (${id})`);
    });
  });
}

module.exports = configurerSockets;
