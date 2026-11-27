CREATE TABLE staff_memberships (
  business_id text NOT NULL CHECK (btrim(business_id) <> '' AND business_id = btrim(business_id)),
  staff_id text NOT NULL CHECK (btrim(staff_id) <> '' AND staff_id = btrim(staff_id)),
  role text NOT NULL CHECK (role IN ('administrator', 'seller')),
  active boolean NOT NULL,
  PRIMARY KEY (business_id, staff_id)
);
