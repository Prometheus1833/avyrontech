-- Individual staff-prepared deliverables. Local editors remain freely available.
WITH documents(key, name) AS (VALUES
  ('ambalaje-personalizate','Planșă de etichetare'),
  ('materiale-publicitare','Plan de producție pentru eveniment'),
  ('colantari-auto-design','Fișă de inscripționare a flotei'),
  ('pasaport-locuinta','Dosarul locuinței'),
  ('pasaport-auto','Carnet de întreținere auto'),
  ('pasaport-lucrare','Dosar de predare a lucrării'),
  ('identificare-animale','Fișă de identificare pentru animale'),
  ('identificare-plante','Registru de îngrijire a plantelor'),
  ('card-digital-urgenta','Card de contacte pentru urgențe'),
  ('arhiva-familiei','Inventarul arhivei de familie'),
  ('carti-personalizate-copii','Carte de povești și activități'),
  ('cadouri-digitale','Album de mesaje pentru cadou'),
  ('pagini-comemorative','Album comemorativ'),
  ('manager-rezervari','Registru de rezervări'),
  ('carduri-fidelitate','Registru de fidelitate'),
  ('obiecte-pierdute-gasite','Registru de obiecte găsite'),
  ('manager-fluxuri','Registru de aprobări'),
  ('colectare-documente','Borderou de documente'),
  ('teste-profesionale','Fișă de evaluare')
)
INSERT INTO commercial_catalog_codes
  (id,entity_type,entity_key,display_name,accounting_code,sku,category,currency,payment_status,active,created_at,updated_at,price_model,billing_cycle,unit_label)
SELECT 'studio-assisted-'||key,'service','studio-assisted-'||key,'Pregătire asistată · '||name,
       'DOC-'||upper(key),'AVY-DOC-'||upper(key),'studio-assisted','RON','needs_configuration',1,
       unixepoch()*1000,unixepoch()*1000,'fixed','one_time','document'
FROM documents;
