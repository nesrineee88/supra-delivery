import 'package:geolocator/geolocator.dart';

/// Service de gestion de la position GPS du téléphone
class LocationService {
  /// Vérifie et demande les permissions de localisation
  Future<bool> verifierPermissions() async {
    LocationPermission permission = await Geolocator.checkPermission();

    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) {
        return false;
      }
    }

    if (permission == LocationPermission.deniedForever) {
      return false;
    }

    bool serviceActif = await Geolocator.isLocationServiceEnabled();
    if (!serviceActif) {
      return false;
    }

    return true;
  }

  /// Récupère la position actuelle une seule fois
  Future<Position?> positionActuelle() async {
    final autorise = await verifierPermissions();
    if (!autorise) return null;

    return await Geolocator.getCurrentPosition(
      desiredAccuracy: LocationAccuracy.high,
    );
  }

  /// Écoute les changements de position en continu (pour le livreur en mouvement)
  Stream<Position> ecouterPosition() {
    return Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10, // déclenche une mise à jour tous les 10 mètres
      ),
    );
  }
}