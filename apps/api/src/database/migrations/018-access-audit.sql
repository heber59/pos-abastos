CREATE TABLE access_audit (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_kind text NOT NULL CHECK (actor_kind IN ('platform', 'staff')),
  staff_id uuid,
  business_id text CHECK (business_id <> '' AND business_id = btrim(business_id)),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  action text NOT NULL CHECK (action = 'sign-in'),
  resource text NOT NULL CHECK (resource = 'session'),
  outcome text NOT NULL CHECK (outcome IN ('granted', 'denied')),
  CHECK (
    (actor_kind = 'staff' AND outcome = 'granted' AND staff_id IS NOT NULL AND business_id IS NOT NULL)
    OR ((actor_kind = 'platform' OR outcome = 'denied') AND staff_id IS NULL AND business_id IS NULL)
  )
);

CREATE INDEX access_audit_business_cursor ON access_audit (business_id, event_id DESC);

CREATE FUNCTION prevent_access_audit_rewrite() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Los eventos de auditoría se conservan como historial' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER access_audit_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON access_audit
FOR EACH STATEMENT EXECUTE FUNCTION prevent_access_audit_rewrite();
