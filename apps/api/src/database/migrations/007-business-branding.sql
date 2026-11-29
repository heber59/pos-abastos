CREATE TABLE business_branding (
  business_id text PRIMARY KEY CHECK (btrim(business_id) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  logo_reference text CHECK (btrim(logo_reference) <> ''),
  palette text NOT NULL DEFAULT 'neutral' CHECK (palette IN ('neutral', 'mercado', 'cielo', 'startup')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);
