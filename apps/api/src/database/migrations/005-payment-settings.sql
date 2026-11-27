CREATE TABLE payment_settings (
  business_id text PRIMARY KEY CHECK (btrim(business_id) <> ''),
  offer_sales_receipt boolean NOT NULL,
  methods jsonb NOT NULL CHECK (jsonb_typeof(methods) = 'array'),
  destinations jsonb NOT NULL CHECK (jsonb_typeof(destinations) = 'array'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);
