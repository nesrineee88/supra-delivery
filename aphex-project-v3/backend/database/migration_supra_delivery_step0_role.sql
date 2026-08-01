-- =====================================================
-- SUPRA DELIVERY - Étape 0 (à exécuter SEULE, en premier)
-- Ajoute le rôle 'agent_depot' à l'enum user_role.
--
-- IMPORTANT : ce fichier doit être exécuté séparément du fichier principal
-- migration_supra_delivery.sql, car ALTER TYPE ... ADD VALUE ne peut pas
-- s'exécuter dans le même bloc transactionnel que d'autres commandes.
--
-- Utilisation :
--   psql -U ton_utilisateur -d ta_base -f migration_supra_delivery_step0_role.sql
--   psql -U ton_utilisateur -d ta_base -f migration_supra_delivery.sql
-- =====================================================

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'agent_depot';
