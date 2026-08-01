import 'dart:async';
import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart' as ll;
import '../../theme/app_theme.dart';
import '../../models/livraison.dart';
import '../../services/api_service.dart';
import '../../services/socket_service.dart';
import '../../services/location_service.dart';
import '../../widgets/carte_trajet.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

class LivraisonDetailScreen extends StatefulWidget {
  final ApiService apiService;
  final SocketService socketService;
  final Livraison livraison;

  const LivraisonDetailScreen({
    super.key,
    required this.apiService,
    required this.socketService,
    required this.livraison,
  });

  @override
  State<LivraisonDetailScreen> createState() => _LivraisonDetailScreenState();
}

class _LivraisonDetailScreenState extends State<LivraisonDetailScreen> {
  bool _chargement = false;
  final _locationService = LocationService();
  StreamSubscription? _positionStream;

  double? _livreurLat;
  double? _livreurLng;
  List<ll.LatLng> _pointsTrajet = [];
  int? _dureeMin;
  double? _distanceKm;

  @override
  void initState() {
    super.initState();
    _demarrerSuiviPosition();
  }

  @override
  void dispose() {
    _positionStream?.cancel();
    super.dispose();
  }

  Future<void> _demarrerSuiviPosition() async {
    final position = await _locationService.positionActuelle();
    if (position != null) {
      setState(() {
        _livreurLat = position.latitude;
        _livreurLng = position.longitude;
      });
      _chargerTrajet();
      _envoyerPosition(position.latitude, position.longitude);
    }

    _positionStream = _locationService.ecouterPosition().listen((pos) {
      setState(() {
        _livreurLat = pos.latitude;
        _livreurLng = pos.longitude;
      });
      _envoyerPosition(pos.latitude, pos.longitude);
    });
  }

  void _envoyerPosition(double lat, double lng) {
    widget.apiService.envoyerPosition(lat, lng);
    widget.socketService.envoyerPosition(lat, lng);
  }

  Future<void> _chargerTrajet() async {
    if (_livreurLat == null || _livreurLng == null) return;
    try {
      final resultat = await widget.apiService.recupererTrajet(
        _livreurLat!,
        _livreurLng!,
        widget.livraison.lat,
        widget.livraison.lng,
      );
      final coords = resultat['points'] as List<List<double>>;
      setState(() {
        _pointsTrajet = coords.map((c) => ll.LatLng(c[0], c[1])).toList();
        _dureeMin = resultat['dureeMin'] as int?;
        _distanceKm = resultat['distanceKm'] as double?;
      });
      print('✅ Trajet chargé : ${coords.length} points, $_dureeMin min, $_distanceKm km');
    } catch (e) {
      print('❌ Erreur chargement trajet : $e');
    }
  }

  Future<void> _changerStatut(String statut) async {
    setState(() => _chargement = true);
    try {
      await widget.apiService.changerStatutLivraison(widget.livraison.id, statut);
      if (mounted) Navigator.of(context).pop();
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  void _afficherOptionsValidation() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Méthode de validation', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 20),
            _optionValidation(Icons.qr_code_scanner, 'Scanner le code-barres du client', 'qr_code'),
            _optionValidation(Icons.sms_outlined, 'Code OTP envoyé au client', 'otp'),
            _optionValidation(Icons.draw_outlined, 'Signature numérique', 'signature'),
            _optionValidation(Icons.camera_alt_outlined, 'Photo de preuve', 'photo'),
          ],
        ),
      ),
    );
  }

  Widget _optionValidation(IconData icone, String titre, String methode) {
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: AppTheme.primary.withOpacity(0.1),
        child: Icon(icone, color: AppTheme.primary),
      ),
      title: Text(titre),
      trailing: const Icon(Icons.chevron_right),
      onTap: () {
        Navigator.pop(context);
        if (methode == 'qr_code') {
          _ouvrirScanner();
        } else {
          _validerAvecMethode(methode);
        }
      },
    );
  }

  Future<void> _ouvrirScanner() async {
    final codeScanne = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const _EcranScanner()),
    );

    if (codeScanne == null || !mounted) return;

    if (codeScanne == widget.livraison.codeSuivi) {
      _validerAvecMethode('qr_code');
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('❌ Code scanné ne correspond pas à cette livraison'),
          backgroundColor: AppTheme.danger,
        ),
      );
    }
  }

  Future<void> _validerAvecMethode(String methode) async {
    setState(() => _chargement = true);
    try {
      await widget.apiService.validerLivraison(
        widget.livraison.id,
        methode: methode,
        preuve: 'preuve_simulee_$methode',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('✅ Livraison validée avec succès'), backgroundColor: AppTheme.success),
        );
        Navigator.of(context).pop();
      }
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final livraison = widget.livraison;

    return Scaffold(
      appBar: AppBar(title: Text(livraison.codeSuivi)),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            CarteTrajet(
              livreurLat: _livreurLat,
              livreurLng: _livreurLng,
              destinationLat: livraison.lat,
              destinationLng: livraison.lng,
              pointsTrajet: _pointsTrajet,
            ),
            const SizedBox(height: 20),

            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _ligneInfo(Icons.person_outline, livraison.nomDestinataire),
                    const Divider(height: 20),
                    _ligneInfo(Icons.phone_outlined, livraison.telephoneDestinataire),
                    const Divider(height: 20),
                    _ligneInfo(Icons.location_on_outlined, livraison.adresseLivraison),
                    const Divider(height: 20),
                    _ligneInfo(
                      Icons.timer_outlined,
                      _dureeMin != null
                          ? '$_dureeMin min · ${_distanceKm?.toStringAsFixed(1)} km'
                          : (livraison.dureeEstimeeMin != null
                              ? '${livraison.dureeEstimeeMin} min · ${livraison.distanceEstimeeKm} km'
                              : 'Calcul en cours...'),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),

            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: AppTheme.couleurStatut(livraison.statut).withOpacity(0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.circle, size: 10, color: AppTheme.couleurStatut(livraison.statut)),
                  const SizedBox(width: 8),
                  Text(
                    AppTheme.libelleStatut(livraison.statut),
                    style: TextStyle(color: AppTheme.couleurStatut(livraison.statut), fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),

            const Spacer(),

            if (_chargement)
              const Center(child: CircularProgressIndicator(color: AppTheme.primary))
            else if (livraison.statut == 'affectee' || livraison.statut == 'en_preparation')
              ElevatedButton.icon(
                onPressed: () => _changerStatut('en_route'),
                icon: const Icon(Icons.navigation_outlined),
                label: const Text('Démarrer la livraison'),
              )
            else if (livraison.statut == 'en_route')
              ElevatedButton.icon(
                onPressed: () => _changerStatut('arrivee'),
                icon: const Icon(Icons.location_on),
                label: const Text("Je suis arrivé chez le client"),
              )
            else if (livraison.statut == 'arrivee')
              ElevatedButton.icon(
                onPressed: _afficherOptionsValidation,
                icon: const Icon(Icons.check_circle_outline),
                label: const Text('Valider la livraison'),
              ),
          ],
        ),
      ),
    );
  }

  Widget _ligneInfo(IconData icone, String texte) {
    return Row(
      children: [
        Icon(icone, size: 20, color: AppTheme.primary),
        const SizedBox(width: 12),
        Expanded(child: Text(texte, style: const TextStyle(fontSize: 14))),
      ],
    );
  }
}

/// Écran de scan caméra (code-barres ou QR code)
class _EcranScanner extends StatefulWidget {
  const _EcranScanner();

  @override
  State<_EcranScanner> createState() => _EcranScannerState();
}

class _EcranScannerState extends State<_EcranScanner> {
  bool _dejaScanne = false;
  late final MobileScannerController _controller;

  @override
  void initState() {
    super.initState();
    _controller = MobileScannerController(
      formats: [BarcodeFormat.code128, BarcodeFormat.qrCode],
      detectionSpeed: DetectionSpeed.normal,
      returnImage: false,
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scanner le code'),
        backgroundColor: Colors.black,
        actions: [
          IconButton(
            icon: const Icon(Icons.flash_on, color: Colors.white),
            onPressed: () => _controller.toggleTorch(),
          ),
        ],
      ),
      backgroundColor: Colors.black,
      body: MobileScanner(
        controller: _controller,
        onDetect: (capture) {
          print('🔍 Barcodes détectés : ${capture.barcodes.length}');
          for (final barcode in capture.barcodes) {
            print('📦 Valeur : ${barcode.rawValue}, Format : ${barcode.format}');
          }
          if (_dejaScanne) return;
          final List<Barcode> barcodes = capture.barcodes;
          if (barcodes.isNotEmpty && barcodes.first.rawValue != null) {
            _dejaScanne = true;
            Navigator.of(context).pop(barcodes.first.rawValue);
          }
        },
      ),
    );
  }
}