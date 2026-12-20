# Booking SMS setup

The booking admin page has an **SMS সেটিংস** panel. It stores the PingoLine API token encrypted in D1 and never returns it to the browser. Pending, confirmed, and cancelled messages have separate switches and templates. Admins can send a manual message to a booking or a custom number, view recent logs, and query the SMS balance.

Templates support `{name}` and `{booking_code}`. Confirmed bookings also support `{entry_id}`, the four-digit Entry ID assigned on confirmation; use this in the confirmation message instead of the application booking code. Existing installations should apply `drizzle/migrations/0008_booking_sms_entry_id.sql` after `0007`.

## Before enabling SMS

1. Apply `drizzle/migrations/0007_booking_sms.sql` to the Cloudflare D1 database used by the site. For example, from the project directory: `npx wrangler d1 execute imamshahwaliullahbd --remote --file=drizzle/migrations/0007_booking_sms.sql`. Use `--local` for local development.
2. Create a random secret of at least 32 characters and set `BOOKING_SMS_ENCRYPTION_KEY` as a Cloudflare Worker secret for the deployment. Keep it stable: changing it makes the saved API token unreadable until a new token is entered. Do not commit it to Git.
3. In PingoLine Developer, create a site API key with SMS sending permission (`calls:write` is shown for `/sms/send` and `/sms/bulk` in the supplied API reference). Add read permission for `/sms/balance`. Leave the IP restriction empty until a stable outbound IP or an approved egress proxy is available; Cloudflare Workers do not provide a fixed outbound IP for ordinary fetch requests. Set a key expiry and usage limit appropriate for the site.
4. Ensure PingoLine SMS gateway is active and funded. Open `/admin/bookings` → **SMS সেটিংস**, paste the API token, save, and query the balance. Then enable the desired automatic events.

Only admins can read or change settings, send SMS, or view logs. The token is encrypted with AES-GCM using `BOOKING_SMS_ENCRYPTION_KEY`. No PingoLine webhook secret or webhook URL is required for this SMS sending integration; those settings concern order-call callbacks.

Automatic SMS is attempted after a booking is created or its status changes. A send failure is logged and does not undo the booking. The recent log contains the last 100 attempts. A successful PingoLine API response means the provider accepted the request, not that handset delivery is confirmed.
