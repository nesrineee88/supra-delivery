-- =====================================================
-- Données de test complémentaires pour Supra Delivery
-- À exécuter après migration_supra_delivery_step0_role.sql
-- puis migration_supra_delivery.sql
-- =====================================================

-- Mettre à jour les livreurs existants (seed.sql) avec zone + code_livreur
UPDATE livreurs SET
    code_zone = 'SO',
    code_livreur = generer_code_livreur('SO'),
    carte_grise = 'CG-2024-001122',
    matricule_voiture = '123-TUN-456'
WHERE id = 'b0000000-0000-0000-0000-000000000001'
  AND code_livreur IS NULL;

UPDATE livreurs SET
    code_zone = 'SO',
    code_livreur = generer_code_livreur('SO'),
    carte_grise = 'CG-2024-003344',
    matricule_voiture = '789-TUN-321'
WHERE id = 'b0000000-0000-0000-0000-000000000002'
  AND code_livreur IS NULL;

-- Sociétés partenaires de test
INSERT INTO societes (id_societe, nom_societe, matricule_fiscal, contact_nom, contact_tel, email, adresse, code_zone) VALUES
('e0000000-0000-0000-0000-000000000001', 'Jumia Tunisie', '123456A/A/M/000', 'Yassine Karray', '+21671234567', 'contact@jumia-test.tn', 'Zone Industrielle, Tunis', 'TU'),
('e0000000-0000-0000-0000-000000000002', 'Boutique Chic Sousse', '789456B/B/M/000', 'Rania Sfaxi', '+21673000111', 'contact@boutique-sousse.tn', 'Rue Habib Bourguiba, Sousse', 'SO')
ON CONFLICT (id_societe) DO NOTHING;

-- Rattacher la livraison de test existante (seed.sql) à une société + zone destination + prix
UPDATE livraisons SET
    societe_id = 'e0000000-0000-0000-0000-000000000002',
    code_zone_destination = 'SO',
    prix = 12.500,
    statut_depot = 'recu_au_depot',
    date_reception_depot = NOW()
WHERE id = 'd0000000-0000-0000-0000-000000000001'
  AND societe_id IS NULL;
