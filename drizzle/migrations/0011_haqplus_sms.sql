ALTER TABLE booking_sms_settings ADD COLUMN provider TEXT NOT NULL DEFAULT 'pingoline';
ALTER TABLE booking_sms_settings ADD COLUMN haqplus_key_ciphertext TEXT;
