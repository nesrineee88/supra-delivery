import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../models/utilisateur.dart';
import '../../models/livraison.dart';
import '../../services/api_service.dart';
import '../../services/socket_service.dart';
import '../../services/location_service.dart';
import 'livraison_detail_screen.dart';
import 'profil_livreur_screen.dart';
import 'dart:async';

class LivreurHomeScreen extends StatefulWidget {
  final ApiService apiService;
  final SocketService socketService;
  final Utilisateur utilisateur;

  const LivreurHomeScreen({
    super.key,
    required this.apiService,
    required this.socketService,
    required this.utilisateur,
  });

  @override
  State<LivreurHomeScreen> createState() => _LivreurHomeScreenState();
}

class _LivreurHomeScreenState extends State<LivreurHomeScreen> {
  List<Livraison> _tournee = [];
  bool _chargement = true;
  bool _disponible = true;
  String? _alerteReoptimisation;
  int _ongletActuel = 0; // 0 = Tournée, 1 = Historique

  final _locationService = LocationService();
  StreamSubscription? _positionStream;

  @override
  void initState() {
    super.initState();
    _chargerTournee();
    _ecouterEvenementsTempsReel();
    _demarrerSuiviPosition(); // GPS dès la connexion
  }

  @override
  void dispose() {
    _positionStream?.cancel();
    super.dispose();
  }

  // ─── GPS ────────────────────────────────────────────────────────────────────

  Future<void> _demarrerSuiviPosition() async {
    final position = await _locationService.positionActuelle();
    if (position != null) {
      widget.apiService.envoyerPosition(position.latitude, position.longitude);
      widget.socketService
          .envoyerPosition(position.latitude, position.longitude);
    }

    _positionStream = _locationService.ecouterPosition().listen((pos) {
      widget.apiService.envoyerPosition(pos.latitude, pos.longitude);
      widget.socketService.envoyerPosition(pos.latitude, pos.longitude);
    });
  }

  // ─── Socket.io ──────────────────────────────────────────────────────────────

  void _ecouterEvenementsTempsReel() {
    widget.socketService.onNouvelleMission((data) {
      _chargerTournee();
      _afficherSnackbar('🆕 Nouvelle mission reçue !', AppTheme.success);
    });

    widget.socketService.onTourneeReoptimisee((data) {
      setState(() {
        _alerteReoptimisation = data['raison'] ?? 'Trafic détecté';
      });
      _chargerTournee();
      _afficherSnackbar(
        '🔄 Itinéraire recalculé : ${data['raison'] ?? "trafic détecté"}',
        AppTheme.warning,
      );
    });
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  void _afficherSnackbar(String message, Color couleur) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: couleur,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    );
  }

  Future<void> _chargerTournee() async {
    setState(() => _chargement = true);
    try {
      final tournee = await widget.apiService.recupererMaTournee();
      setState(() => _tournee = tournee);
    } catch (e) {
      _afficherSnackbar('Erreur de chargement de la tournée', AppTheme.danger);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Future<void> _basculerDisponibilite(bool valeur) async {
    setState(() => _disponible = valeur);
    await widget.apiService
        .changerStatutLivreur(valeur ? 'disponible' : 'pause');
  }

  // ─── Build principal ─────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Bonjour, ${widget.utilisateur.prenom} 👋'),
        actions: [
          IconButton(
            icon: const Icon(Icons.person_outline),
            tooltip: 'Mon profil',
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) =>
                      ProfilLivreurScreen(apiService: widget.apiService),
                ),
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _chargerTournee,
          ),
        ],
      ),
      body: Column(
        children: [
          // Bandeau disponibilité
          Container(
            width: double.infinity,
            color: AppTheme.primaryDark,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
            child: Row(
              children: [
                Icon(
                  _disponible ? Icons.check_circle : Icons.pause_circle,
                  color: Colors.white,
                  size: 20,
                ),
                const SizedBox(width: 10),
                Text(
                  _disponible ? 'Disponible pour missions' : 'En pause',
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.w500),
                ),
                const Spacer(),
                Switch(
                  value: _disponible,
                  onChanged: _basculerDisponibilite,
                  activeColor: Colors.white,
                  activeTrackColor: AppTheme.accent,
                ),
              ],
            ),
          ),

          if (_alerteReoptimisation != null)
            Container(
              width: double.infinity,
              color: AppTheme.warning.withOpacity(0.15),
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
              child: Row(
                children: [
                  const Icon(Icons.warning_amber_rounded,
                      color: AppTheme.warning, size: 18),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Tournée recalculée : $_alerteReoptimisation',
                      style: const TextStyle(
                          color: AppTheme.warning, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),

          // Onglets Tournée / Historique
          Container(
            color: Colors.white,
            child: Row(
              children: [
                _onglet(0, Icons.route, 'Ma tournée'),
                _onglet(1, Icons.history, 'Historique'),
              ],
            ),
          ),

          // Contenu selon l'onglet
          Expanded(
            child: _ongletActuel == 0 ? _vueTournee() : _vueHistorique(),
          ),
        ],
      ),
    );
  }

  Widget _onglet(int index, IconData icone, String label) {
    final actif = _ongletActuel == index;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _ongletActuel = index),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: actif ? AppTheme.primary : Colors.transparent,
                width: 2.5,
              ),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icone,
                  size: 18,
                  color: actif ? AppTheme.primary : AppTheme.textSecondary),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  color: actif ? AppTheme.primary : AppTheme.textSecondary,
                  fontWeight: actif ? FontWeight.w600 : FontWeight.normal,
                  fontSize: 14,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ─── Vue Tournée ─────────────────────────────────────────────────────────────

  Widget _vueTournee() {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
          child: Row(
            children: [
              Text(
                'Ma tournée (${_tournee.length})',
                style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textPrimary),
              ),
              const Spacer(),
              const Icon(Icons.route, size: 16, color: AppTheme.textSecondary),
              const SizedBox(width: 4),
              const Text(
                'Ordre optimisé en temps réel',
                style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
              ),
            ],
          ),
        ),
        Expanded(
          child: _chargement
              ? const Center(
                  child: CircularProgressIndicator(color: AppTheme.primary))
              : _tournee.isEmpty
                  ? _etatVide()
                  : RefreshIndicator(
                      onRefresh: _chargerTournee,
                      color: AppTheme.primary,
                      child: ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                        itemCount: _tournee.length,
                        itemBuilder: (context, index) =>
                            _carteMission(_tournee[index], index),
                      ),
                    ),
        ),
      ],
    );
  }

  // ─── Vue Historique ──────────────────────────────────────────────────────────

  Widget _vueHistorique() {
    return _HistoriqueView(apiService: widget.apiService);
  }

  // ─── Widgets communs ─────────────────────────────────────────────────────────

  Widget _etatVide() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.inbox_outlined, size: 64, color: Colors.grey.shade300),
          const SizedBox(height: 16),
          const Text(
            'Aucune mission pour le moment',
            style: TextStyle(color: AppTheme.textSecondary, fontSize: 15),
          ),
        ],
      ),
    );
  }

  Widget _carteMission(Livraison livraison, int index) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => Navigator.of(context)
            .push(
              MaterialPageRoute(
                builder: (_) => LivraisonDetailScreen(
                  apiService: widget.apiService,
                  socketService: widget.socketService,
                  livraison: livraison,
                ),
              ),
            )
            .then((_) => _chargerTournee()), // Rafraîchit après retour
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: const BoxDecoration(
                    color: AppTheme.primary, shape: BoxShape.circle),
                alignment: Alignment.center,
                child: Text(
                  '${livraison.ordreTournee ?? index + 1}',
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.bold),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(livraison.nomDestinataire,
                        style: const TextStyle(
                            fontWeight: FontWeight.w600, fontSize: 15)),
                    const SizedBox(height: 4),
                    Text(
                      livraison.adresseLivraison,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          color: AppTheme.textSecondary, fontSize: 13),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        _badge(AppTheme.libelleStatut(livraison.statut),
                            AppTheme.couleurStatut(livraison.statut)),
                        const SizedBox(width: 8),
                        if (livraison.priorite == 'urgente' ||
                            livraison.priorite == 'haute')
                          _badge(
                            livraison.priorite == 'urgente'
                                ? 'URGENT'
                                : 'Priorité haute',
                            AppTheme.danger,
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  if (livraison.dureeEstimeeMin != null)
                    Text('${livraison.dureeEstimeeMin} min',
                        style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            color: AppTheme.primary)),
                  if (livraison.distanceEstimeeKm != null)
                    Text('${livraison.distanceEstimeeKm} km',
                        style: const TextStyle(
                            fontSize: 12, color: AppTheme.textSecondary)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _badge(String texte, Color couleur) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
          color: couleur.withOpacity(0.12),
          borderRadius: BorderRadius.circular(8)),
      child: Text(texte,
          style: TextStyle(
              color: couleur, fontSize: 11, fontWeight: FontWeight.w600)),
    );
  }
}

// ─── Widget Historique ────────────────────────────────────────────────────────

class _HistoriqueView extends StatefulWidget {
  final ApiService apiService;

  const _HistoriqueView({required this.apiService});

  @override
  State<_HistoriqueView> createState() => _HistoriqueViewState();
}

class _HistoriqueViewState extends State<_HistoriqueView> {
  List<Livraison> _historique = [];
  bool _chargement = true;

  @override
  void initState() {
    super.initState();
    _chargerHistorique();
  }

  Future<void> _chargerHistorique() async {
    setState(() => _chargement = true);
    try {
      final data = await widget.apiService.recupererMaTournee(historique: true);
      setState(() => _historique = data);
    } catch (e) {
      print('Erreur chargement historique : $e');
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_chargement) {
      return const Center(
          child: CircularProgressIndicator(color: AppTheme.primary));
    }

    if (_historique.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.history, size: 64, color: Colors.grey.shade300),
            const SizedBox(height: 16),
            const Text('Aucune livraison effectuée',
                style: TextStyle(color: AppTheme.textSecondary)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _chargerHistorique,
      color: AppTheme.primary,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _historique.length,
        itemBuilder: (context, index) {
          final l = _historique[index];
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: AppTheme.couleurStatut(l.statut).withOpacity(0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      l.statut == 'livree' ? Icons.check_circle : Icons.cancel,
                      color: AppTheme.couleurStatut(l.statut),
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(l.codeSuivi,
                            style: const TextStyle(
                                fontWeight: FontWeight.w600, fontSize: 13)),
                        const SizedBox(height: 2),
                        Text(l.nomDestinataire,
                            style: const TextStyle(
                                color: AppTheme.textSecondary, fontSize: 13)),
                        Text(
                          l.adresseLivraison,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: AppTheme.textSecondary, fontSize: 11),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppTheme.couleurStatut(l.statut).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      AppTheme.libelleStatut(l.statut),
                      style: TextStyle(
                        color: AppTheme.couleurStatut(l.statut),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
