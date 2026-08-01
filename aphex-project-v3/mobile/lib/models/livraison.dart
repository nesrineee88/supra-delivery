class Livraison {
  final String id;
  final String codeSuivi;
  final String? clientId;
  final String? livreurId;
  final String nomDestinataire;
  final String telephoneDestinataire;
  final String adresseLivraison;
  final double lat;
  final double lng;
  final String priorite; // basse, normale, haute, urgente
  final String statut;
  final int? ordreTournee;
  final double? distanceEstimeeKm;
  final int? dureeEstimeeMin;
  final String? livreurNom;
  final String? livreurPrenom;
  final String? livreurTelephone;
  final double? livreurLat;
  final double? livreurLng;

  Livraison({
    required this.id,
    required this.codeSuivi,
    this.clientId,
    this.livreurId,
    required this.nomDestinataire,
    required this.telephoneDestinataire,
    required this.adresseLivraison,
    required this.lat,
    required this.lng,
    required this.priorite,
    required this.statut,
    this.ordreTournee,
    this.distanceEstimeeKm,
    this.dureeEstimeeMin,
    this.livreurNom,
    this.livreurPrenom,
    this.livreurTelephone,
    this.livreurLat,
    this.livreurLng,
  });

  factory Livraison.fromJson(Map<String, dynamic> json) {
    return Livraison(
      id: json['id'],
      codeSuivi: json['code_suivi'],
      clientId: json['client_id'],
      livreurId: json['livreur_id'],
      nomDestinataire: json['nom_destinataire'],
      telephoneDestinataire: json['telephone_destinataire'],
      adresseLivraison: json['adresse_livraison'],
      lat: double.parse(json['lat'].toString()),
      lng: double.parse(json['lng'].toString()),
      priorite: json['priorite'] ?? 'normale',
      statut: json['statut'],
      ordreTournee: json['ordre_tournee'],
      distanceEstimeeKm: json['distance_estimee_km'] != null
          ? double.parse(json['distance_estimee_km'].toString())
          : null,
      dureeEstimeeMin: json['duree_estimee_min'],
      livreurNom: json['livreur_nom'],
      livreurPrenom: json['livreur_prenom'],
      livreurTelephone: json['livreur_telephone'],
      livreurLat: json['livreur_lat'] != null
          ? double.parse(json['livreur_lat'].toString())
          : null,
      livreurLng: json['livreur_lng'] != null
          ? double.parse(json['livreur_lng'].toString())
          : null,
    );
  }
}
