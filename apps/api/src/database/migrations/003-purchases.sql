CREATE TABLE purchases (
  business_id text NOT NULL CHECK (btrim(business_id) <> ''),
  purchase_id text NOT NULL CHECK (btrim(purchase_id) <> ''),
  purchase_date date NOT NULL,
  lines jsonb NOT NULL CHECK (jsonb_typeof(lines) = 'array' AND jsonb_array_length(lines) > 0),
  total numeric NOT NULL CHECK (total >= 0),
  paid_amount numeric NOT NULL CHECK (paid_amount >= 0),
  balance numeric NOT NULL CHECK (balance >= 0 AND total = paid_amount + balance),
  payment_status text NOT NULL,
  due_date date,
  PRIMARY KEY (business_id, purchase_id),
  CHECK (
    (payment_status = 'paid' AND balance = 0 AND due_date IS NULL)
    OR (payment_status = 'partial' AND paid_amount > 0 AND balance > 0 AND due_date IS NOT NULL)
    OR (payment_status = 'debt' AND paid_amount = 0 AND balance > 0 AND due_date IS NOT NULL)
  )
);

CREATE FUNCTION prevent_purchase_rewrite() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Las compras registradas se conservan como historial' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER purchases_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON purchases
FOR EACH STATEMENT EXECUTE FUNCTION prevent_purchase_rewrite();
