ALTER TABLE booking_forms ADD COLUMN show_photo INTEGER NOT NULL DEFAULT 1;
ALTER TABLE booking_forms ADD COLUMN show_id_card INTEGER NOT NULL DEFAULT 1;
ALTER TABLE booking_forms ADD COLUMN webhook_url TEXT;
ALTER TABLE booking_forms ADD COLUMN webhook_secret TEXT;
ALTER TABLE booking_forms ADD COLUMN inbound_api_key TEXT;

ALTER TABLE booking_submissions ADD COLUMN photo_url TEXT;
ALTER TABLE booking_submissions ADD COLUMN id_type TEXT;
ALTER TABLE booking_submissions ADD COLUMN id_number TEXT;
ALTER TABLE booking_submissions ADD COLUMN id_card_url TEXT;
ALTER TABLE booking_submissions ADD COLUMN source TEXT NOT NULL DEFAULT 'website';
ALTER TABLE booking_submissions ADD COLUMN external_id TEXT;
ALTER TABLE booking_submissions ADD COLUMN webhook_status TEXT NOT NULL DEFAULT 'not_configured';
ALTER TABLE booking_submissions ADD COLUMN webhook_error TEXT;

CREATE TABLE IF NOT EXISTS booking_media (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

UPDATE booking_forms
SET show_photo = 1,
    show_id_card = 1
WHERE slug = 'intellectual-seminar-2026';
