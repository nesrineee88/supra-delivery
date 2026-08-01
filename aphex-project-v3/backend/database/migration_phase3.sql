-- =====================================================
-- SUPRA DELIVERY - Migration Phase 3
-- À exécuter APRÈS migration_phase1_phase2.sql
-- =====================================================

-- =====================================================
-- 1. COORDONNÉES DES ZONES (carte de chaleur) — centre approximatif
--    du chef-lieu de chaque gouvernorat
-- =====================================================
ALTER TABLE zones ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE zones ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

UPDATE zones SET lat = v.lat, lng = v.lng FROM (VALUES
  ('TU', 36.8065, 10.1815), ('AR', 36.8625, 10.1956), ('BN', 36.7539, 10.2189),
  ('MA', 36.8101, 10.0972), ('NB', 36.4561, 10.7376), ('ZG', 36.4028, 10.1430),
  ('BI', 37.2744, 9.8739),  ('BJ', 36.7256, 9.1817),  ('JD', 36.5011, 8.7802),
  ('KF', 36.1826, 8.7148),  ('SJ', 36.0844, 9.3708),  ('SO', 35.8254, 10.6346),
  ('MO', 35.7780, 10.8262), ('MD', 35.5047, 11.0622), ('SF', 34.7406, 10.7603),
  ('KR', 35.6781, 10.0963), ('KS', 35.1676, 8.8365),  ('SD', 35.0382, 9.4849),
  ('GB', 33.8815, 10.0982), ('ME', 33.3549, 10.5055), ('TT', 32.9297, 10.4518),
  ('GF', 34.4250, 8.7842),  ('TZ', 33.9197, 8.1335),  ('KB', 33.7050, 8.9690)
) AS v(code, lat, lng) WHERE zones.code_zone = v.code;

-- =====================================================
-- 2. CONTRATS / TARIFS NÉGOCIÉS PAR SOCIÉTÉ
--    Remise appliquée automatiquement à la facturation mensuelle si le
--    volume du mois dépasse le seuil défini (dégressif simple, un seul
--    palier — suffisant pour la plupart des cas d'usage PME).
-- =====================================================
CREATE TABLE IF NOT EXISTS contrats_societe (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    societe_id UUID NOT NULL UNIQUE REFERENCES societes(id_societe) ON DELETE CASCADE,
    seuil_volume_mensuel INT NOT NULL DEFAULT 0,   -- ex: 100 colis/mois
    remise_pourcentage NUMERIC(5,2) NOT NULL DEFAULT 0, -- ex: 10.00 = -10%
    date_creation TIMESTAMP DEFAULT NOW(),
    date_modification TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- 3. FACTURES MENSUELLES GÉNÉRÉES (historique + évite les doublons)
-- =====================================================
CREATE TABLE IF NOT EXISTS factures_mensuelles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    societe_id UUID NOT NULL REFERENCES societes(id_societe) ON DELETE CASCADE,
    mois INT NOT NULL,   -- 1-12
    annee INT NOT NULL,
    nombre_colis INT NOT NULL DEFAULT 0,
    montant_brut NUMERIC(10,3) NOT NULL DEFAULT 0,
    remise_pourcentage_appliquee NUMERIC(5,2) NOT NULL DEFAULT 0,
    montant_net NUMERIC(10,3) NOT NULL DEFAULT 0,
    date_generation TIMESTAMP DEFAULT NOW(),
    UNIQUE(societe_id, mois, annee)
);
CREATE INDEX IF NOT EXISTS idx_factures_mensuelles_societe ON factures_mensuelles(societe_id);

-- =====================================================
-- FIN DE LA MIGRATION
-- =====================================================
