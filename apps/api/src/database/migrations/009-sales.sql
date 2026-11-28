CREATE TABLE sales (
  business_id text NOT NULL CHECK (btrim(business_id) <> ''),
  sale_id text NOT NULL CHECK (btrim(sale_id) <> ''),
  customer_id text NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  lines jsonb NOT NULL CHECK (jsonb_typeof(lines) = 'array' AND jsonb_array_length(lines) > 0),
  payments jsonb NOT NULL CHECK (jsonb_typeof(payments) = 'array'),
  total numeric NOT NULL CHECK (total >= 0),
  paid_amount numeric NOT NULL CHECK (paid_amount >= 0),
  balance numeric NOT NULL CHECK (balance >= 0 AND total = paid_amount + balance),
  settlement_status text NOT NULL,
  due_date date,
  PRIMARY KEY (business_id, sale_id),
  FOREIGN KEY (business_id, customer_id) REFERENCES customers (business_id, customer_id),
  CHECK (
    (settlement_status = 'paid' AND balance = 0 AND due_date IS NULL)
    OR (settlement_status = 'credit' AND balance > 0 AND due_date IS NOT NULL)
  )
);

CREATE FUNCTION prevent_sale_rewrite() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Las ventas registradas se conservan como historial' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER sales_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON sales
FOR EACH STATEMENT EXECUTE FUNCTION prevent_sale_rewrite();
