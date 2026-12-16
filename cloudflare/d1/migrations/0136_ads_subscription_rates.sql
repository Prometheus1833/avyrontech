-- Update the seeded Ads rates while preserving custom prices and existing orders.
UPDATE commercial_catalog_codes
   SET base_price_minor = CASE sku
         WHEN 'sub-ads-start' THEN 49500
         WHEN 'sub-ads-growth' THEN 84500
         WHEN 'sub-ads-performance' THEN 149500
       END,
       notes = CASE
         WHEN sku = 'sub-ads-performance' THEN replace(notes, '2.990 lei/lună', '1.495 lei/lună')
         ELSE notes
       END,
       updated_at = max(updated_at + 1, unixepoch() * 1000)
 WHERE entity_type = 'service'
   AND currency = 'RON'
   AND billing_cycle = 'monthly'
   AND (
     (sku = 'sub-ads-start' AND price_model = 'fixed' AND base_price_minor = 99000)
     OR (sku = 'sub-ads-growth' AND price_model = 'fixed' AND base_price_minor = 169000)
     OR (sku = 'sub-ads-performance' AND price_model = 'starting_at' AND base_price_minor = 299000)
   );
