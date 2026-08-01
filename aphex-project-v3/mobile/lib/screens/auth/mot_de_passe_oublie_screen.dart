import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';
import '../../services/api_service.dart';

class MotDePasseOublieScreen extends StatefulWidget {
  final ApiService apiService;
  const MotDePasseOublieScreen({super.key, required this.apiService});

  @override
  State<MotDePasseOublieScreen> createState() =>
      _MotDePasseOublieScreenState();
}

class _MotDePasseOublieScreenState extends State<MotDePasseOublieScreen> {
  final _emailController = TextEditingController();
  final _codeController = TextEditingController();
  final _nouveauMotDePasseController = TextEditingController();
  int _etape = 0; // 0 = demande, 1 = code + nouveau mdp, 2 = terminé
  bool _chargement = false;
  String? _erreur;

  Future<void> _envoyerDemande() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      await widget.apiService.motDePasseOublie(_emailController.text.trim());
      setState(() => _etape = 1);
    } catch (e) {
      setState(() => _erreur = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Future<void> _reinitialiser() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      await widget.apiService.reinitialiserMotDePasse(
        _emailController.text.trim(),
        _codeController.text.trim(),
        _nouveauMotDePasseController.text,
      );
      setState(() => _etape = 2);
    } catch (e) {
      setState(() => _erreur = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Mot de passe oublié')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: _construireEtape(),
        ),
      ),
    );
  }

  Widget _construireEtape() {
    if (_etape == 2) {
      return Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.check_circle, color: AppTheme.success, size: 56),
          const SizedBox(height: 16),
          const Text('Mot de passe réinitialisé avec succès',
              textAlign: TextAlign.center),
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Retour à la connexion'),
          ),
        ],
      );
    }

    if (_etape == 1) {
      return ListView(
        children: [
          Text(
            'Un code à 6 chiffres a été envoyé à ${_emailController.text}',
            style: const TextStyle(color: AppTheme.textSecondary),
          ),
          const SizedBox(height: 20),
          TextField(
            controller: _codeController,
            keyboardType: TextInputType.number,
            maxLength: 6,
            decoration: const InputDecoration(labelText: 'Code de vérification'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _nouveauMotDePasseController,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Nouveau mot de passe'),
          ),
          if (_erreur != null) ...[
            const SizedBox(height: 10),
            Text(_erreur!, style: const TextStyle(color: AppTheme.danger)),
          ],
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: _chargement ? null : _reinitialiser,
            child: _chargement
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                        color: Colors.white, strokeWidth: 2.5))
                : const Text('Réinitialiser le mot de passe'),
          ),
        ],
      );
    }

    return ListView(
      children: [
        const Text(
          "Entre ton email, on t'enverra un code de réinitialisation valable 1 heure.",
          style: TextStyle(color: AppTheme.textSecondary),
        ),
        const SizedBox(height: 20),
        TextField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(
            labelText: 'Email',
            prefixIcon: Icon(Icons.email_outlined, color: AppTheme.primary),
          ),
        ),
        if (_erreur != null) ...[
          const SizedBox(height: 10),
          Text(_erreur!, style: const TextStyle(color: AppTheme.danger)),
        ],
        const SizedBox(height: 20),
        ElevatedButton(
          onPressed: _chargement ? null : _envoyerDemande,
          child: _chargement
              ? const SizedBox(
                  height: 20,
                  width: 20,
                  child: CircularProgressIndicator(
                      color: Colors.white, strokeWidth: 2.5))
              : const Text('Envoyer le code'),
        ),
      ],
    );
  }
}
