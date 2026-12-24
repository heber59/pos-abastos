ALTER TABLE catalog_products ADD COLUMN code varchar(64);
ALTER TABLE staff_credentials ADD COLUMN receipt_description varchar(500);
ALTER TABLE sales ADD COLUMN receipt_description varchar(500);
