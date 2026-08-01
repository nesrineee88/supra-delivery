-- =====================================================
-- Données de test (seed) pour Aphex
-- Mot de passe pour tous les comptes de test : "password123"
-- Hash bcrypt correspondant ci-dessous
-- =====================================================

-- Admin
INSERT INTO users (id, nom, prenom, email, telephone, mot_de_passe, role) VALUES
('a0000000-0000-0000-0000-000000000001', 'Ben Ali', 'Sami', 'admin@aphex.com', '+21620000001',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'admin');

-- Livreurs
INSERT INTO users (id, nom, prenom, email, telephone, mot_de_passe, role) VALUES
('b0000000-0000-0000-0000-000000000001', 'Trabelsi', 'Karim', 'karim.livreur@aphex.com', '+21620000002',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'livreur'),
('b0000000-0000-0000-0000-000000000002', 'Gharbi', 'Mohamed', 'mohamed.livreur@aphex.com', '+21620000003',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'livreur');

INSERT INTO livreurs (id, type_vehicule, immatriculation, statut, position) VALUES
('b0000000-0000-0000-0000-000000000001', 'moto', '123-TUN-456', 'disponible',
 ST_SetSRID(ST_MakePoint(10.6346, 35.8254), 4326)::geography), -- Sousse centre
('b0000000-0000-0000-0000-000000000002', 'voiture', '789-TUN-321', 'disponible',
 ST_SetSRID(ST_MakePoint(10.6084, 35.8167), 4326)::geography); -- Sousse, autre quartier

-- Clients
INSERT INTO users (id, nom, prenom, email, telephone, mot_de_passe, role) VALUES
('c0000000-0000-0000-0000-000000000001', 'Jlassi', 'Amine', 'amine.client@aphex.com', '+21620000004',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'client');

INSERT INTO clients (id) VALUES ('c0000000-0000-0000-0000-000000000001');

-- Une livraison de test (non affectée, pour tester l'affectation auto)
INSERT INTO livraisons (
    id, code_suivi, client_id, nom_destinataire, telephone_destinataire,
    adresse_livraison, position_livraison, priorite
) VALUES (
    'd0000000-0000-0000-0000-000000000001', 'APX-2026-00001', 'c0000000-0000-0000-0000-000000000001',
    'Amine Jlassi', '+21620000004', 'Avenue Hedi Chaker, Sousse',
    ST_SetSRID(ST_MakePoint(10.6420, 35.8290), 4326)::geography, 'normale'
);
