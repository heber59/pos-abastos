ALTER TABLE catalog_product_images
  DROP CONSTRAINT catalog_product_images_data_check,
  ADD CONSTRAINT catalog_product_images_data_check CHECK (octet_length(data) BETWEEN 1 AND 131072);
