ALTER TABLE staff_credentials
  ADD COLUMN profile_phone text CHECK (length(profile_phone) BETWEEN 1 AND 32),
  ADD COLUMN profile_photo bytea CHECK (octet_length(profile_photo) BETWEEN 1 AND 56320);
