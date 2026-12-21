# Partner Registration API v3

Base URL: https://seminar.imamshahwaliullahbd.com/api/public/forms/intellectual-seminar-2026

The main database assigns one shared sequence per form. Both admin confirmation and partner confirmation use the same allocator. Never assign an Entry ID locally. Keep Entry IDs as strings (leading zeroes matter). Numbers are reserved permanently by a counter; cancelling or deleting a registration does not rewind that counter. Reconfirming the same registration reuses its original number. Simultaneous confirmations cannot share a number because allocation happens in the database transaction and a unique index protects each form's serials.

## Submit registration
POST {base}/submit
Content-Type: application/json
X-Source: partner
X-API-Key: YOUR_INBOUND_API_KEY

```json
{"externalId":"partner-123","participant":{"fullName":"Applicant Name","phone":"017XXXXXXXX"}}
```
Save `submissionId` from the 201 response and map it to your local application. Submission creates a pending registration; `bookingCode` is the application code, not the confirmed Entry ID. Do not retry submit blindly: it is not idempotent. Once a submissionId is received, use it for all subsequent status calls.

## Confirm from either website
Partner backend calls POST {base}/submissions/{submissionId}/status
Content-Type: application/json
X-API-Key: YOUR_INBOUND_API_KEY

```json
{"status":"confirmed"}
```

```json
{"success":true,"submissionId":"canonical-id","bookingCode":"012","status":"confirmed","entryId":"0004","confirmedSerial":"0004","partnerSync":"sent"}
```

Allowed status values: pending, confirmed, cancelled. Always persist the returned entryId and status. Repeating an unchanged status request returns the same ID and does not send another status SMS. Request failures may be retried using the SAME submissionId. Never create another registration to retry confirmation.

The key must be configured on the form; an empty key never authorizes status access. Keep it on your backend, not in public frontend JavaScript. This form-level key authorizes status changes for submissions in that form. A missing/wrong key returns 401; unknown submission or wrong form returns 404; malformed status/JSON returns 400. No payment information is returned.

## Recover the current state
GET {base}/submissions/{submissionId}
X-API-Key: YOUR_INBOUND_API_KEY

```json
{"submissionId":"canonical-id","bookingCode":"012","status":"confirmed","entryId":"0004"}
```
Use this after a timeout, failed webhook or page refresh. Display the returned authoritative state. An API response is committed even if webhook delivery fails. `partnerSync: failed` means the partner notification failed, not that confirmation was rolled back.

## Webhook notifications
Configure the existing Partner Webhook URL and shared secret in the admin form editor. Validate X-Webhook-Secret / Authorization Bearer against the agreed secret. New website submissions send booking.created; confirmation/status changes from either website send booking.status_updated. Handle them as different event types and return HTTP 2xx only after saving.

```json
{"event":"booking.status_updated","source":"imamshahwaliullahbd","formSlug":"intellectual-seminar-2026","formTitle":"Seminar","submissionId":"canonical-id","bookingCode":"012","status":"confirmed","entryId":"0004","participant":{"fullName":"Applicant Name","phone":"017XXXXXXXX"},"updatedAt":"2026-12-21T06:00:00.000Z"}
```

For booking.created match the existing formSlug + bookingCode record; subsequent status notifications include submissionId and the same bookingCode. Existing partner records must be mapped to the canonical submissionId returned by submit. A null entryId indicates pending/cancelled; do not display it as an active confirmed number. Webhook requests do not automatically retry. Recover with authenticated GET after a failed delivery; process repeated events safely. Fetch current state if notifications race or arrive out of order.

## Deployment
Apply drizzle/migrations/0009_shared_entry_serial.sql BEFORE deploying API v3. It seeds counters from existing IDs, adds a unique index and an atomic confirmation trigger. Duplicate historical serials must be resolved before the unique index can be created; never silently renumber already issued IDs. Partner developers must implement the above status API before confirming locally.
