ALTER TABLE business_invitations ADD COLUMN consumed_at timestamptz;

ALTER TABLE staff_creation_events
  ADD COLUMN invitation_id uuid UNIQUE REFERENCES business_invitations (invitation_id),
  DROP CONSTRAINT staff_creation_events_check,
  ADD CONSTRAINT staff_creation_actor_check CHECK (
    (assigned_role = 'administrator' AND actor_staff_id IS NULL
      AND num_nonnulls(database_operator, invitation_id) = 1)
    OR (assigned_role = 'seller' AND actor_staff_id IS NOT NULL
      AND database_operator IS NULL AND invitation_id IS NULL)
  );
