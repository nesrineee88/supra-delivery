-- =====================================================
-- SUPRA DELIVERY - Migration : zones, sociétés, factures,
-- enrichissement livreur, gestion dépôt
-- À exécuter APRÈS schema.sql (extension du schéma existant)
-- =====================================================

-- =====================================================
-- 1. ZONES (gouvernorats) — un code court par gouvernorat
-- =====================================================
CREATE TABLE IF NOT EXISTS zones (
    code_zone VARCHAR(3) PRIMARY KEY,      -- ex: 'SF', 'TN', 'SO', 'NB', 'BJ'...
    nom_gouvernorat VARCHAR(50) NOT NULL UNIQUE
);

-- Codes à 2 lettres, tous distincts (Mahdia = MD, Médenine = ME pour éviter la collision)
INSERT INTO zones (code_zone, nom_gouvernorat) VALUES
('TU', 'Tunis'), ('AR', 'Ariana'), ('BN', 'Ben Arous'), ('MA', 'Manouba'),
('NB', 'Nabeul'), ('ZG', 'Zaghouan'), ('BI', 'Bizerte'),
('BJ', 'Béja'), ('JD', 'Jendouba'), ('KF', 'Le Kef'), ('SJ', 'Siliana'),
('SO', 'Sousse'), ('MO', 'Monastir'), ('MD', 'Mahdia'), ('SF', 'Sfax'),
('KR', 'Kairouan'), ('KS', 'Kasserine'), ('SD', 'Sidi Bouzid'),
('GB', 'Gabès'), ('ME', 'Médenine'), ('TT', 'Tataouine'),
('GF', 'Gafsa'), ('TZ', 'Tozeur'), ('KB', 'Kébili')
ON CONFLICT (code_zone) DO NOTHING;

-- =====================================================
-- 2. SOCIÉTÉS PARTENAIRES (clients B2B qui déposent des colis)
-- =====================================================
CREATE TABLE IF NOT EXISTS societes (
    id_societe UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom_societe VARCHAR(150) NOT NULL,
    matricule_fiscal VARCHAR(30) UNIQUE,
    contact_nom VARCHAR(100),
    contact_tel VARCHAR(20),
    email VARCHAR(150),
    adresse TEXT,
    code_zone VARCHAR(3) REFERENCES zones(code_zone),
    actif BOOLEAN DEFAULT TRUE,
    date_creation TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_societes_nom ON societes(nom_societe);

-- =====================================================
-- 3. ENRICHISSEMENT LIVREURS : zone, carte grise, matricule véhicule,
--    code_livreur (identifiant métier, utilisé comme référence lisible)
-- =====================================================
ALTER TABLE livreurs ADD COLUMN IF NOT EXISTS code_livreur VARCHAR(20) UNIQUE;
ALTER TABLE livreurs ADD COLUMN IF NOT EXISTS code_zone VARCHAR(3) REFERENCES zones(code_zone);
ALTER TABLE livreurs ADD COLUMN IF NOT EXISTS carte_grise VARCHAR(30);
ALTER TABLE livreurs ADD COLUMN IF NOT EXISTS matricule_voiture VARCHAR(20);

-- NOTE IMPORTANTE : la clé primaire technique de `livreurs` reste `id` (UUID),
-- car `users.id` / `livreurs.id` / les clés étrangères de `livraisons.livreur_id`
-- et `historique_positions.livreur_id` en dépendent partout dans le code existant.
-- Changer la clé primaire physique casserait toutes les FK et le code déjà écrit.
-- `code_livreur` joue le rôle de "clé primaire métier" (visible, unique, lisible,
-- ex: 'LIV-SF-001') sans casser la structure relationnelle existante.
-- C'est l'approche standard et la plus sûre pour ce cas.

-- Fonction pour générer automatiquement un code_livreur du type LIV-<ZONE>-001
CREATE OR REPLACE FUNCTION generer_code_livreur(p_code_zone VARCHAR)
RETURNS VARCHAR AS $$
DECLARE
    v_compteur INT;
    v_code VARCHAR(20);
BEGIN
    SELECT COUNT(*) + 1 INTO v_compteur
    FROM livreurs
    WHERE code_zone = p_code_zone;

    v_code := 'LIV-' || p_code_zone || '-' || LPAD(v_compteur::TEXT, 3, '0');

    -- Sécurité anti-collision si un code a été supprimé/recréé entre-temps
    WHILE EXISTS (SELECT 1 FROM livreurs WHERE code_livreur = v_code) LOOP
        v_compteur := v_compteur + 1;
        v_code := 'LIV-' || p_code_zone || '-' || LPAD(v_compteur::TEXT, 3, '0');
    END LOOP;

    RETURN v_code;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 4. ENRICHISSEMENT LIVRAISONS (= "colis") :
--    société d'origine, zone destination, prix, dépôt
-- =====================================================
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS societe_id UUID REFERENCES societes(id_societe);
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS code_zone_destination VARCHAR(3) REFERENCES zones(code_zone);
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS prix DECIMAL(10,2) DEFAULT 0;

-- Statut de dépôt : le colis est-il physiquement arrivé au dépôt Supra Delivery ?
-- (une société peut créer/annoncer un colis avant son dépôt physique réel)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'statut_depot') THEN
        CREATE TYPE statut_depot AS ENUM ('annonce', 'recu_au_depot', 'sorti_pour_livraison');
    END IF;
END$$;

ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS statut_depot statut_depot DEFAULT 'annonce';
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS date_reception_depot TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_livraisons_societe ON livraisons(societe_id);
CREATE INDEX IF NOT EXISTS idx_livraisons_zone_destination ON livraisons(code_zone_destination);

-- =====================================================
-- 5. HISTORIQUE DE STATUTS (timeline traçable par colis)
-- =====================================================
CREATE TABLE IF NOT EXISTS historique_statuts_livraison (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    livraison_id UUID REFERENCES livraisons(id) ON DELETE CASCADE,
    ancien_statut VARCHAR(30),
    nouveau_statut VARCHAR(30) NOT NULL,
    commentaire TEXT,
    date_changement TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_historique_statuts_livraison ON historique_statuts_livraison(livraison_id, date_changement);

-- =====================================================
-- 6. FACTURES (une par colis, avec code-barres généré)
-- =====================================================
CREATE TABLE IF NOT EXISTS factures (
    id_facture UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    livraison_id UUID UNIQUE REFERENCES livraisons(id) ON DELETE CASCADE,
    societe_id UUID REFERENCES societes(id_societe),
    numero_facture VARCHAR(30) UNIQUE NOT NULL, -- ex: FAC-2026-000123
    code_barre VARCHAR(50) UNIQUE NOT NULL,      -- valeur encodée = code_suivi du colis
    montant DECIMAL(10,2) NOT NULL,
    pdf_path TEXT,
    date_facture TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_factures_societe ON factures(societe_id);

-- Génère un numéro de facture du type FAC-2026-000123
CREATE OR REPLACE FUNCTION generer_numero_facture()
RETURNS VARCHAR AS $$
DECLARE
    v_annee INT := EXTRACT(YEAR FROM NOW());
    v_compteur INT;
BEGIN
    SELECT COUNT(*) + 1 INTO v_compteur
    FROM factures
    WHERE numero_facture LIKE 'FAC-' || v_annee || '-%';

    RETURN 'FAC-' || v_annee || '-' || LPAD(v_compteur::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 7. RÔLE "agent dépôt" (en plus de admin / livreur / client)
--
--    ATTENTION - IMPORTANT : `ALTER TYPE ... ADD VALUE` ne peut PAS s'exécuter
--    à l'intérieur d'un bloc transactionnel (DO $$...$$) avec d'autres
--    commandes. PostgreSQL refuse ça avec l'erreur :
--    "ALTER TYPE ... ADD cannot run inside a transaction block".
--
--    Cette ligne doit être exécutée SEULE, séparément du reste du script.
--    Lance-la d'abord, à part :
--
--        psql -d ta_base -c "ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'agent_depot';"
--
--    (PostgreSQL 12+ supporte ADD VALUE IF NOT EXISTS). Ensuite lance le
--    reste de ce script normalement.
-- =====================================================

-- =====================================================
-- 8. FONCTION : trouver les livreurs disponibles d'UNE ZONE DONNÉE,
--    triés par distance (remplace l'ancienne recherche globale)
-- =====================================================
CREATE OR REPLACE FUNCTION trouver_livreurs_proches_zone(
    point_recherche GEOGRAPHY,
    p_code_zone VARCHAR,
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
    ORDER BY l.position <-> point_recherche
    LIMIT limite;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 9. VUE : total des colis à livrer du jour, par société
--    (utile pour le dashboard dépôt)
-- =====================================================
CREATE OR REPLACE VIEW vue_colis_du_jour_par_societe AS
SELECT
    s.id_societe,
    s.nom_societe,
    COUNT(l.id) FILTER (WHERE l.statut NOT IN ('livree', 'annulee')) AS colis_en_attente,
    COUNT(l.id) FILTER (WHERE l.statut = 'livree') AS colis_livres,
    COUNT(l.id) FILTER (WHERE l.statut = 'annulee') AS colis_annules,
    COUNT(l.id) AS total_colis_jour
FROM societes s
LEFT JOIN livraisons l
    ON l.societe_id = s.id_societe
    AND l.date_creation::date = CURRENT_DATE
GROUP BY s.id_societe, s.nom_societe;

-- =====================================================
-- FIN DE LA MIGRATION
-- =====================================================
