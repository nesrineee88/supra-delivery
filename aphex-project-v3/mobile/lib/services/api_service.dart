import 'dart:convert';
import 'package:http/http.dart' as http;
import '../models/utilisateur.dart';
import '../models/livraison.dart';

/// Service centralisant tous les appels HTTP vers le backend Supra Delivery
class ApiService {
  // ⚠️ À modifier selon ton environnement :
  // - Émulateur Android : http://10.0.2.2:3000
  // - Appareil physique : http://<IP_DE_TON_PC>:3000
  // - iOS simulateur : http://localhost:3000
  static const String baseUrl = 'http://10.0.2.2:3000/api';

  String? _token;

  void setToken(String token) => _token = token;

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  // ----------------- AUTHENTIFICATION -----------------

  Future<Map<String, dynamic>> connexion(
      String email, String motDePasse) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'mot_de_passe': motDePasse}),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Erreur de connexion');
    }

    _token = data['token'];
    return {
      'token': data['token'],
      'user': Utilisateur.fromJson(data['user']),
    };
  }

  Future<Map<String, dynamic>> inscription(Map<String, dynamic> donnees) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(donnees),
    );

    final data = jsonDecode(response.body);
    if (response.statusCode != 201) {
      throw Exception(data['erreur'] ?? "Erreur lors de l'inscription");
    }

    _token = data['token'];
    return {
      'token': data['token'],
      'user': Utilisateur.fromJson(data['user']),
    };
  }

  Future<void> motDePasseOublie(String email) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/mot-de-passe-oublie'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email}),
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Erreur lors de la demande');
    }
  }

  Future<void> reinitialiserMotDePasse(
      String email, String code, String nouveauMotDePasse) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/reinitialiser-mot-de-passe'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'email': email,
        'code': code,
        'nouveau_mot_de_passe': nouveauMotDePasse,
      }),
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Code invalide ou expiré');
    }
  }

  // ----------------- PROFIL LIVREUR (self-service) -----------------

  Future<Map<String, dynamic>> monProfilLivreur() async {
    final response =
        await http.get(Uri.parse('$baseUrl/livreurs/moi/profil'), headers: _headers);
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Erreur lors de la récupération du profil');
    }
    return data;
  }

  Future<void> modifierMonProfilLivreur({String? telephone}) async {
    final response = await http.patch(
      Uri.parse('$baseUrl/livreurs/moi/profil'),
      headers: _headers,
      body: jsonEncode({if (telephone != null) 'telephone': telephone}),
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Erreur lors de la mise à jour');
    }
  }

  Future<void> changerMonMotDePasse(
      String ancienMotDePasse, String nouveauMotDePasse) async {
    final response = await http.patch(
      Uri.parse('$baseUrl/livreurs/moi/mot-de-passe'),
      headers: _headers,
      body: jsonEncode({
        'ancien_mot_de_passe': ancienMotDePasse,
        'nouveau_mot_de_passe': nouveauMotDePasse,
      }),
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Erreur lors du changement de mot de passe');
    }
  }

  Future<void> demanderChangementZone(String nouvelleZone) async {
    final response = await http.post(
      Uri.parse('$baseUrl/livreurs/moi/demande-zone'),
      headers: _headers,
      body: jsonEncode({'nouvelle_zone': nouvelleZone}),
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 201) {
      throw Exception(data['erreur'] ?? 'Erreur lors de la demande de changement de zone');
    }
  }

  Future<List<dynamic>> mesDemandesZone() async {
    final response = await http.get(
      Uri.parse('$baseUrl/livreurs/moi/demandes-zone'),
      headers: _headers,
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception(data['erreur'] ?? 'Erreur lors de la récupération des demandes');
    }
    return data;
  }

  Future<List<dynamic>> listerZones() async {
    final response =
        await http.get(Uri.parse('$baseUrl/zones'), headers: _headers);
    final data = jsonDecode(response.body);
    if (response.statusCode != 200) {
      throw Exception('Erreur lors de la récupération des zones');
    }
    return data;
  }

  // ----------------- LIVREUR -----------------

Future<List<Livraison>> recupererMaTournee({bool historique = false}) async {
  final uri = historique
      ? Uri.parse('$baseUrl/livreurs/mon-historique')
      : Uri.parse('$baseUrl/livreurs/ma-tournee');
  final response = await http.get(uri, headers: _headers);
  if (response.statusCode != 200) {
    throw Exception('Erreur lors de la récupération');
  }
  final List data = jsonDecode(response.body);
  return data.map((e) => Livraison.fromJson(e)).toList();
}

  Future<void> envoyerPosition(double lat, double lng,
      {double? vitesse}) async {
    await http.post(
      Uri.parse('$baseUrl/livreurs/position'),
      headers: _headers,
      body: jsonEncode({'lat': lat, 'lng': lng, 'vitesse': vitesse}),
    );
  }

  Future<void> changerStatutLivreur(String statut) async {
    await http.patch(
      Uri.parse('$baseUrl/livreurs/statut'),
      headers: _headers,
      body: jsonEncode({'statut': statut}),
    );
  }

  Future<void> changerStatutLivraison(String livraisonId, String statut) async {
    await http.patch(
      Uri.parse('$baseUrl/livraisons/$livraisonId/statut'),
      headers: _headers,
      body: jsonEncode({'statut': statut}),
    );
  }

  Future<void> validerLivraison(
    String livraisonId, {
    required String methode,
    required String preuve,
  }) async {
    await http.post(
      Uri.parse('$baseUrl/livraisons/$livraisonId/valider'),
      headers: _headers,
      body: jsonEncode({
        'methode_validation': methode,
        'preuve_validation': preuve,
      }),
    );
  }

  // ----------------- CLIENT -----------------

  Future<Livraison> suivreLivraison(String codeSuivi) async {
    final response = await http.get(
      Uri.parse('$baseUrl/livraisons/suivi/$codeSuivi'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      throw Exception('Livraison introuvable');
    }
    return Livraison.fromJson(jsonDecode(response.body));
  }

  // ----------------- ADMIN -----------------

  Future<List<Livraison>> listerLivraisons({String? statut}) async {
    final uri = Uri.parse('$baseUrl/livraisons').replace(
      queryParameters: statut != null ? {'statut': statut} : null,
    );
    final response = await http.get(uri, headers: _headers);
    if (response.statusCode != 200) {
      throw Exception('Erreur lors de la récupération des livraisons');
    }
    final List data = jsonDecode(response.body);
    return data.map((e) => Livraison.fromJson(e)).toList();
  }

  Future<Livraison> creerLivraison(Map<String, dynamic> donnees) async {
    final response = await http.post(
      Uri.parse('$baseUrl/livraisons'),
      headers: _headers,
      body: jsonEncode(donnees),
    );
    final data = jsonDecode(response.body);
    if (response.statusCode != 201) {
      throw Exception(data['erreur'] ?? 'Erreur lors de la création');
    }
    return Livraison.fromJson(data);
  }

// ----------------- ITINÉRAIRE (OSRM) -----------------

  /// Récupère le trajet réel entre deux points via le serveur OSRM public
  Future<Map<String, dynamic>> recupererTrajet(
    double depLat,
    double depLng,
    double arrLat,
    double arrLng,
  ) async {
    final url = Uri.parse(
      'https://router.project-osrm.org/route/v1/driving/'
      '$depLng,$depLat;$arrLng,$arrLat'
      '?overview=full&geometries=geojson',
    );

    final response = await http.get(url);
    if (response.statusCode != 200) {
      return {'points': <List<double>>[], 'dureeMin': null, 'distanceKm': null};
    }

    final data = jsonDecode(response.body);
    if (data['routes'] == null || data['routes'].isEmpty) {
      return {'points': <List<double>>[], 'dureeMin': null, 'distanceKm': null};
    }

    final route = data['routes'][0];
    final coordinates = route['geometry']['coordinates'] as List;

    // OSRM retourne [lng, lat], flutter_map attend [lat, lng] -> on inverse
    final points = coordinates
        .map<List<double>>((c) => [c[1].toDouble(), c[0].toDouble()])
        .toList();

    final dureeSecondes = route['duration'] as num;
    final distanceMetres = route['distance'] as num;

    return {
      'points': points,
      'dureeMin': (dureeSecondes / 60).round(),
      'distanceKm': (distanceMetres / 1000),
    };
  }
}
