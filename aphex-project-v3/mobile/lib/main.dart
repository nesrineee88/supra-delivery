import 'package:flutter/material.dart';
import 'theme/app_theme.dart';
import 'services/api_service.dart';
import 'services/socket_service.dart';
import 'screens/auth/welcome_screen.dart';

void main() {
  runApp(const SupraDeliveryApp());
}

class SupraDeliveryApp extends StatelessWidget {
  const SupraDeliveryApp({super.key});

  @override
  Widget build(BuildContext context) {
    final apiService = ApiService();
    final socketService = SocketService();

    return MaterialApp(
      title: 'Supra Delivery',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.themeData,
      home: WelcomeScreen(
        apiService: apiService,
        socketService: socketService,
      ),
    );
  }
}
