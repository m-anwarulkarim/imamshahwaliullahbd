ALTER TABLE booking_submissions ADD COLUMN attended INTEGER NOT NULL DEFAULT 0;
ALTER TABLE booking_submissions ADD COLUMN attended_at INTEGER;
ALTER TABLE booking_submissions ADD COLUMN checked_in_by TEXT;
