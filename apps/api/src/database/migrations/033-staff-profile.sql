ALTER TABLE staff_credentials
  ADD COLUMN display_name text,
  ADD COLUMN verified_email text,
  ADD COLUMN reset_email text,
  ADD COLUMN reset_hash bytea UNIQUE,
  ADD COLUMN reset_until timestamptz;

UPDATE staff_credentials c SET verified_email = i.email
FROM staff_creation_events e JOIN business_invitations i USING (business_id, invitation_id)
WHERE c.business_id = e.business_id AND c.staff_id = e.staff_id AND i.consumed_at IS NOT NULL;
