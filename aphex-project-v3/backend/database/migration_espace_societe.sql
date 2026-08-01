-- =====================================================
-- SUPRA DELIVERY - Migration : Espace Société (auto-inscription
-- + validation admin), date de livraison proposée, prix sur étiquette
-- À exécuter APRÈS migration_supra_delivery.sql
-- =====================================================

-- =====================================================
-- 1. NOUVEAU RÔLE "societe"
--
--    ATTENTION - IMPORTANT (même remarque que pour 'agent_depot') :
--    ALTER TYPE ... ADD VALUE ne peut PAS s'exécuter à l'intérieur
--    d'un bloc transactionnel avec d'autres commandes.
--    Lance CETTE LIGNE SEULE, séparément, AVANT le reste du script :
--
--        psql -d ta_base -c "ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'societe';"
--
-- =====================================================

-- =====================================================
-- 2. LIEN societes <-> users (pour permettre la connexion) +
--    statut de validation par l'admin
-- =====================================================
ALTER TABLE societes ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE societes ADD COLUMN IF NOT EXISTS statut_validation VARCHAR(20) NOT NULL DEFAULT 'validee';
-- valeurs possibles : 'en_attente', 'validee', 'refusee'
-- NOTE : les sociétés déjà existantes (créées par l'admin avant cette migration)
-- passent automatiquement à 'validee' pour ne pas leur bloquer l'accès.

ALTER TABLE societes ADD COLUMN IF NOT EXISTS motif_refus TEXT;
ALTER TABLE societes ADD COLUMN IF NOT EXISTS date_validation TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS idx_societes_user_id ON societes(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_societes_statut_validation ON societes(statut_validation);

-- =====================================================
-- 3. DATE DE LIVRAISON PROPOSÉE (souhaitée par la société / le dépôt,
--    différente de date_creation qui est horodatée automatiquement)
-- =====================================================
ALTER TABLE livraisons ADD COLUMN IF NOT EXISTS date_livraison_prevue TIMESTAMP;

-- =====================================================
-- FIN DE LA MIGRATION
-- =====================================================
