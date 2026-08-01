-- =====================================================
-- APHEX - Système de Gestion de Flotte de Livraison
-- Schéma de base de données PostgreSQL + PostGIS
-- =====================================================

-- Activer l'extension PostGIS pour la géolocalisation
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- 1. UTILISATEURS (Admin, Livreur, Client)
-- =====================================================
CREATE TYPE user_role AS ENUM ('admin', 'livreur', 'client');

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    telephone VARCHAR(20),
    mot_de_passe VARCHAR(255) NOT NULL, -- haché avec bcrypt
    role user_role NOT NULL,
    photo_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- 2. LIVREURS (infos spécifiques + position en temps réel)
-- =====================================================
CREATE TYPE statut_livreur AS ENUM ('disponible', 'en_livraison', 'hors_ligne', 'pause');
CREATE TYPE type_vehicule AS ENUM ('moto', 'voiture', 'velo', 'camionnette');

CREATE TABLE livreurs (
    id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    type_vehicule type_vehicule NOT NULL,
    immatriculation VARCHAR(20),
    statut statut_livreur DEFAULT 'hors_ligne',
    -- Position GPS en temps réel (PostGIS Point: longitude, latitude)
    position GEOGRAPHY(POINT, 4326),
    derniere_maj_position TIMESTAMP,
    note_moyenne DECIMAL(3,2) DEFAULT 5.0,
    nombre_livraisons INT DEFAULT 0
);

-- Index spatial pour recherche rapide "livreur le plus proche"
CREATE INDEX idx_livreurs_position ON livreurs USING GIST(position);

-- =====================================================
-- 3. CLIENTS (infos spécifiques)
-- =====================================================
CREATE TABLE clients (
    id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    adresse_defaut VARCHAR(255)
);

-- =====================================================
-- 4. LIVRAISONS
-- =====================================================
CREATE TYPE statut_livraison AS ENUM (
    'en_attente',       -- créée, pas encore affectée
    'affectee',         -- livreur assigné
    'en_preparation',
    'en_route',         -- livreur a démarré
    'arrivee',          -- livreur arrivé chez le client
    'livree',           -- validée
    'annulee'
);

CREATE TYPE priorite_livraison AS ENUM ('basse', 'normale', 'haute', 'urgente');

CREATE TABLE livraisons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code_suivi VARCHAR(20) UNIQUE NOT NULL, -- ex: APX-2026-00123

    client_id UUID REFERENCES clients(id),
    livreur_id UUID REFERENCES livreurs(id),

    -- Infos destinataire (peut différer du compte client)
    nom_destinataire VARCHAR(150) NOT NULL,
    telephone_destinataire VARCHAR(20) NOT NULL,
    adresse_livraison VARCHAR(255) NOT NULL,
    position_livraison GEOGRAPHY(POINT, 4326) NOT NULL,

    -- Point de départ (entrepôt/magasin)
    position_depart GEOGRAPHY(POINT, 4326),

    priorite priorite_livraison DEFAULT 'normale',
    statut statut_livraison DEFAULT 'en_attente',

    -- Ordre dans la tournée du livreur (recalculé dynamiquement)
    ordre_tournee INT,

    -- Estimations (recalculées en temps réel selon trafic)
    distance_estimee_km DECIMAL(8,2),
    duree_estimee_min INT,
    heure_arrivee_estimee TIMESTAMP,

    date_creation TIMESTAMP DEFAULT NOW(),
    date_affectation TIMESTAMP,
    date_debut_livraison TIMESTAMP,
    date_livraison TIMESTAMP,

    -- Validation
    methode_validation VARCHAR(20), -- qr_code, otp, signature, photo
    preuve_validation TEXT,         -- URL photo, ou données signature, ou code OTP

    notes TEXT
);

CREATE INDEX idx_livraisons_position ON livraisons USING GIST(position_livraison);
CREATE INDEX idx_livraisons_statut ON livraisons(statut);
CREATE INDEX idx_livraisons_livreur ON livraisons(livreur_id);

-- =====================================================
-- 5. HISTORIQUE DES POSITIONS (trace GPS du livreur)
-- =====================================================
CREATE TABLE historique_positions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    livreur_id UUID REFERENCES livreurs(id),
    livraison_id UUID REFERENCES livraisons(id),
    position GEOGRAPHY(POINT, 4326) NOT NULL,
    vitesse DECIMAL(5,2),
    timestamp TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_historique_livreur_time ON historique_positions(livreur_id, timestamp);

-- =====================================================
-- 6. ÉVÉNEMENTS TRAFIC (embouteillages, routes fermées, accidents)
-- =====================================================
CREATE TYPE type_evenement AS ENUM ('embouteillage', 'route_fermee', 'accident', 'travaux');

CREATE TABLE evenements_trafic (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type type_evenement NOT NULL,
    position GEOGRAPHY(POINT, 4326) NOT NULL,
    rayon_metres INT DEFAULT 200,
    severite INT DEFAULT 1, -- 1 (léger) à 5 (sévère)
    description TEXT,
    actif BOOLEAN DEFAULT TRUE,
    date_creation TIMESTAMP DEFAULT NOW(),
    date_fin_estimee TIMESTAMP
);

CREATE INDEX idx_evenements_position ON evenements_trafic USING GIST(position);

-- =====================================================
-- 7. NOTIFICATIONS
-- =====================================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    titre VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50), -- nouvelle_mission, changement_itineraire, commande_preparation, livreur_en_route, livraison_effectuee
    livraison_id UUID REFERENCES livraisons(id),
    lue BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, lue);

-- =====================================================
-- 8. FONCTION : Trouver le(s) livreur(s) disponible(s) le(s) plus proche(s)
-- =====================================================
CREATE OR REPLACE FUNCTION trouver_livreurs_proches(
    point_recherche GEOGRAPHY,
    limite INT DEFAULT 5
)
RETURNS TABLE(livreur_id UUID, distance_metres DOUBLE PRECISION) AS $$
BEGIN
    RETURN QUERY
    SELECT l.id, ST_Distance(l.position, point_recherche) AS distance_metres
    FROM livreurs l
    WHERE l.statut = 'disponible'
      AND l.position IS NOT NULL
    ORDER BY l.position <-> point_recherche
    LIMIT limite;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 9. SEED : Données de test
-- =====================================================
-- (sera rempli via seed.sql séparé)
