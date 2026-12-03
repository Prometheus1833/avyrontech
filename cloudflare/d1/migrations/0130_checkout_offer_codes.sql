-- Guests redeem a private capability independent from the public order ID.
CREATE UNIQUE INDEX checkout_staff_offer_code
  ON checkout_staff_offers(substr(replace(coalesce(guest_token,order_id),'-',''),1,24));

-- Preserve copy edited in AVYRON OS.
UPDATE checkout_operations
SET settings=json_set(settings,'$.intro','Un proiect bine făcut începe cu o alegere clară.'), revision=revision+1
WHERE id=1 AND json_extract(settings,'$.intro')='Configurează serviciile și verifică suma înainte de plată. Poți comanda și fără cont.';
