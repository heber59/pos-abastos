CREATE TABLE staff_sessions (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  business_id text NOT NULL,
  staff_id text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
  revoked_at timestamptz,
  FOREIGN KEY (business_id, staff_id) REFERENCES staff_memberships (business_id, staff_id)
);

CREATE INDEX staff_sessions_membership_idx ON staff_sessions (business_id, staff_id);

CREATE FUNCTION revoke_staff_sessions_on_deactivation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE staff_sessions
  SET revoked_at = clock_timestamp()
  WHERE business_id = NEW.business_id AND staff_id = NEW.staff_id AND revoked_at IS NULL;
  RETURN NEW;
END;
$$;

CREATE TRIGGER staff_membership_revokes_sessions
AFTER UPDATE OF active ON staff_memberships
FOR EACH ROW
WHEN (OLD.active AND NOT NEW.active)
EXECUTE FUNCTION revoke_staff_sessions_on_deactivation();
