CREATE TABLE platform_businesses (
  business_id text PRIMARY KEY CHECK (business_id <> '' AND business_id = btrim(business_id)),
  name text NOT NULL CHECK (btrim(name) <> ''),
  operator_key boolean NOT NULL REFERENCES platform_operator (singleton)
);

CREATE TABLE business_invitations (
  invitation_id uuid PRIMARY KEY,
  business_id text NOT NULL REFERENCES platform_businesses (business_id),
  operator_key boolean NOT NULL REFERENCES platform_operator (singleton),
  email text NOT NULL CHECK (btrim(email) <> ''),
  token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
  issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
  revoked_at timestamptz
);

CREATE UNIQUE INDEX business_invitations_current
  ON business_invitations (business_id) WHERE revoked_at IS NULL;
