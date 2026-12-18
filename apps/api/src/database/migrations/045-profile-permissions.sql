ALTER TABLE staff_memberships DROP CONSTRAINT staff_seller_permissions_valid;

ALTER TABLE staff_memberships ADD CONSTRAINT staff_seller_permissions_valid CHECK (
  seller_permissions IS NULL OR (
    role = 'seller'
    AND seller_permissions <@ ARRAY['sales', 'customers', 'stock', 'summary', 'history', 'returns', 'products', 'inventory', 'payments', 'profiles', 'transfers', 'suppliers', 'payables', 'loans']::text[]
    AND array_position(seller_permissions, NULL) IS NULL
  )
);
