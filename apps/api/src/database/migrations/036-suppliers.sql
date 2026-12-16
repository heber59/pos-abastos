CREATE TABLE suppliers (
  business_id text NOT NULL,
  supplier_id text NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 128),
  document_number text NOT NULL CHECK (char_length(document_number) BETWEEN 1 AND 128),
  email text NOT NULL,
  contact text,
  PRIMARY KEY (business_id, supplier_id),
  UNIQUE (business_id, document_number)
);

ALTER TABLE business_loans
  DROP CONSTRAINT business_loans_counterparty_check,
  ADD COLUMN supplier_id text,
  ADD COLUMN customer_id text,
  ADD COLUMN purchase_id text,
  ADD FOREIGN KEY (business_id,supplier_id) REFERENCES suppliers (business_id,supplier_id),
  ADD FOREIGN KEY (business_id,customer_id) REFERENCES customers (business_id,customer_id),
  ADD COLUMN order_line jsonb,
  ADD UNIQUE (business_id,purchase_id),
  ADD CONSTRAINT required_party CHECK (
    (direction='received' AND supplier_id IS NOT NULL AND customer_id IS NULL)
    OR (direction='lent' AND customer_id IS NOT NULL AND supplier_id IS NULL AND purchase_id IS NULL)
  ) NOT VALID;

CREATE TABLE loan_adjustments (
  business_id text NOT NULL, loan_id text NOT NULL, actor_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('short','loss','missing')),
  amount numeric NOT NULL CHECK (amount >= 0),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 240),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(business_id,loan_id,kind),
  FOREIGN KEY(business_id,loan_id) REFERENCES business_loans(business_id,loan_id),
  FOREIGN KEY(business_id,actor_id) REFERENCES staff_memberships(business_id,staff_id)
);
CREATE VIEW loan_state AS
SELECT l.*, l.amount - paid.amount - adj.amount AS remaining,
       adj.reason AS closure_reason, adj.partial_reason,
       p.lines #>> '{0,movement,quantity}' AS received_quantity,
       (SELECT name FROM catalog_products c WHERE c.business_id=l.business_id
          AND c.product_id=l.order_line->>'productId') AS product_name, p.purchase_id IS NOT NULL AS received,
       CASE WHEN l.amount = paid.amount + adj.amount
            THEN greatest(p.registered_at,paid.last_at,adj.last_at) END AS settled_at
FROM business_loans l
LEFT JOIN purchases p ON p.business_id=l.business_id AND p.purchase_id=l.purchase_id
CROSS JOIN LATERAL (
 SELECT COALESCE(sum(amount),0) AS amount,max(registered_at) AS last_at
 FROM business_loan_repayments r WHERE r.business_id=l.business_id AND r.loan_id=l.loan_id
) paid
CROSS JOIN LATERAL (
 SELECT COALESCE(sum(amount),0) AS amount,max(registered_at) AS last_at,
        string_agg(CASE kind WHEN 'missing' THEN 'No llegó' WHEN 'short' THEN 'Entrega parcial' ELSE 'Pérdida' END
          || ' $' || trim_scale(amount) || ' · ' || reason, ' / ' ORDER BY registered_at) FILTER (WHERE kind <> 'short') AS reason,
        max(reason) FILTER (WHERE kind = 'short') AS partial_reason
 FROM loan_adjustments r WHERE r.business_id=l.business_id AND r.loan_id=l.loan_id
) adj;
