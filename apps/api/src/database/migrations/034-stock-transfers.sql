CREATE TABLE warehouse_links (
  source_id text NOT NULL,
  destination_id text NOT NULL CHECK (source_id <> destination_id),
  source_actor text NOT NULL,
  destination_actor text NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (source_id, destination_id),
  FOREIGN KEY (source_id, source_actor) REFERENCES staff_memberships (business_id, staff_id),
  FOREIGN KEY (destination_id, destination_actor) REFERENCES staff_memberships (business_id, staff_id)
);
CREATE INDEX warehouse_links_destination ON warehouse_links (destination_id);
CREATE TRIGGER warehouse_links_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON warehouse_links
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

CREATE TABLE stock_transfers (
  source_id text NOT NULL,
  transfer_id uuid NOT NULL,
  destination_id text NOT NULL CHECK (destination_id <> source_id),
  source_actor text NOT NULL,
  destination_actor text NOT NULL,
  source_product text NOT NULL,
  destination_product text NOT NULL,
  base_unit text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0 AND quantity < 'Infinity'::numeric),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (source_id, transfer_id),
  FOREIGN KEY (source_id, destination_id) REFERENCES warehouse_links (source_id, destination_id),
  FOREIGN KEY (source_id, source_actor) REFERENCES staff_memberships (business_id, staff_id),
  FOREIGN KEY (destination_id, destination_actor) REFERENCES staff_memberships (business_id, staff_id),
  FOREIGN KEY (source_id, source_product, base_unit) REFERENCES catalog_products (business_id, product_id, base_unit),
  FOREIGN KEY (destination_id, destination_product, base_unit) REFERENCES catalog_products (business_id, product_id, base_unit)
);

CREATE INDEX stock_transfers_out ON stock_transfers (source_id, source_product);
CREATE INDEX stock_transfers_in ON stock_transfers (destination_id, destination_product);
CREATE TRIGGER stock_transfers_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON stock_transfers
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

ALTER VIEW inventory_quantities RENAME TO inventory_before_transfers;
CREATE VIEW inventory_quantities AS
SELECT business_id, product_id, base_unit, quantity FROM inventory_before_transfers
UNION ALL
SELECT source_id, source_product, base_unit, -quantity FROM stock_transfers
UNION ALL
SELECT destination_id, destination_product, base_unit, quantity FROM stock_transfers;
