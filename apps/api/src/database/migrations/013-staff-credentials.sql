CREATE TABLE staff_credentials (
  business_id text NOT NULL,
  staff_id text NOT NULL,
  login text COLLATE "C" NOT NULL CHECK (login ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  password_salt bytea NOT NULL CHECK (octet_length(password_salt) = 16),
  password_hash bytea NOT NULL CHECK (octet_length(password_hash) = 32),
  PRIMARY KEY (business_id, login),
  UNIQUE (business_id, staff_id),
  FOREIGN KEY (business_id, staff_id) REFERENCES staff_memberships (business_id, staff_id)
);

CREATE TABLE staff_creation_events (
  business_id text NOT NULL,
  staff_id text NOT NULL,
  assigned_role text NOT NULL CHECK (assigned_role IN ('administrator', 'seller')),
  actor_staff_id text,
  database_operator text,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (business_id, staff_id),
  FOREIGN KEY (business_id, staff_id) REFERENCES staff_memberships (business_id, staff_id),
  FOREIGN KEY (business_id, actor_staff_id) REFERENCES staff_memberships (business_id, staff_id),
  CHECK (
    (assigned_role = 'administrator' AND actor_staff_id IS NULL AND database_operator IS NOT NULL)
    OR (assigned_role = 'seller' AND actor_staff_id IS NOT NULL AND database_operator IS NULL)
  )
);

CREATE UNIQUE INDEX staff_creation_initial_admin_idx
  ON staff_creation_events (business_id) WHERE assigned_role = 'administrator';

CREATE FUNCTION prevent_staff_creation_event_rewrite() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Las altas de personal se conservan como historial' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER staff_creation_events_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON staff_creation_events
FOR EACH STATEMENT EXECUTE FUNCTION prevent_staff_creation_event_rewrite();
