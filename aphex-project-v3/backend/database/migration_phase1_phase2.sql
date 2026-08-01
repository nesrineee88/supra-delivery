-- =====================================================
-- SUPRA DELIVERY - Migration Phase 1 + Phase 2
-- À exécuter APRÈS migration_supra_delivery.sql ET migration_espace_societe.sql
-- =====================================================

-- =====================================================
-- 1. NOUVELLES VALEURS D'ENUM (statut_livraison)
--
--    ATTENTION - IMPORTANT : comme pour 'agent_depot' et 'societe',
--    ALTER TYPE ... ADD VALUE ne peut PAS s'exécuter dans le même script
--    que d'autres commandes. Lance CES 2 LIGNES SEULES, séparément,
--    AVANT le reste de ce fichier :
--
--        psql -U postgres -d aphex_db -c "ALTER TYPE statut_livraison ADD VALUE IF NOT EXISTS 'echec_livraison';"
--        psql -U postgres -d aphex_db -c "ALTER TYPE statut_livraison ADD VALUE IF NOT EXISTS 'retour_planifie';"
--
-- =====================================================

-- =====================================================
-- 2. TARIFICATION PAR CATÉGORIE DE VÉHICULE + options colis
-- =====================================================
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS categorie_vehicule_requis VARCHAR(20) NOT NULL DEFAULT 'moto_velo';
-- valeurs : 'moto_velo' | 'voiture' | 'camionnette'
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS creneau_horaire VARCHAR(20);
-- valeurs : 'matin' (8h-12h) | 'apres_midi' (12h-17h) | 'soir' (17h-20h) | NULL (pas de préférence)
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS colis_fragile BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS colis_refrigere BOOLEAN NOT NULL DEFAULT false;

-- =====================================================
-- 3. LIVRAISON ÉCHOUÉE / RETOUR
-- =====================================================
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS motif_echec TEXT;
-- valeurs typiques (libres) : 'absent', 'adresse_incorrecte', 'refuse', 'autre'
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS nombre_tentatives INT NOT NULL DEFAULT 0;

-- =====================================================
-- 4. NOTATION DU LIVREUR (par la société, après livraison)
-- =====================================================
CREATE TABLE IF NOT EXISTS evaluations_livreur (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    livraison_id UUID NOT NULL UNIQUE REFERENCES livraisons(id) ON DELETE CASCADE,
    livreur_id UUID NOT NULL REFERENCES livreurs(id) ON DELETE CASCADE,
    societe_id UUID REFERENCES societes(id_societe) ON DELETE SET NULL,
    note SMALLINT NOT NULL CHECK (note BETWEEN 1 AND 5),
    commentaire TEXT,
    date_creation TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_evaluations_livreur_id ON evaluations_livreur(livreur_id);

-- =====================================================
-- 5. DEMANDE DE CHANGEMENT DE ZONE (livreur -> validation admin)
-- =====================================================
CREATE TABLE IF NOT EXISTS demandes_changement_zone (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    livreur_id UUID NOT NULL REFERENCES livreurs(id) ON DELETE CASCADE,
    ancienne_zone VARCHAR(10),
    nouvelle_zone_demandee VARCHAR(10) NOT NULL,
    statut VARCHAR(20) NOT NULL DEFAULT 'en_attente', -- en_attente | validee | refusee
    motif_refus TEXT,
    date_creation TIMESTAMP DEFAULT NOW(),
    date_traitement TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_demandes_zone_statut ON demandes_changement_zone(statut);

-- =====================================================
-- 6. MOT DE PASSE OUBLIÉ (web société + mobile livreur, table users commune)
-- =====================================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_reinitialisation VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_expiration TIMESTAMP;

-- =====================================================
-- FIN DE LA MIGRATION
-- =====================================================

-- =====================================================
-- 7. AFFECTATION PAR CATÉGORIE DE VÉHICULE
--    Un livreur camionnette peut prendre un colis léger, mais un livreur
--    moto/vélo ne doit jamais se voir affecter un colis "camionnette"
--    (gros volume). On mappe categorie_vehicule_requis -> type_vehicule
--    compatibles : 'moto_velo' -> moto/vélo/voiture/camionnette (tout le monde
--    peut prendre un petit colis) ; 'voiture' -> voiture/camionnette ;
--    'camionnette' -> camionnette uniquement.
-- =====================================================
CREATE OR REPLACE FUNCTION vehicules_compatibles(p_categorie VARCHAR)
RETURNS type_vehicule[] AS $$
BEGIN
  RETURN CASE p_categorie
    WHEN 'camionnette' THEN ARRAY['camionnette']::type_vehicule[]
    WHEN 'voiture' THEN ARRAY['voiture', 'camionnette']::type_vehicule[]
    ELSE ARRAY['moto', 'velo', 'voiture', 'camionnette']::type_vehicule[]
  END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION trouver_livreurs_proches_categorie(
    point_recherche GEOGRAPHY,
    p_categorie VARCHAR,
    limite INT DEFAULT 5
)
RETURNS TABLE(livreur_id UUID, distance_metres DOUBLE PRECISION) AS $$
BEGIN
    RETURN QUERY
    SELECT l.id, ST_Distance(l.position, point_recherche) AS distance_metres
    FROM livreurs l
    WHERE l.statut = 'disponible'
      AND l.position IS NOT NULL
      AND l.type_vehicule = ANY(vehicules_compatibles(p_categorie))
    ORDER BY l.position <-> point_recherche
    LIMIT limite;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION trouver_livreurs_proches_zone_categorie(
    point_recherche GEOGRAPHY,
    p_code_zone VARCHAR,
    p_categorie VARCHAR,
    limite INT DEFAULT 5
)
RETURNS TABLE(livreur_id UUID, distance_metres DOUBLE PRECISION) AS $$
BEGIN
    RETURN QUERY
    SELECT l.id, ST_Distance(l.position, point_recherche) AS distance_metres
    FROM livreurs l
    WHERE l.statut = 'disponible'
      AND l.position IS NOT NULL
      AND l.code_zone = p_code_zone
      AND l.type_vehicule = ANY(vehicules_compatibles(p_categorie))
    ORDER BY l.position <-> point_recherche
    LIMIT limite;
END;
$$ LANGUAGE plpgsql;
