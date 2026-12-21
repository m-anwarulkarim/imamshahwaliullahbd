CREATE TABLE IF NOT EXISTS booking_entry_counters (
  form_id TEXT PRIMARY KEY REFERENCES booking_forms(id) ON DELETE CASCADE,
  last_value INTEGER NOT NULL DEFAULT 0
);
INSERT INTO booking_entry_counters(form_id, last_value)
SELECT form_id, MAX(CAST(confirmed_serial AS INTEGER)) FROM booking_submissions
WHERE confirmed_serial IS NOT NULL GROUP BY form_id
ON CONFLICT(form_id) DO UPDATE SET last_value = MAX(last_value, excluded.last_value);
CREATE UNIQUE INDEX IF NOT EXISTS booking_entry_serial_unique
ON booking_submissions(form_id, confirmed_serial) WHERE confirmed_serial IS NOT NULL;
CREATE TRIGGER IF NOT EXISTS booking_assign_entry_on_confirm
AFTER UPDATE OF status ON booking_submissions
WHEN NEW.status = 'confirmed' AND NEW.confirmed_serial IS NULL
BEGIN
  INSERT INTO booking_entry_counters(form_id,last_value) VALUES(NEW.form_id,1)
  ON CONFLICT(form_id) DO UPDATE SET last_value = last_value + 1;
  UPDATE booking_submissions SET confirmed_serial = printf('%04d',
    (SELECT last_value FROM booking_entry_counters WHERE form_id = NEW.form_id))
  WHERE id = NEW.id;
END;
