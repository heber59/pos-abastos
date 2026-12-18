-- Display numbers can wrap. Internal IDs remain the immutable keys.
ALTER TABLE sales ADD COLUMN receipt_number bigint
  GENERATED ALWAYS AS IDENTITY (MAXVALUE 9999999999999999 CYCLE);
ALTER TABLE purchases ADD COLUMN receipt_number bigint
  GENERATED ALWAYS AS IDENTITY (MAXVALUE 9999999999999999 CYCLE);
