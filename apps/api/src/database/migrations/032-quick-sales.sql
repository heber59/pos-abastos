ALTER TABLE sales
  ALTER COLUMN customer_id DROP NOT NULL,
  ADD CONSTRAINT credit_requires_customer CHECK (customer_id IS NOT NULL OR settlement_status = 'paid');
