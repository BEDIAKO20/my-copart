-- Keep vehicle attributes in `spec` under the canonical keys used by the
-- scraper: "Year", "Make", and "Model", without a redundant "Vehicle" prefix.
-- If both forms exist for a product, preserve the already-canonical row.
DELETE FROM "spec" AS legacy
USING "spec" AS canonical
WHERE legacy."product_id" = canonical."product_id"
  AND lower(legacy."key") IN ('vehicle year', 'vehicle make', 'vehicle model')
  AND canonical."key" = CASE lower(legacy."key")
      WHEN 'vehicle year' THEN 'Year'
      WHEN 'vehicle make' THEN 'Make'
      WHEN 'vehicle model' THEN 'Model'
  END;

UPDATE "spec"
SET "key" = CASE lower("key")
    WHEN 'vehicle year' THEN 'Year'
    WHEN 'vehicle make' THEN 'Make'
    WHEN 'vehicle model' THEN 'Model'
END
WHERE lower("key") IN ('vehicle year', 'vehicle make', 'vehicle model');
