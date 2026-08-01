import 'package:flutter/material.dart';

/// Thème central de l'application Supra Delivery - palette violette
class AppTheme {
  // Couleurs principales
  static const Color primary = Color(0xFF6A1FB0);      // Violet principal
  static const Color primaryDark = Color(0xFF4A1380);  // Violet foncé
  static const Color primaryLight = Color(0xFF9B5DE5); // Violet clair
  static const Color accent = Color(0xFFC77DFF);       // Violet accent/highlight

  static const Color background = Color(0xFFF7F4FB);   // Fond légèrement violacé
  static const Color surface = Colors.white;
  static const Color textPrimary = Color(0xFF1E1426);
  static const Color textSecondary = Color(0xFF6B6175);

  // Couleurs de statut (utilisées pour badges de livraison)
  static const Color success = Color(0xFF2ECC71);
  static const Color warning = Color(0xFFF5A623);
  static const Color danger = Color(0xFFE74C3C);
  static const Color info = Color(0xFF3498DB);

  static ThemeData get themeData {
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: background,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primary,
        primary: primary,
        secondary: accent,
        background: background,
        brightness: Brightness.light,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
        titleTextStyle: TextStyle(
          color: Colors.white,
          fontSize: 20,
          fontWeight: FontWeight.w600,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 24),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
          elevation: 0,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        contentPadding: const EdgeInsets.symmetric(vertical: 16, horizontal: 18),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: Colors.grey.shade300),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: Colors.grey.shade300),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: primary, width: 2),
        ),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 2,
        shadowColor: primary.withOpacity(0.08),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      textTheme: const TextTheme(
        headlineMedium: TextStyle(color: textPrimary, fontWeight: FontWeight.bold),
        bodyLarge: TextStyle(color: textPrimary),
        bodyMedium: TextStyle(color: textSecondary),
      ),
    );
  }

  /// Couleur associée à chaque statut de livraison (pour badges)
  static Color couleurStatut(String statut) {
    switch (statut) {
      case 'en_attente':
        return Colors.grey;
      case 'affectee':
        return info;
      case 'en_preparation':
        return warning;
      case 'en_route':
        return primaryLight;
      case 'arrivee':
        return accent;
      case 'livree':
        return success;
      case 'annulee':
        return danger;
      default:
        return Colors.grey;
    }
  }

  static String libelleStatut(String statut) {
    switch (statut) {
      case 'en_attente':
        return 'En attente';
      case 'affectee':
        return 'Affectée';
      case 'en_preparation':
        return 'En préparation';
      case 'en_route':
        return 'En route';
      case 'arrivee':
        return 'Arrivé';
      case 'livree':
        return 'Livrée';
      case 'annulee':
        return 'Annulée';
      default:
        return statut;
    }
  }
}
