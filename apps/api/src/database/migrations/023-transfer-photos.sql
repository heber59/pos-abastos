CREATE TABLE sale_transfer_photos (
  business_id text NOT NULL,
  sale_id text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 65536),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (business_id, sale_id),
  FOREIGN KEY (business_id, sale_id) REFERENCES sales (business_id, sale_id)
);

CREATE INDEX sale_transfer_photos_expiry_idx ON sale_transfer_photos (expires_at);
