CREATE TABLE catalog_name_write_guards (
  business_id text PRIMARY KEY
);

CREATE FUNCTION require_unique_catalog_product_name() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  name_exists boolean;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.business_id = NEW.business_id AND OLD.name COLLATE "C" = NEW.name COLLATE "C" THEN
    RETURN NULL;
  END IF;

  -- Serialize name changes within the business, including at repeatable-read isolation.
  EXECUTE format(
    'INSERT INTO %I.catalog_name_write_guards (business_id) VALUES ($1)
     ON CONFLICT (business_id) DO UPDATE SET business_id = EXCLUDED.business_id', TG_TABLE_SCHEMA)
    USING NEW.business_id;

  EXECUTE format(
    'SELECT EXISTS (
       SELECT 1 FROM %I.catalog_products WHERE business_id = $1 AND name COLLATE "C" = $2 AND product_id <> $3
     )', TG_TABLE_SCHEMA)
    INTO name_exists USING NEW.business_id, NEW.name, NEW.product_id;
  IF name_exists THEN
    RAISE unique_violation USING
      CONSTRAINT = 'catalog_product_names_unique',
      MESSAGE = 'Ya existe un producto con ese nombre.';
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER catalog_product_name_reservation
AFTER INSERT OR UPDATE OF name, business_id ON catalog_products
FOR EACH ROW EXECUTE FUNCTION require_unique_catalog_product_name();

REVOKE EXECUTE ON FUNCTION require_unique_catalog_product_name() FROM PUBLIC;
