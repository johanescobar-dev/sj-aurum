-- Business information explicitly confirmed by the owner. Keep test mode unchanged.
UPDATE "CommercialSettings"
SET "storeName" = 'SJ Aurum', "contactEmail" = 'SJaurum@gmail.com',
    "contactPhone" = '+57 3228942388', "version" = "version" + 1
WHERE "id" = 'store';

-- Do not invent a coverage start date or convert calendar years to days.
-- Existing order snapshots and issued certificates remain unchanged.
UPDATE "BenefitSettings"
SET "warrantyTitle" = 'Garantía de 2 años para joyas en oro laminado 18K',
    "warrantyTerms" = 'Nuestras joyas en oro laminado 18K cuentan con garantía de 2 años, válida únicamente por cambio de tono del oro laminado, bajo condiciones normales de uso.',
    "warrantyDays" = NULL, "version" = "version" + 1
WHERE "id" = 'store';
