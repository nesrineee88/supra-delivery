import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../models/livraison.dart';
import '../../services/api_service.dart';
import '../../services/socket_service.dart';
import '../../widgets/carte_trajet.dart';
import 'package:barcode_widget/barcode_widget.dart';

class ClientHomeScreen extends StatefulWidget {
  final ApiService apiService;
  final SocketService socketService;

  const ClientHomeScreen({
    super.key,
    required this.apiService,
    required this.socketService,
  });

  @override
  State<ClientHomeScreen> createState() => _ClientHomeScreenState();
}

class _ClientHomeScreenState extends State<ClientHomeScreen> {
  final _codeController = TextEditingController();
  Livraison? _livraison;
  bool _chargement = false;
  String? _erreur;

  @override
  void initState() {
    super.initState();
    widget.socketService.connecterAnonyme();

    widget.socketService.onMajStatutLivraison((data) {
      if (_livraison != null && data['code_suivi'] == _livraison!.codeSuivi) {
        setState(() => _livraison = Livraison.fromJson(data));
        _notifierStatut(data['statut']);
      }
    });

    widget.socketService.onPositionLivreur((data) {
      if (_livraison != null && data['livreur_id'] == _livraison!.livreurId) {
        setState(() {
          _livraison = Livraison(
            id: _livraison!.id,
            codeSuivi: _livraison!.codeSuivi,
            clientId: _livraison!.clientId,
            livreurId: _livraison!.livreurId,
            nomDestinataire: _livraison!.nomDestinataire,
            telephoneDestinataire: _livraison!.telephoneDestinataire,
            adresseLivraison: _livraison!.adresseLivraison,
            lat: _livraison!.lat,
            lng: _livraison!.lng,
            priorite: _livraison!.priorite,
            statut: _livraison!.statut,
            ordreTournee: _livraison!.ordreTournee,
            distanceEstimeeKm: _livraison!.distanceEstimeeKm,
            dureeEstimeeMin: _livraison!.dureeEstimeeMin,
            livreurNom: _livraison!.livreurNom,
            livreurPrenom: _livraison!.livreurPrenom,
            livreurTelephone: _livraison!.livreurTelephone,
            livreurLat: data['lat'],
            livreurLng: data['lng'],
          );
        });
      }
    });
  }

  void _notifierStatut(String statut) {
    final messages = {
      'en_preparation': '📦 Votre commande est en préparation',
      'en_route': '🚴 Votre livreur est en route !',
      'arrivee': '📍 Votre livreur est arrivé',
      'livree': '✅ Livraison effectuée, merci !',
    };
    final message = messages[statut];
    if (message != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(message), backgroundColor: AppTheme.primary),
      );
    }
  }

  Future<void> _rechercherLivraison() async {
    if (_codeController.text.trim().isEmpty) return;
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      final livraison = await widget.apiService.suivreLivraison(_codeController.text.trim());
      setState(() => _livraison = livraison);

      widget.socketService.suivreLivraison(livraison.codeSuivi);
    } catch (e) {
      setState(() => _erreur = 'Livraison introuvable. Vérifiez le code.');
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Suivre ma livraison')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _codeController,
                    decoration: const InputDecoration(
                      labelText: 'Code de suivi (ex: APX-2026-00123)',
                      prefixIcon: Icon(Icons.search, color: AppTheme.primary),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                SizedBox(
                  height: 56,
                  child: ElevatedButton(
                    onPressed: _chargement ? null : _rechercherLivraison,
                    child: _chargement
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                          )
                        : const Icon(Icons.arrow_forward),
                  ),
                ),
              ],
            ),
            if (_erreur != null) ...[
              const SizedBox(height: 12),
              Text(_erreur!, style: const TextStyle(color: AppTheme.danger)),
            ],
            const SizedBox(height: 24),
            if (_livraison != null) Expanded(child: _suiviLivraison(_livraison!)),
            if (_livraison == null && !_chargement)
              Expanded(
                child: Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.local_shipping_outlined, size: 64, color: Colors.grey.shade300),
                      const SizedBox(height: 16),
                      const Text(
                        'Entrez votre code de suivi\npour voir votre livraison',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppTheme.textSecondary),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _suiviLivraison(Livraison livraison) {
    final etapes = ['en_attente', 'affectee', 'en_preparation', 'en_route', 'arrivee', 'livree'];
    final etapeActuelle = etapes.indexOf(livraison.statut);

    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CarteTrajet(
            livreurLat: livraison.livreurLat,
            livreurLng: livraison.livreurLng,
            destinationLat: livraison.lat,
            destinationLng: livraison.lng,
            height: 200,
          ),
          const SizedBox(height: 20),

          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(livraison.codeSuivi,
                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                      const Spacer(),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppTheme.couleurStatut(livraison.statut).withOpacity(0.12),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          AppTheme.libelleStatut(livraison.statut),
                          style: TextStyle(
                            color: AppTheme.couleurStatut(livraison.statut),
                            fontWeight: FontWeight.w600,
                            fontSize: 12,
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (livraison.livreurNom != null) ...[
                    const Divider(height: 24),
                    Row(
                      children: [
                        const CircleAvatar(
                          backgroundColor: AppTheme.primary,
                          child: Icon(Icons.person, color: Colors.white, size: 20),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${livraison.livreurPrenom} ${livraison.livreurNom}',
                                  style: const TextStyle(fontWeight: FontWeight.w600)),
                              const Text('Votre livreur',
                                  style: TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.phone, color: AppTheme.primary),
                          onPressed: () {},
                        ),
                      ],
                    ),
                  ],
                  if (livraison.dureeEstimeeMin != null) ...[
                    const Divider(height: 24),
                    Row(
                      children: [
                        const Icon(Icons.timer_outlined, size: 18, color: AppTheme.primary),
                        const SizedBox(width: 8),
                        Text('Arrivée estimée dans ${livraison.dureeEstimeeMin} min'),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),

          // Code-barres pour validation par le livreur
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                children: [
                  const Text(
                    'Présentez ce code au livreur',
                    style: TextStyle(fontSize: 13, color: AppTheme.textSecondary),
                  ),
                  const SizedBox(height: 12),
                  BarcodeWidget(
                    barcode: Barcode.code128(),
                    data: livraison.codeSuivi,
                    width: double.infinity,
                    height: 80,
                    drawText: true,
                    style: const TextStyle(fontSize: 12, letterSpacing: 2),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),

          ...List.generate(etapes.length, (i) {
            final estPasse = i <= etapeActuelle;
            final libelles = {
              'en_attente': 'Commande reçue',
              'affectee': 'Livreur assigné',
              'en_preparation': 'En préparation',
              'en_route': 'Livreur en route',
              'arrivee': 'Livreur arrivé',
              'livree': 'Livré',
            };
            return Row(
              children: [
                Column(
                  children: [
                    Container(
                      width: 16,
                      height: 16,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: estPasse ? AppTheme.primary : Colors.grey.shade300,
                      ),
                    ),
                    if (i < etapes.length - 1)
                      Container(
                        width: 2,
                        height: 30,
                        color: estPasse ? AppTheme.primary : Colors.grey.shade300,
                      ),
                  ],
                ),
                const SizedBox(width: 14),
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Text(
                    libelles[etapes[i]]!,
                    style: TextStyle(
                      color: estPasse ? AppTheme.textPrimary : AppTheme.textSecondary,
                      fontWeight: estPasse ? FontWeight.w600 : FontWeight.normal,
                    ),
                  ),
                ),
              ],
            );
          }),
        ],
      ),
    );
  }
}