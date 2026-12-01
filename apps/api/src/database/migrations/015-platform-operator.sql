CREATE TABLE platform_operator (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  login text COLLATE "C" NOT NULL CHECK (login ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  password_salt bytea NOT NULL CHECK (octet_length(password_salt) = 16),
  password_hash bytea NOT NULL CHECK (octet_length(password_hash) = 32),
  revision bigint NOT NULL DEFAULT 1
);

CREATE TABLE platform_operator_sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  operator_key boolean NOT NULL REFERENCES platform_operator (singleton),
  operator_revision bigint NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
  revoked_at timestamptz
);
