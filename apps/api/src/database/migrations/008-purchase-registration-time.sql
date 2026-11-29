ALTER TABLE purchases ADD COLUMN registered_at timestamptz;
ALTER TABLE purchases ALTER COLUMN registered_at SET DEFAULT clock_timestamp();
