CREATE TABLE sale_cancellations (
  business_id text NOT NULL,
  sale_id text NOT NULL,
  actor_id text NOT NULL CHECK (btrim(actor_id) <> ''),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, sale_id),
  FOREIGN KEY (business_id, sale_id) REFERENCES sales (business_id, sale_id)
);

CREATE TRIGGER sale_cancellations_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON sale_cancellations
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

ALTER VIEW inventory_quantities RENAME TO inventory_before_cancellations;
CREATE VIEW inventory_quantities AS
SELECT business_id, product_id, base_unit, quantity FROM inventory_before_cancellations
UNION ALL
SELECT business_id, product_id, base_unit, quantity
FROM sale_inventory_movements JOIN sale_cancellations USING (business_id, sale_id);

ALTER VIEW sale_net_totals RENAME TO totals_before_cancellations;
CREATE VIEW sale_net_totals AS
SELECT business_id, sale_id,
       CASE WHEN c.sale_id IS NULL THEN n.net_total ELSE 0 END AS net_total,
       CASE WHEN c.sale_id IS NULL THEN n.pending ELSE 0 END AS pending,
       CASE WHEN c.sale_id IS NULL THEN n.settled_at END AS settled_at,
       n.written_off, c.sale_id IS NOT NULL AS cancelled
FROM totals_before_cancellations n LEFT JOIN sale_cancellations c USING (business_id, sale_id);
