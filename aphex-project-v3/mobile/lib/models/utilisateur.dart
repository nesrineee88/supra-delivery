class Utilisateur {
  final String id;
  final String nom;
  final String prenom;
  final String email;
  final String? telephone;
  final String role; // admin, livreur, client

  Utilisateur({
    required this.id,
    required this.nom,
    required this.prenom,
    required this.email,
    this.telephone,
    required this.role,
  });

  factory Utilisateur.fromJson(Map<String, dynamic> json) {
    return Utilisateur(
      id: json['id'],
      nom: json['nom'],
      prenom: json['prenom'],
      email: json['email'],
      telephone: json['telephone'],
      role: json['role'],
    );
  }

  String get nomComplet => '$prenom $nom';
}
