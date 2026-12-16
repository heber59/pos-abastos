CREATE TABLE sale_returns (
  business_id text NOT NULL,
  return_id uuid NOT NULL,
  actor_id text NOT NULL,
  sale_id text NOT NULL,
  sale_line bigint NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0 AND quantity < 'Infinity'::numeric),
  restock boolean NOT NULL,
  discount numeric NOT NULL CHECK (discount >= 0 AND discount < 'Infinity'::numeric),
  replacement numeric NOT NULL CHECK (replacement >= 0 AND replacement < 'Infinity'::numeric),
  loss numeric NOT NULL CHECK (loss >= 0 AND loss < 'Infinity'::numeric),
  credit_reduction numeric NOT NULL CHECK (credit_reduction BETWEEN 0 AND discount),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, return_id),
  FOREIGN KEY (business_id, sale_id, sale_line)
    REFERENCES sale_inventory_movements (business_id, sale_id, sale_line),
  CHECK ((discount > 0) <> (replacement > 0))
);

CREATE INDEX sale_returns_by_sale ON sale_returns (business_id, sale_id, sale_line);
CREATE TRIGGER sale_returns_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON sale_returns
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

ALTER VIEW inventory_quantities RENAME TO inventory_before_returns;
CREATE VIEW inventory_quantities AS
SELECT business_id, product_id, base_unit, quantity FROM inventory_before_returns
UNION ALL
SELECT business_id, product_id, base_unit,
       (CASE WHEN r.restock THEN r.quantity ELSE 0 END) - r.replacement
FROM sale_returns r JOIN sale_inventory_movements USING (business_id, sale_id, sale_line);

CREATE TABLE credit_losses (
  business_id text NOT NULL,
  sale_id text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0 AND amount < 'Infinity'::numeric),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  actor_id text NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, sale_id),
  FOREIGN KEY (business_id, sale_id) REFERENCES sales (business_id, sale_id)
);

CREATE TRIGGER credit_losses_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON credit_losses
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_sale_rewrite();

CREATE FUNCTION audit_credit_loss() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO business_audit (business_id, actor_id, kind, entity_id, sale_id, detail)
  VALUES (NEW.business_id, NEW.actor_id, 'prestamo', NEW.sale_id, NEW.sale_id,
          'Cierre por pérdida de COP' || NEW.amount::text || ' · ' || NEW.reason);
  RETURN NEW;
END;
$$;
CREATE TRIGGER credit_losses_audit AFTER INSERT ON credit_losses
  FOR EACH ROW EXECUTE FUNCTION audit_credit_loss();

CREATE VIEW sale_net_totals AS
SELECT business_id, sale_id,
       s.total - adjustments.discount - COALESCE(l.amount, 0) AS net_total,
       s.balance - adjustments.credit - payments.received - COALESCE(l.amount, 0) AS pending,
       CASE WHEN s.balance = adjustments.credit + payments.received + COALESCE(l.amount, 0)
            THEN greatest(s.registered_at, adjustments.last_credit, payments.last_payment, l.registered_at) END AS settled_at,
       COALESCE(l.amount, 0) AS written_off
FROM sales s LEFT JOIN credit_losses l USING (business_id, sale_id)
CROSS JOIN LATERAL (
  SELECT COALESCE(sum(r.discount), 0) AS discount, COALESCE(sum(r.credit_reduction), 0) AS credit,
         max(r.registered_at) FILTER (WHERE r.credit_reduction > 0) AS last_credit
  FROM sale_returns r WHERE r.business_id = s.business_id AND r.sale_id = s.sale_id
) adjustments
CROSS JOIN LATERAL (
  SELECT COALESCE(sum(p.amount), 0) AS received, max(p.registered_at) AS last_payment
  FROM sale_repayments p WHERE p.business_id = s.business_id AND p.sale_id = s.sale_id
) payments;
