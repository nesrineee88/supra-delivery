import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' as ll;
import '../theme/app_theme.dart';

/// Widget de carte réutilisable affichant : position livreur, position client, trajet
class CarteTrajet extends StatefulWidget {
  final double? livreurLat;
  final double? livreurLng;
  final double destinationLat;
  final double destinationLng;
  final List<ll.LatLng>? pointsTrajet;
  final double height;

  const CarteTrajet({
    super.key,
    this.livreurLat,
    this.livreurLng,
    required this.destinationLat,
    required this.destinationLng,
    this.pointsTrajet,
    this.height = 220,
  });

  @override
  State<CarteTrajet> createState() => _CarteTrajetState();
}

class _CarteTrajetState extends State<CarteTrajet> {
  final MapController _mapController = MapController();

  @override
  Widget build(BuildContext context) {
    final centre = widget.livreurLat != null
        ? ll.LatLng(
            (widget.livreurLat! + widget.destinationLat) / 2,
            (widget.livreurLng! + widget.destinationLng) / 2,
          )
        : ll.LatLng(widget.destinationLat, widget.destinationLng);

    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: SizedBox(
        height: widget.height,
        child: Stack(
          children: [
            FlutterMap(
              mapController: _mapController,
              options: MapOptions(
                initialCenter: centre,
                initialZoom: 14,
                interactionOptions: const InteractionOptions(
                  flags: InteractiveFlag.all,
                ),
              ),
              children: [
                TileLayer(
                  urlTemplate:
                      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
                  subdomains: const ['a', 'b', 'c', 'd'],
                  userAgentPackageName: 'com.supradelivery.mobile',
                ),
                if (widget.pointsTrajet != null &&
                    widget.pointsTrajet!.isNotEmpty)
                  PolylineLayer(
                    polylines: [
                      Polyline(
                        points: widget.pointsTrajet!,
                        strokeWidth: 4,
                        color: AppTheme.primary,
                      ),
                    ],
                  ),
                MarkerLayer(
                  markers: [
                    Marker(
                      point: ll.LatLng(
                          widget.destinationLat, widget.destinationLng),
                      width: 40,
                      height: 40,
                      child: const Icon(
                        Icons.location_on,
                        color: AppTheme.danger,
                        size: 36,
                      ),
                    ),
                    if (widget.livreurLat != null && widget.livreurLng != null)
                      Marker(
                        point:
                            ll.LatLng(widget.livreurLat!, widget.livreurLng!),
                        width: 40,
                        height: 40,
                        child: Container(
                          decoration: BoxDecoration(
                            color: AppTheme.primary,
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 3),
                            boxShadow: [
                              BoxShadow(
                                  color: Colors.black.withOpacity(0.2),
                                  blurRadius: 4),
                            ],
                          ),
                          child: const Icon(Icons.two_wheeler,
                              color: Colors.white, size: 20),
                        ),
                      ),
                  ],
                ),
              ],
            ),
            // Boutons de zoom manuels (utiles sur émulateur sans pinch-to-zoom)
            Positioned(
              right: 8,
              bottom: 8,
              child: Column(
                children: [
                  _boutonZoom(Icons.add, () {
                    _mapController.move(
                      _mapController.camera.center,
                      _mapController.camera.zoom + 1,
                    );
                  }),
                  const SizedBox(height: 6),
                  _boutonZoom(Icons.remove, () {
                    _mapController.move(
                      _mapController.camera.center,
                      _mapController.camera.zoom - 1,
                    );
                  }),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _boutonZoom(IconData icone, VoidCallback onTap) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(8),
      elevation: 2,
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Icon(icone, size: 20, color: AppTheme.primary),
        ),
      ),
    );
  }
}
