CREATE TABLE manual_stock_movements (
  business_id text NOT NULL,
  operation_id text NOT NULL,
  entry_id text NOT NULL,
  actor_id text NOT NULL,
  revision integer NOT NULL CHECK (revision >= 1),
  product_id text NOT NULL,
  product_name text NOT NULL,
  format_id text NOT NULL,
  format_name text NOT NULL,
  base_unit text NOT NULL,
  factor numeric NOT NULL CHECK (factor > 0 AND factor < 'Infinity'::numeric),
  quantity numeric NOT NULL CHECK (quantity >= 0 AND quantity < 'Infinity'::numeric),
  delta numeric NOT NULL CHECK (delta > '-Infinity'::numeric AND delta < 'Infinity'::numeric),
  reason text,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, operation_id),
  UNIQUE (business_id, entry_id, revision),
  FOREIGN KEY (business_id, actor_id) REFERENCES staff_memberships (business_id, staff_id),
  FOREIGN KEY (business_id, product_id, base_unit)
    REFERENCES catalog_products (business_id, product_id, base_unit),
  CHECK ((revision = 1 AND operation_id = entry_id AND reason IS NULL AND delta = quantity * factor AND quantity > 0)
    OR (revision > 1 AND operation_id <> entry_id AND reason IS NOT NULL AND btrim(reason) <> ''))
);

CREATE INDEX manual_stock_movements_product_idx
  ON manual_stock_movements (business_id, product_id, base_unit);
CREATE INDEX manual_stock_movements_actor_idx
  ON manual_stock_movements (business_id, actor_id, registered_at DESC, entry_id DESC)
  WHERE revision = 1;

CREATE TRIGGER manual_stock_movements_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON manual_stock_movements
FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

CREATE OR REPLACE VIEW inventory_quantities AS
SELECT business_id, product_id, base_unit, quantity
FROM inventory_movements
UNION ALL
SELECT business_id, product_id, base_unit, -quantity
FROM sale_inventory_movements
UNION ALL
SELECT business_id, product_id, base_unit, delta
FROM manual_stock_movements;
