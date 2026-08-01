import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../models/utilisateur.dart';
import '../../models/livraison.dart';
import '../../services/api_service.dart';
import '../../services/socket_service.dart';

class AdminHomeScreen extends StatefulWidget {
  final ApiService apiService;
  final SocketService socketService;
  final Utilisateur utilisateur;

  const AdminHomeScreen({
    super.key,
    required this.apiService,
    required this.socketService,
    required this.utilisateur,
  });

  @override
  State<AdminHomeScreen> createState() => _AdminHomeScreenState();
}

class _AdminHomeScreenState extends State<AdminHomeScreen> {
  int _ongletActuel = 0;
  List<Livraison> _livraisons = [];
  bool _chargement = true;

  @override
  void initState() {
    super.initState();
    _chargerLivraisons();

    widget.socketService.onPositionLivreur((data) {
      // À utiliser pour mettre à jour les marqueurs sur la carte admin en temps réel
    });
  }

  Future<void> _chargerLivraisons() async {
    setState(() => _chargement = true);
    try {
      final livraisons = await widget.apiService.listerLivraisons();
      setState(() => _livraisons = livraisons);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ecrans = [
      _dashboard(),
      _listeLivraisons(),
      _carteSuiviGlobal(),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Supra Delivery — Admin')),
      body: ecrans[_ongletActuel],
      floatingActionButton: _ongletActuel == 1
          ? FloatingActionButton(
              backgroundColor: AppTheme.primary,
              onPressed: () {
                // Ouvrir un formulaire de création de livraison
              },
              child: const Icon(Icons.add, color: Colors.white),
            )
          : null,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _ongletActuel,
        onDestinationSelected: (i) => setState(() => _ongletActuel = i),
        backgroundColor: Colors.white,
        indicatorColor: AppTheme.primary.withOpacity(0.15),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard, color: AppTheme.primary), label: 'Dashboard'),
          NavigationDestination(icon: Icon(Icons.list_alt_outlined), selectedIcon: Icon(Icons.list_alt, color: AppTheme.primary), label: 'Livraisons'),
          NavigationDestination(icon: Icon(Icons.map_outlined), selectedIcon: Icon(Icons.map, color: AppTheme.primary), label: 'Carte'),
        ],
      ),
    );
  }

  Widget _dashboard() {
    final enAttente = _livraisons.where((l) => l.statut == 'en_attente').length;
    final enCours = _livraisons.where((l) => ['affectee', 'en_preparation', 'en_route', 'arrivee'].contains(l.statut)).length;
    final livrees = _livraisons.where((l) => l.statut == 'livree').length;

    return RefreshIndicator(
      onRefresh: _chargerLivraisons,
      color: AppTheme.primary,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Row(
            children: [
              Expanded(child: _carteStat('En attente', enAttente.toString(), Icons.hourglass_empty, AppTheme.warning)),
              const SizedBox(width: 12),
              Expanded(child: _carteStat('En cours', enCours.toString(), Icons.local_shipping_outlined, AppTheme.info)),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: _carteStat('Livrées', livrees.toString(), Icons.check_circle_outline, AppTheme.success)),
              const SizedBox(width: 12),
              Expanded(child: _carteStat('Total', _livraisons.length.toString(), Icons.inventory_2_outlined, AppTheme.primary)),
            ],
          ),
          const SizedBox(height: 24),
          const Text('Activité récente', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          if (_chargement)
            const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator(color: AppTheme.primary)))
          else
            ..._livraisons.take(5).map(_ligneLivraisonCompacte),
        ],
      ),
    );
  }

  Widget _carteStat(String titre, String valeur, IconData icone, Color couleur) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icone, color: couleur, size: 26),
            const SizedBox(height: 10),
            Text(valeur, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
            Text(titre, style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
          ],
        ),
      ),
    );
  }

  Widget _listeLivraisons() {
    if (_chargement) {
      return const Center(child: CircularProgressIndicator(color: AppTheme.primary));
    }
    return RefreshIndicator(
      onRefresh: _chargerLivraisons,
      color: AppTheme.primary,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _livraisons.length,
        itemBuilder: (context, i) => Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: _ligneLivraisonCompacte(_livraisons[i]),
          ),
        ),
      ),
    );
  }

  Widget _ligneLivraisonCompacte(Livraison l) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l.codeSuivi, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                Text(l.nomDestinataire, style: const TextStyle(color: AppTheme.textSecondary, fontSize: 12)),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: AppTheme.couleurStatut(l.statut).withOpacity(0.12),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              AppTheme.libelleStatut(l.statut),
              style: TextStyle(color: AppTheme.couleurStatut(l.statut), fontSize: 11, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }

  Widget _carteSuiviGlobal() {
    return const Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.map_outlined, size: 64, color: AppTheme.primary),
          SizedBox(height: 16),
          Text(
            'Carte temps réel de tous les livreurs\n(flutter_map + positions live via Socket.io)',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppTheme.textSecondary),
          ),
        ],
      ),
    );
  }
}
