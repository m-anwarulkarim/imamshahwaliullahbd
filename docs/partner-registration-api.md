# Complete Partner Registration API Documentation
ISWDRI | Partner API v3 | Updated: 21 December 2026

This guide covers the current registration API, form configuration, all submission fields, images, outbound webhooks, status changes and the shared Entry ID sequence. Example names, phone numbers, dates and credentials are placeholders. Obtain real credentials separately from the administrator.

## 1. Integration overview and URLs
API origin: `https://seminar.imamshahwaliullahbd.com`

Event form slug: `intellectual-seminar-2026`

In this guide, `{base}` means:
```text
https://seminar.imamshahwaliullahbd.com/api/public/forms/intellectual-seminar-2026
```
For another form, replace the slug. Example titles and dates are illustrative; load current event information from the configuration endpoint.

### Endpoints
- GET `/api/public/forms/{slug}`: load form configuration and seat information.
- POST `/api/public/forms/{slug}/submit`: create a registration.
- GET `/api/public/forms/{slug}/submissions/{submissionId}`: read current status and Entry ID.
- POST `/api/public/forms/{slug}/submissions/{submissionId}/status`: confirm, return to pending or cancel.
- GET `/api/public/booking-media/{id}`: retrieve stored image bytes.
- POST `{partnerWebhookUrl}`: receive events on the partner's backend.

### End-to-end flow
The partner backend submits a registration and saves submissionId and bookingCode from the HTTP 201 response. Confirmation on either site uses the main database to allocate the Entry ID. The partner's Confirm button calls the status API and displays the returned entryId. Confirmation on the main site sends the same information through a webhook.

### Identifiers
- `submissionId`: the canonical database UUID; use it in status endpoint paths.
- `bookingCode`: the application code created at submission time.
- `entryId`: the confirmed registration serial, for example `0004`. Store it as a string to preserve leading zeroes.

## 2. Authentication and administrator setup
Edit the relevant form in the admin Form Manager. Configure Inbound API Key, Partner Webhook URL and Webhook Secret. Keep the API key in the partner backend. The inbound key and outbound webhook secret serve different purposes.

### Requests from the partner to the main site
```http
Content-Type: application/json
X-Source: partner
X-API-Key: YOUR_INBOUND_API_KEY
```
Authorization: Bearer YOUR_INBOUND_API_KEY is accepted as an alternative to X-API-Key. If both are supplied, X-API-Key takes precedence. Leading and trailing whitespace is removed from header values.

Form configuration is public. On submit, the key is checked when the source is partner and the form has a configured key. Source comes from the X-Source header, then body.source, then defaults to subdomain. Values partner/external map to partner, website maps to website, and other values map to subdomain. Always send X-Source: partner for partner submissions.

Submission GET and status POST always require a configured, non-empty Inbound API Key. X-Source does not bypass authentication on those endpoints. This form-level key authorizes reading/changing the status of submissions in that form; it is not an individual user login.

### Webhook requests from the main site to the partner
```http
Content-Type: application/json
X-ISWDRI-Event: booking.created
X-ISWDRI-Source: imamshahwaliullahbd
X-Webhook-Secret: YOUR_WEBHOOK_SECRET
Authorization: Bearer YOUR_WEBHOOK_SECRET
```
The last two headers are sent only when a Webhook Secret is configured. Validate that secret on the receiving backend. X-ISWDRI-Event changes with the event type.

### CORS
The Forms API allows origin *, methods GET, POST and OPTIONS, and headers Content-Type, X-API-Key, Authorization and X-Source. OPTIONS returns HTTP 204. Call credential-bearing status operations from your backend.

## 3. Read form configuration
GET `{base}` | Success: HTTP 200 | Authentication: none.
```json
{
  "id": "form-uuid",
  "slug": "intellectual-seminar-2026",
  "title": "Seminar title",
  "theme": null,
  "organizer": "Organizer",
  "description": "Event description",
  "eventDate": "2027-01-01",
  "location": "Venue",
  "eligibility": ["Eligibility item"],
  "feeAmount": 100,
  "paymentMethod": "bKash",
  "paymentNumber": "01XXXXXXXXX",
  "paymentInstructions": "Payment instructions",
  "requirePaymentProof": true,
  "fields": {
    "showFatherName": true,
    "showInstitution": true,
    "showEmail": true,
    "showAddress": true,
    "showPhoto": true,
    "showIdCard": true
  },
  "seatLimit": 500,
  "submissionCount": 120,
  "isActive": true
}
```
Optional descriptive and payment properties may be null according to form settings. eligibility is an array of strings. The six fields booleans control frontend field visibility; they do not imply that every visible field is mandatory in the HTTP submission validator.

submissionCount counts all registrations for this form except cancelled registrations. A positive seatLimit is checked during submission. isActive=false blocks new submissions; status endpoints operate separately. Zero/null seat limits do not enforce a cap. The count pre-check is not a seat reservation lock.

## 4. Submit a new registration
POST `{base}/submit` | JSON body | Success: HTTP 201.

Minimal partner payload:
```json
{
  "externalId": "partner-local-123",
  "participant": {
    "fullName": "Applicant Name",
    "phone": "017XXXXXXXX"
  }
}
```
Flat JSON is also accepted: omit the participant wrapper and place participant fields at the top level. When a participant object is present, participant fields are read from that object. externalId, source, senderNumber and transactionId remain at the top level.

### Complete example
```json
{
  "source": "partner",
  "externalId": "partner-local-123",
  "participant": {
    "fullName": "Applicant Name",
    "fatherName": "Father Name",
    "phone": "017XXXXXXXX",
    "email": "applicant@example.com",
    "institution": "Current Institution",
    "previousInstitution": "Previous Institution",
    "division": "Dhaka",
    "district": "Dhaka",
    "upazila": "Dhanmondi",
    "village": "Area",
    "address": "Area, Dhanmondi, Dhaka, Dhaka",
    "category": "Participant category",
    "idType": "student_id",
    "idNumber": "ID-123",
    "photoUrl": "https://partner.example/photo.jpg",
    "idCardUrl": "https://partner.example/card.jpg",
    "notes": "Additional information"
  }
}
```
For this HTTP API, fullName must contain at least two characters after trimming, and phone must contain at least six. Full Bangladesh phone-number and email-format validation is not implemented here; validate those formats in your own form. Empty optional fields are generally stored as null.

## 5. Submission fields and images
### Identity and contact fields
- `fullName` (required string): aliases full_name and name.
- `phone` (required string): alias mobile.
- `fatherName` (optional string): alias father_name.
- `email`, `institution`, `category`: optional strings.
- `previousInstitution` (optional string): aliases previous_institution and previousMadrasa.
- `notes` (optional string): participant.notes takes precedence; body.notes is the fallback.

### Address fields
An explicit address takes precedence. Otherwise village, upazila, district and division are joined with commas in that order. thana is an alias for upazila. Outbound location components are reconstructed heuristically by splitting the stored address on commas; retain the original address string.

### Identity documents and images
- idType: nid/voter_id becomes nid; student_id/student becomes student_id; other values become empty. Alias: id_type.
- idNumber: optional; alias id_number.
- Photo input precedence: photoDataUrl, photoUrl, photo_url.
- ID-card input precedence: idCardDataUrl, idCardUrl, id_card_url.
- HTTP/HTTPS URLs and relative URLs beginning with / are stored as references. Their content is not downloaded during this step.
- Base64 data URLs accept JPEG/JPG, PNG, WebP and GIF. After removing whitespace, the base64 payload must not exceed 900,000 characters (approximately 650 KB binary). Oversized images return HTTP 400.

Data URL images are stored in D1 media storage and receive a path:
```text
/api/public/booking-media/{imageId}
```
This is a public image URL. GET returns image bytes, Content-Type and Cache-Control: public, max-age=31536000, immutable. Unknown IDs return HTTP 404 Not found. Uploaded identity-card images are accessible through these public URLs; account for this behavior when sharing them.

### Top-level metadata and payment
externalId accepts aliases external_id and bookingCode. It is the partner's local reference, not a deduplication key. For partner submissions, feeAmount is stored as 0, paymentMethod as Partner Site, and senderNumber/transactionId as null.

For website/subdomain submissions, a positive form fee with requirePaymentProof requires at least one of senderNumber or transactionId. Accepted aliases are sender_number, transaction_id and trxId. A paymentMethod supplied in the request does not override the form's payment method.

## 6. Submission response, mapping and retries
```json
{
  "success": true,
  "submissionId": "canonical-submission-uuid",
  "bookingCode": "012",
  "formTitle": "Seminar title",
  "source": "partner",
  "webhookStatus": "skipped_inbound"
}
```
New registrations are pending. The submit response does not contain status or entryId; read them later using the status API. Possible webhookStatus values are sent, failed, not_configured and skipped_inbound. Partner-origin creates use skipped_inbound to avoid echoing the same create event back to the partner.

Store your local application ID, form slug, canonical submissionId and bookingCode together. Status paths require the canonical submissionId; externalId and bookingCode cannot substitute for it.

### Submission timeouts and duplicates
Submit is not idempotent. Reusing an externalId or phone can create another application. Do not submit again after receiving a successful HTTP 201 response. If the submit response is lost, recover the canonical mapping through an administrator before submitting again.

There is no externalId lookup or public submission-list endpoint in this version. Concurrent new submissions can encounter a bookingCode generation conflict and a generic server failure. Shared confirmed Entry ID allocation has separate duplicate protection.

### Current cross-site mapping limitation
The current booking.created event does not contain submissionId. Match those records using formSlug + bookingCode. Partner-origin submissions receive their UUID in the submit response. For a main-site-origin record that has not yet received a status_updated event, obtain its canonical submissionId through an administrator before confirming it from the partner site. Save the UUID mapping when the first status_updated event arrives.

## 7. Shared Entry ID confirmation from either site
POST `{base}/submissions/{submissionId}/status` | A configured, non-empty Inbound API Key is required.
```http
POST /api/public/forms/intellectual-seminar-2026/submissions/UUID/status
Content-Type: application/json
X-API-Key: YOUR_INBOUND_API_KEY
```
```json
{"status":"confirmed"}
```
Successful HTTP 200 response:
```json
{
  "success": true,
  "submissionId": "canonical-submission-uuid",
  "bookingCode": "012",
  "status": "confirmed",
  "entryId": "0004",
  "confirmedSerial": "0004",
  "partnerSync": "sent"
}
```
Allowed status values: pending, confirmed and cancelled. entryId is active only when status is confirmed; otherwise it is null. The compatibility field confirmedSerial may retain an earlier reserved number. Use status and entryId for the active displayed state.

### Duplicate prevention and number retention
Both websites change status in the same main database. On first confirmation, a database trigger increments a per-form counter and assigns the serial. A unique index prevents two records in that form from sharing a reserved serial. Separate forms can have the same serial number.

Numbers start with minimum four-digit formatting, such as 0001. Values can grow beyond 9999; do not impose a four-character maximum. Keep the value as a string.

Repeating the same status request does not allocate another number or send another status SMS. Cancelling/returning to pending and later reconfirming a record reuses its reserved number. Deletion does not rewind the counter, so gaps can occur. An unchanged repeated request can return partnerSync=not_configured because no new webhook was attempted during that call.

The status is committed before webhook and SMS attempts. Notification failure does not roll back confirmation. Retry status requests using the same submissionId; do not create another submission to retry a confirmation. A successful status response does not establish SMS delivery.

## 8. Read current status and Entry ID
GET `{base}/submissions/{submissionId}` | Inbound API Key required.
```http
GET /api/public/forms/intellectual-seminar-2026/submissions/UUID
X-API-Key: YOUR_INBOUND_API_KEY
```
```json
{
  "submissionId": "canonical-submission-uuid",
  "bookingCode": "012",
  "status": "confirmed",
  "entryId": "0004"
}
```
Pending/cancelled responses have entryId=null. GET does not return confirmedSerial, participant details or payment data. A form's API key cannot read another form's submission through this endpoint.

### Partner UI workflow
When the user clicks Confirm, send the request to your backend. Your backend calls the main status API, saves the returned status and entryId, and returns the result to your frontend. After network timeouts or missed webhooks, use authenticated GET to recover the authoritative state. Wait for the main server's number instead of allocating a local serial.

### Concurrent state changes
Concurrent confirmations for different registrations receive unique serials. If conflicting status requests target the same registration, the last database update determines the state. Webhook delivery order is not guaranteed. Reconcile conflicts with GET. updatedAt is the event creation time, not a persisted revision number.

### Server-side JavaScript example
```javascript
const url = `${API_BASE}/submissions/${submissionId}/status`;
const response = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': process.env.ISWDRI_API_KEY
  },
  body: JSON.stringify({ status: 'confirmed' })
});
const result = await response.json();
if (!response.ok) throw new Error(result.error || 'Request failed');
// Save result.submissionId, result.status and result.entryId.
```

## 9. New registration webhook: booking.created
Main-site/subdomain registrations are posted to the configured Partner Webhook URL. Partner-origin creates are not echoed by default. An administrator's manual resend can send booking.created again.
```json
{
  "event": "booking.created",
  "source": "imamshahwaliullahbd",
  "originSource": "website",
  "formSlug": "intellectual-seminar-2026",
  "formTitle": "Seminar title",
  "organizer": "Organizer",
  "bookingCode": "012",
  "participant": {
    "fullName": "Applicant Name",
    "fatherName": "Father Name",
    "phone": "017XXXXXXXX",
    "email": "applicant@example.com",
    "institution": "Current Institution",
    "previousInstitution": "Previous Institution",
    "address": "Area, Upazila, District, Division",
    "division": "Division",
    "district": "District",
    "upazila": "Upazila",
    "village": "Area",
    "category": "Category",
    "idType": "student_id",
    "idNumber": "ID-123",
    "photoUrl": "https://seminar.imamshahwaliullahbd.com/api/public/booking-media/IMAGE_ID",
    "idCardUrl": null,
    "notes": null
  },
  "createdAt": "2026-12-21T06:00:00.000Z"
}
```
Optional participant fields may be null. The current create event does not include payment fields, status, entryId, submissionId or externalId. Upsert using formSlug + bookingCode. A phone number alone is not a unique registration identity.

## 10. Status webhooks, delivery and SMS
When status changes, registrations from either origin generate an event to the configured Partner Webhook URL. The event header is X-ISWDRI-Event: booking.status_updated.
```json
{
  "event": "booking.status_updated",
  "source": "imamshahwaliullahbd",
  "formSlug": "intellectual-seminar-2026",
  "formTitle": "Seminar title",
  "submissionId": "canonical-submission-uuid",
  "bookingCode": "012",
  "status": "confirmed",
  "entryId": "0004",
  "participant": {
    "fullName": "Applicant Name",
    "phone": "017XXXXXXXX"
  },
  "updatedAt": "2026-12-21T06:05:00.000Z"
}
```
Validate the shared secret, then dispatch by event type. Update by submissionId. If the record was previously created through booking.created, match formSlug + bookingCode and attach the UUID. For an unknown record, retain the minimal notification for reconciliation. Return HTTP 2xx only after saving.

### Delivery results and recovery
- sent: the partner endpoint returned HTTP 2xx. This is not an end-user SMS delivery result.
- failed: a network error or non-2xx response occurred. The registration status may already be saved.
- not_configured: there is no webhook URL, or an unchanged status call did not attempt another delivery.
- skipped_inbound: a partner-origin create was not echoed back.

Status webhook requests time out after 12 seconds. There is no automatic retry queue. The existing admin resend button replays booking.created, not booking.status_updated. Recover status through authenticated GET. After duplicate or out-of-order notifications, reconcile with the current GET response.

### SMS behavior
Admin Booking SMS Settings provides a global switch and pending/confirmed/cancelled toggles. New submissions attempt a pending SMS when enabled. A status change attempts the corresponding SMS when enabled. The confirmed template placeholder {entry_id} uses the same canonical ID.

API responses do not include SMS delivery reports; consult admin SMS logs. The PingoLine token and encryption secret are separate from the partner registration key and are not credentials the partner needs for this integration.

## 11. Errors, integration steps and deployment
Typical Forms API error body:
```json
{"error":"Registration not found"}
```
- 200: successful form/status GET or status update.
- 201: registration created.
- 204: OPTIONS preflight.
- 400: missing slug, invalid JSON, short name/phone, invalid status, invalid/oversized image or missing required payment reference.
- 401: invalid/missing configured key on partner submit, or unconfigured/mismatched key on protected status operations.
- 403: the form is inactive for new submissions.
- 404: unknown form, unknown submission, a submission in another form or missing media.
- 405: unsupported method or route.
- 409: a positive seat limit has been reached.
- 5xx: database/migration failures, bookingCode conflicts or other internal failures. Runtime error bodies may not use the JSON shape above; handle non-JSON responses too.

### Integration checklist
- Agree on the form slug, Inbound API Key, partner webhook URL and shared webhook secret.
- Load GET configuration to render current event information, visible fields and payment instructions.
- Submit through the partner backend and save the canonical UUID and code.
- Call the shared status API for confirmation; save and display its returned entryId.
- Handle booking.created and booking.status_updated separately and maintain record mappings.
- Recover timeouts or notification failures through authenticated GET. Keep real credentials out of logs and shared documents.

### Version and deployment notes
API v3 adds protected status GET/POST endpoints and shared serial allocation while retaining the existing configuration, submit and create-webhook formats. Migration drizzle/migrations/0009_shared_entry_serial.sql seeds counters and adds the allocation trigger and unique index.

Apply the migration before deploying code that depends on it. Existing duplicate historical IDs must be reconciled through administrator review before the unique index can be created. Do not silently renumber issued IDs.

This document describes the current repository implementation. There are no public registration list/search/edit/delete or externalId deduplication endpoints. The partner must implement its backend integration and perform end-to-end acceptance checks across both websites.
