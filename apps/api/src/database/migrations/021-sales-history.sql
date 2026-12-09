CREATE INDEX sales_business_history_idx ON sales (business_id, registered_at DESC, sale_id DESC);
