ALTER TABLE access_audit
  ADD COLUMN operation_actor_id text,
  ADD COLUMN resource_id text,
  DROP CONSTRAINT access_audit_action_check,
  DROP CONSTRAINT access_audit_resource_check,
  DROP CONSTRAINT access_audit_outcome_check,
  DROP CONSTRAINT access_audit_check,
  ADD CONSTRAINT access_audit_event_shape CHECK (
    (action = 'sign-in' AND resource = 'session' AND resource_id IS NULL AND operation_actor_id IS NULL
      AND outcome IN ('granted', 'denied') AND (
        (actor_kind = 'staff' AND outcome = 'granted' AND staff_id IS NOT NULL AND business_id IS NOT NULL)
        OR ((actor_kind = 'platform' OR outcome = 'denied') AND staff_id IS NULL AND business_id IS NULL)
      ))
    OR
    (action = 'confirm' AND resource IN ('purchase', 'sale') AND outcome = 'confirmed'
      AND actor_kind = 'staff' AND staff_id IS NULL AND business_id IS NOT NULL
      AND operation_actor_id IS NOT NULL AND btrim(operation_actor_id) <> ''
      AND resource_id IS NOT NULL AND btrim(resource_id) <> '')
  );

CREATE UNIQUE INDEX access_audit_confirmation_once
  ON access_audit (business_id, resource, resource_id) WHERE action = 'confirm';
