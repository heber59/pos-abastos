CREATE TABLE purchase_cancellations (
  business_id text NOT NULL,
  purchase_id text NOT NULL,
  actor_id text NOT NULL CHECK (btrim(actor_id) <> ''),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  payment_confirmed boolean NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, purchase_id),
  FOREIGN KEY (business_id, purchase_id) REFERENCES purchases (business_id, purchase_id)
);

CREATE TRIGGER purchase_cancellations_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON purchase_cancellations
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

ALTER VIEW inventory_quantities RENAME TO inventory_before_purchase_cancellations;
CREATE VIEW inventory_quantities AS
SELECT business_id, product_id, base_unit, quantity FROM inventory_before_purchase_cancellations
UNION ALL
SELECT business_id, product_id, base_unit, -quantity
FROM inventory_movements JOIN purchase_cancellations USING (business_id, purchase_id);

-- La anulación cierra el saldo del proveedor sin simular un abono o una pérdida.
ALTER VIEW loan_state RENAME TO loans_before_purchase_cancellations;
CREATE VIEW loan_state AS
SELECT l.*, CASE WHEN c.purchase_id IS NULL THEN s.remaining ELSE 0 END AS remaining,
       CASE WHEN c.purchase_id IS NULL THEN s.closure_reason
            ELSE 'Compra cancelada · ' || c.reason END AS closure_reason,
       s.partial_reason, s.received_quantity, s.product_name, s.received,
       coalesce(c.registered_at, s.settled_at) AS settled_at,
       c.purchase_id IS NOT NULL AS purchase_cancelled
FROM business_loans l
JOIN loans_before_purchase_cancellations s USING (business_id, loan_id)
LEFT JOIN purchase_cancellations c ON c.business_id=l.business_id AND c.purchase_id=l.purchase_id;
