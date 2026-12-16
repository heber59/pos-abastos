ALTER TABLE catalog_products ADD COLUMN archived_at timestamptz;

-- El retiro y la restauración se registran con su propia descripción.
DROP TRIGGER log_change ON catalog_products;
CREATE TRIGGER log_change AFTER INSERT OR UPDATE OF name, base_unit, formats ON catalog_products
  FOR EACH ROW EXECUTE FUNCTION log_business_change();
