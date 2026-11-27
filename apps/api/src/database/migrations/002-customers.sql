CREATE TABLE customers (
  business_id text NOT NULL CHECK (btrim(business_id) <> ''),
  customer_id text NOT NULL CHECK (btrim(customer_id) <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  document_number text NOT NULL COLLATE "C" CHECK (btrim(document_number) <> ''),
  email text CHECK (btrim(email) <> ''),
  contact text CHECK (btrim(contact) <> ''),
  PRIMARY KEY (business_id, customer_id)
);

CREATE INDEX customers_by_business_and_document
  ON customers (business_id, document_number, customer_id);
