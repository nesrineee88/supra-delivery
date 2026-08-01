import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../services/api_service.dart';

class ProfilLivreurScreen extends StatefulWidget {
  final ApiService apiService;

  const ProfilLivreurScreen({super.key, required this.apiService});

  @override
  State<ProfilLivreurScreen> createState() => _ProfilLivreurScreenState();
}

class _ProfilLivreurScreenState extends State<ProfilLivreurScreen> {
  Map<String, dynamic>? _profil;
  List<dynamic> _demandesZone = [];
  bool _chargement = true;
  final _telephoneController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    setState(() => _chargement = true);
    try {
      final profil = await widget.apiService.monProfilLivreur();
      final demandes = await widget.apiService.mesDemandesZone();
      setState(() {
        _profil = profil;
        _demandesZone = demandes;
        _telephoneController.text = profil['telephone'] ?? '';
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Future<void> _enregistrerTelephone() async {
    try {
      await widget.apiService
          .modifierMonProfilLivreur(telephone: _telephoneController.text.trim());
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Téléphone mis à jour')));
      }
      _charger();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    }
  }

  void _ouvrirChangementMotDePasse() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _FormulaireChangementMotDePasse(apiService: widget.apiService),
    );
  }

  void _ouvrirDemandeZone() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => _FormulaireDemandeZone(
        apiService: widget.apiService,
        onEnvoyee: _charger,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Mon profil')),
      body: _chargement
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _charger,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  Center(
                    child: Container(
                      width: 84,
                      height: 84,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [AppTheme.primary, AppTheme.primaryLight],
                        ),
                        shape: BoxShape.circle,
                      ),
                      child: Center(
                        child: Text(
                          '${_profil?['prenom']?[0] ?? ''}${_profil?['nom']?[0] ?? ''}'
                              .toUpperCase(),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 28,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Center(
                    child: Text(
                      '${_profil?['prenom'] ?? ''} ${_profil?['nom'] ?? ''}',
                      style: const TextStyle(
                          fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                  ),
                  Center(
                    child: Text(
                      _profil?['code_livreur'] ?? '',
                      style: const TextStyle(
                          color: AppTheme.primary, fontFamily: 'monospace'),
                    ),
                  ),
                  const SizedBox(height: 24),

                  _carteInfo('Email', _profil?['email'] ?? '—', Icons.email_outlined),
                  const SizedBox(height: 12),
                  _carteInfo('Véhicule', _profil?['type_vehicule'] ?? '—',
                      Icons.two_wheeler_outlined),
                  const SizedBox(height: 12),
                  _carteInfo('Zone actuelle',
                      _profil?['nom_gouvernorat'] ?? '—', Icons.map_outlined),
                  const SizedBox(height: 12),
                  _carteInfo(
                      'Note moyenne',
                      '⭐ ${_profil?['note_moyenne'] ?? '5.0'} / 5',
                      Icons.star_border),

                  const SizedBox(height: 24),
                  const Text('Modifier mon téléphone',
                      style: TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _telephoneController,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(
                            prefixIcon: Icon(Icons.phone_outlined,
                                color: AppTheme.primary),
                            hintText: 'Numéro de téléphone',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: _enregistrerTelephone,
                        child: const Text('Enregistrer'),
                      ),
                    ],
                  ),

                  const SizedBox(height: 24),
                  ListTile(
                    tileColor: Colors.white,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12)),
                    leading: const Icon(Icons.lock_outline, color: AppTheme.primary),
                    title: const Text('Changer mon mot de passe'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _ouvrirChangementMotDePasse,
                  ),
                  const SizedBox(height: 10),
                  ListTile(
                    tileColor: Colors.white,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12)),
                    leading:
                        const Icon(Icons.map_outlined, color: AppTheme.primary),
                    title: const Text('Demander un changement de zone'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: _ouvrirDemandeZone,
                  ),

                  if (_demandesZone.isNotEmpty) ...[
                    const SizedBox(height: 24),
                    const Text('Historique de mes demandes de zone',
                        style: TextStyle(fontWeight: FontWeight.w600)),
                    const SizedBox(height: 8),
                    ..._demandesZone.map((d) => Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                d['statut'] == 'validee'
                                    ? Icons.check_circle
                                    : d['statut'] == 'refusee'
                                        ? Icons.cancel
                                        : Icons.hourglass_empty,
                                color: d['statut'] == 'validee'
                                    ? AppTheme.success
                                    : d['statut'] == 'refusee'
                                        ? AppTheme.danger
                                        : AppTheme.warning,
                                size: 18,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                    '${d['ancienne_zone'] ?? '—'} → ${d['nouvelle_zone_demandee']}'),
                              ),
                              Text(
                                d['statut'],
                                style: const TextStyle(
                                    fontSize: 12, color: AppTheme.textSecondary),
                              ),
                            ],
                          ),
                        )),
                  ],
                ],
              ),
            ),
    );
  }

  Widget _carteInfo(String label, String valeur, IconData icone) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(icone, color: AppTheme.primary, size: 20),
          const SizedBox(width: 12),
          Text(label, style: const TextStyle(color: AppTheme.textSecondary)),
          const Spacer(),
          Text(valeur, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}

class _FormulaireChangementMotDePasse extends StatefulWidget {
  final ApiService apiService;
  const _FormulaireChangementMotDePasse({required this.apiService});

  @override
  State<_FormulaireChangementMotDePasse> createState() =>
      _FormulaireChangementMotDePasseState();
}

class _FormulaireChangementMotDePasseState
    extends State<_FormulaireChangementMotDePasse> {
  final _ancienController = TextEditingController();
  final _nouveauController = TextEditingController();
  bool _chargement = false;
  String? _erreur;

  Future<void> _valider() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      await widget.apiService.changerMonMotDePasse(
        _ancienController.text,
        _nouveauController.text,
      );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _erreur = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text('Changer mon mot de passe',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          TextField(
            controller: _ancienController,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Ancien mot de passe'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _nouveauController,
            obscureText: true,
            decoration: const InputDecoration(
                labelText: 'Nouveau mot de passe (6 caractères min.)'),
          ),
          if (_erreur != null) ...[
            const SizedBox(height: 10),
            Text(_erreur!, style: const TextStyle(color: AppTheme.danger)),
          ],
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: _chargement ? null : _valider,
            child: _chargement
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                        color: Colors.white, strokeWidth: 2.5),
                  )
                : const Text('Valider'),
          ),
        ],
      ),
    );
  }
}

class _FormulaireDemandeZone extends StatefulWidget {
  final ApiService apiService;
  final VoidCallback onEnvoyee;
  const _FormulaireDemandeZone({required this.apiService, required this.onEnvoyee});

  @override
  State<_FormulaireDemandeZone> createState() => _FormulaireDemandeZoneState();
}

class _FormulaireDemandeZoneState extends State<_FormulaireDemandeZone> {
  List<dynamic> _zones = [];
  String? _zoneSelectionnee;
  bool _chargement = false;
  bool _chargementZones = true;
  String? _erreur;

  @override
  void initState() {
    super.initState();
    _chargerZones();
  }

  Future<void> _chargerZones() async {
    try {
      final zones = await widget.apiService.listerZones();
      setState(() {
        _zones = zones;
        _chargementZones = false;
      });
    } catch (e) {
      setState(() => _chargementZones = false);
    }
  }

  Future<void> _envoyer() async {
    if (_zoneSelectionnee == null) return;
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      await widget.apiService.demanderChangementZone(_zoneSelectionnee!);
      widget.onEnvoyee();
      if (mounted) {
        Navigator.pop(context);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
                'Demande envoyée — le changement sera appliqué par le système dès validation par un administrateur'),
          ),
        );
      }
    } catch (e) {
      setState(() => _erreur = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text('Demande de changement de zone',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 6),
          const Text(
            'Votre demande sera envoyée à un administrateur. Le changement sera appliqué automatiquement par le système une fois validé.',
            style: TextStyle(color: AppTheme.textSecondary, fontSize: 13),
          ),
          const SizedBox(height: 16),
          _chargementZones
              ? const Center(child: CircularProgressIndicator())
              : DropdownButtonFormField<String>(
                  value: _zoneSelectionnee,
                  decoration: const InputDecoration(labelText: 'Nouvelle zone souhaitée'),
                  items: _zones
                      .map((z) => DropdownMenuItem<String>(
                            value: z['code_zone'] as String,
                            child: Text(z['nom_gouvernorat']),
                          ))
                      .toList(),
                  onChanged: (v) => setState(() => _zoneSelectionnee = v),
                ),
          if (_erreur != null) ...[
            const SizedBox(height: 10),
            Text(_erreur!, style: const TextStyle(color: AppTheme.danger)),
          ],
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: (_chargement || _zoneSelectionnee == null) ? null : _envoyer,
            child: _chargement
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                        color: Colors.white, strokeWidth: 2.5),
                  )
                : const Text('Envoyer la demande'),
          ),
        ],
      ),
    );
  }
}
