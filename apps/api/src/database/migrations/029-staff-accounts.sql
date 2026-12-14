-- Reserva cada nombre una sola vez sin unir credenciales anteriores.
LOCK TABLE staff_credentials IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE staff_login_registry (login text COLLATE "C" PRIMARY KEY);
INSERT INTO staff_login_registry SELECT DISTINCT login FROM staff_credentials;

CREATE FUNCTION reserve_staff_login() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO staff_login_registry (login) VALUES (NEW.login);
  RETURN NEW;
END;
$$;
CREATE TRIGGER staff_login_reservation BEFORE INSERT ON staff_credentials
  FOR EACH ROW EXECUTE FUNCTION reserve_staff_login();

ALTER TABLE staff_memberships
  ADD COLUMN account_business_id text,
  ADD COLUMN account_staff_id text,
  ADD COLUMN linked_by text,
  ADD COLUMN linked_at timestamptz DEFAULT statement_timestamp(),
  ADD FOREIGN KEY (account_business_id, account_staff_id)
    REFERENCES staff_credentials (business_id, staff_id) MATCH FULL,
  ADD UNIQUE (business_id, account_business_id, account_staff_id),
  ADD CHECK ((linked_by IS NULL) = (account_business_id IS NULL)),
  ADD CHECK (business_id <> account_business_id);

CREATE VIEW staff_accounts AS
SELECT m.business_id, m.staff_id, m.active, m.role,
       c.business_id AS account_business_id, c.staff_id AS account_staff_id, c.login
FROM staff_memberships m
JOIN staff_credentials c
  ON c.business_id = COALESCE(m.account_business_id, m.business_id)
 AND c.staff_id = COALESCE(m.account_staff_id, m.staff_id);
