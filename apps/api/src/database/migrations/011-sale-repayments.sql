CREATE TABLE sale_repayments (
  business_id text NOT NULL,
  sale_id text NOT NULL,
  repayment_id text NOT NULL CHECK (btrim(repayment_id) <> ''),
  amount numeric NOT NULL CHECK (amount > 0),
  method_id text NOT NULL CHECK (btrim(method_id) <> ''),
  method_name text NOT NULL CHECK (btrim(method_name) <> ''),
  destination_id text NOT NULL CHECK (btrim(destination_id) <> ''),
  destination_name text NOT NULL CHECK (btrim(destination_name) <> ''),
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, repayment_id),
  FOREIGN KEY (business_id, sale_id) REFERENCES sales (business_id, sale_id)
);

CREATE INDEX sale_repayments_by_sale ON sale_repayments (business_id, sale_id);

CREATE FUNCTION prevent_sale_repayment_rewrite() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Los abonos registrados se conservan como historial' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER sale_repayments_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON sale_repayments
FOR EACH STATEMENT EXECUTE FUNCTION prevent_sale_repayment_rewrite();
