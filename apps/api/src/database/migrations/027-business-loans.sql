CREATE TABLE business_loans (
  business_id text NOT NULL,
  loan_id text NOT NULL CHECK (btrim(loan_id) <> ''),
  actor_id text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('lent', 'received')),
  counterparty text NOT NULL CHECK (char_length(btrim(counterparty)) BETWEEN 1 AND 120),
  amount numeric NOT NULL CHECK (amount > 0 AND amount < 1000000000000000000 AND scale(amount) <= 12),
  loan_date date NOT NULL,
  due_date date CHECK (due_date >= loan_date),
  reference text CHECK (char_length(btrim(reference)) BETWEEN 1 AND 240),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, loan_id),
  FOREIGN KEY (business_id, actor_id) REFERENCES staff_memberships (business_id, staff_id)
);

CREATE INDEX business_loans_list_idx ON business_loans (business_id, loan_date DESC, loan_id DESC);

CREATE TABLE business_loan_repayments (
  business_id text NOT NULL,
  loan_id text NOT NULL,
  repayment_id text NOT NULL CHECK (btrim(repayment_id) <> ''),
  actor_id text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0 AND amount < 1000000000000000000 AND scale(amount) <= 12),
  repayment_date date NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, loan_id, repayment_id),
  FOREIGN KEY (business_id, loan_id) REFERENCES business_loans (business_id, loan_id),
  FOREIGN KEY (business_id, actor_id) REFERENCES staff_memberships (business_id, staff_id)
);

CREATE TRIGGER business_loans_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON business_loans
FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();

CREATE TRIGGER business_loan_repayments_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON business_loan_repayments
FOR EACH STATEMENT EXECUTE FUNCTION prevent_inventory_movement_rewrite();
