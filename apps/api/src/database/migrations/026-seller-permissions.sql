ALTER TABLE staff_memberships ADD COLUMN seller_permissions text[];

ALTER TABLE staff_memberships ADD CONSTRAINT staff_seller_permissions_valid CHECK (
  seller_permissions IS NULL OR (
    role = 'seller'
    AND seller_permissions <@ ARRAY['sales', 'customers', 'stock']::text[]
    AND array_position(seller_permissions, NULL) IS NULL
  )
);
