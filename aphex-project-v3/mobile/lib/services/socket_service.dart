import 'package:socket_io_client/socket_io_client.dart' as IO;

/// Service centralisant la connexion Socket.io pour le temps réel
/// (position GPS live, nouvelles missions, réoptimisation de tournée, etc.)
class SocketService {
  IO.Socket? _socket;

  // Même base URL que l'API REST, sans le suffixe /api
  static const String socketUrl = 'http://10.0.2.2:3000';

  void connecter(String token) {
    _socket = IO.io(
      socketUrl,
      IO.OptionBuilder()
          .setTransports(['websocket'])
          .setAuth({'token': token})
          .enableAutoConnect()
          .build(),
    );

    _socket!.onConnect((_) => print('🔌 Socket connecté'));
    _socket!.onDisconnect((_) => print('🔌 Socket déconnecté'));
    _socket!.onConnectError((err) => print('❌ Erreur connexion socket : $err'));
  }

  /// Connexion sans authentification, pour le client anonyme (suivi par code)
  void connecterAnonyme() {
    _socket = IO.io(
      socketUrl,
      IO.OptionBuilder()
          .setTransports(['websocket'])
          .enableAutoConnect()
          .build(),
    );

    _socket!.onConnect((_) => print('🔌 Socket connecté (client anonyme)'));
    _socket!.onDisconnect((_) => print('🔌 Socket déconnecté'));
  }

  /// Rejoint la room de suivi d'une livraison via son code
  void suivreLivraison(String codeSuivi) {
    _socket?.emit('suivre_livraison', codeSuivi);
  }

  /// Écoute l'événement "nouvelle mission" (le livreur reçoit une nouvelle livraison)
  void onNouvelleMission(Function(dynamic) callback) {
    _socket?.on('nouvelle_mission', callback);
  }

  /// Écoute la réoptimisation de tournée (déclenchée par un embouteillage, etc.)
  void onTourneeReoptimisee(Function(dynamic) callback) {
    _socket?.on('tournee_reoptimisee', callback);
  }

  /// Écoute les mises à jour de position du livreur (côté client/admin)
  void onPositionLivreur(Function(dynamic) callback) {
    _socket?.on('position_livreur', callback);
  }

  /// Écoute le changement de statut de la livraison (côté client)
  void onMajStatutLivraison(Function(dynamic) callback) {
    _socket?.on('maj_statut_livraison', callback);
  }

  void onLivraisonEffectuee(Function(dynamic) callback) {
    _socket?.on('livraison_effectuee', callback);
  }

  /// Le livreur envoie sa position en continu via socket (alternative au REST)
  void envoyerPosition(double lat, double lng, {double? vitesse}) {
    _socket?.emit('position_update', {'lat': lat, 'lng': lng, 'vitesse': vitesse});
  }

  /// Signale un événement de trafic (utile pour une démo / simulation admin)
  void signalerEvenementTrafic({
    required String type,
    required double lat,
    required double lng,
    int rayonMetres = 200,
    int severite = 1,
    String? description,
  }) {
    _socket?.emit('signaler_evenement_trafic', {
      'type': type,
      'lat': lat,
      'lng': lng,
      'rayon_metres': rayonMetres,
      'severite': severite,
      'description': description,
    });
  }

  void deconnecter() {
    _socket?.disconnect();
    _socket?.dispose();
  }
}