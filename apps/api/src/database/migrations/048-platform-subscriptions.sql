-- Commercial tracking independent of business access.
CREATE TABLE platform_subscriptions (
  business_id text PRIMARY KEY CHECK (length(business_id) BETWEEN 1 AND 128),
  monthly_fee_cop integer NOT NULL CHECK (monthly_fee_cop BETWEEN 0 AND 1000000000),
  expires_on date NOT NULL CHECK (expires_on BETWEEN DATE '2000-01-01' AND DATE '9999-12-31'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
