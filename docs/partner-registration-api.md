# সম্পূর্ণ পার্টনার নিবন্ধন API ডকুমেন্টেশন
ISWDRI | Partner API v3 | হালনাগাদ: ২১ ডিসেম্বর ২০২৬

এই গাইডে বর্তমান নিবন্ধন API, ফর্মের কনফিগারেশন, সব submission field, ছবি, দুই দিকের webhook এবং যৌথ এন্ট্রি সিরিয়াল একসঙ্গে দেওয়া হয়েছে। উদাহরণের নাম, নম্বর ও token কাল্পনিক। প্রকৃত key আলাদাভাবে admin-এর কাছ থেকে নিতে হবে।

## ১. সংযোগের ধারণা ও ঠিকানা
মূল API origin: `https://seminar.imamshahwaliullahbd.com`

এই ইভেন্টের form slug: `intellectual-seminar-2026`

নিচের উদাহরণে `{base}` মানে:
```text
https://seminar.imamshahwaliullahbd.com/api/public/forms/intellectual-seminar-2026
```
অন্য ফর্মের জন্য শুধু slug বদলাতে হবে। নমুনা title/date প্রকৃত ফর্মের তথ্য নয়; GET configuration থেকে বর্তমান তথ্য নিন।

### Endpoint তালিকা
- GET `/api/public/forms/{slug}`: ফর্মের কনফিগারেশন ও আসনের তথ্য।
- POST `/api/public/forms/{slug}/submit`: নতুন আবেদন গ্রহণ।
- GET `/api/public/forms/{slug}/submissions/{submissionId}`: বর্তমান status ও Entry ID।
- POST `/api/public/forms/{slug}/submissions/{submissionId}/status`: কনফার্ম, পেন্ডিং বা বাতিল।
- GET `/api/public/booking-media/{id}`: আগে আপলোড করা ছবির binary response।
- POST `{partnerWebhookUrl}`: মূল সাইট থেকে পার্টনারের backend-এ event notification।

### সম্পূর্ণ প্রবাহ
পার্টনার তার backend দিয়ে submit API কল করে। 201 response-এর `submissionId` ও `bookingCode` নিজের রেকর্ডে রাখে। এরপর যেকোনো সাইটের অ্যাডমিন কনফার্ম করলে মূল ডাটাবেস থেকে Entry ID পাওয়া যায়। পার্টনারের কনফার্ম বোতাম status API কল করবে এবং response-এর `entryId` দেখাবে। মূল সাইটে কনফার্ম হলে একই তথ্য webhook-এ যায়।

### তিনটি আলাদা পরিচয়
- `submissionId`: মূল ডাটাবেসের UUID; status API-এর path-এ এটি ব্যবহার করতে হবে।
- `bookingCode`: আবেদন কোড, submit হওয়ার সময় তৈরি হয়। এটি confirmed Entry ID নয়।
- `entryId`: কনফার্ম হওয়ার পরে পাওয়া সিরিয়াল, যেমন `0004`; সবসময় string হিসেবে রাখুন।

## ২. Authentication ও admin সেটআপ
Admin panel-এর Form Manager থেকে সংশ্লিষ্ট form edit করুন। `Inbound API Key`, `Partner Webhook URL` ও `Webhook Secret` সেট করুন। API key পার্টনার backend-এ থাকবে; frontend bundle-এ প্রকাশ করবেন না। Webhook secret ও Inbound API Key দুটি আলাদা উদ্দেশ্যের credential।

### পার্টনার থেকে মূল সাইটে request
```http
Content-Type: application/json
X-Source: partner
X-API-Key: YOUR_INBOUND_API_KEY
```
`X-API-Key`-এর পরিবর্তে `Authorization: Bearer YOUR_INBOUND_API_KEY` গ্রহণ করা হয়। দুটো দিলে X-API-Key অগ্রাধিকার পায়। Header value-এর বাইরের whitespace বাদ দেওয়া হয়।

GET form config public। Submit-এ source partner হলে এবং form-এ key সেট থাকলে key যাচাই হয়। Source `X-Source` header থেকে নেওয়া হয়; header না থাকলে body.source, সেটিও না থাকলে subdomain ব্যবহৃত হয়। `partner`/`external` কে partner, `website` কে website এবং অন্য মানকে subdomain ধরা হয়। পার্টনার integration-এ সবসময় `X-Source: partner` পাঠান।

GET submission ও POST status-এ configured non-empty Inbound API Key বাধ্যতামূলক। এই endpoints-এ X-Source দিয়ে authentication bypass করা যায় না। Key সংশ্লিষ্ট form-এর সব submission-এর status পড়া/পরিবর্তনের অনুমতি দেয়; এটি পৃথক user login নয়।

### মূল সাইট থেকে পার্টনার webhook
```http
Content-Type: application/json
X-ISWDRI-Event: booking.created
X-ISWDRI-Source: imamshahwaliullahbd
X-Webhook-Secret: YOUR_WEBHOOK_SECRET
Authorization: Bearer YOUR_WEBHOOK_SECRET
```
Webhook Secret configured থাকলেই শেষ দুটি header পাঠানো হয়। পার্টনার secret যাচাই করে request গ্রহণ করবে। `X-ISWDRI-Event` event অনুযায়ী বদলায়।

### CORS
Forms API-তে origin `*`; GET, POST, OPTIONS এবং Content-Type, X-API-Key, Authorization, X-Source header অনুমোদিত। OPTIONS-এ 204 response। Credential-সহ status operation নিজের backend থেকে কল করুন।

## ৩. ফর্মের তথ্য পড়া
GET `{base}` | সফল response: HTTP 200। Authentication লাগে না।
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
Title, description, theme, organizer, eventDate, location এবং payment-সংক্রান্ত optional তথ্য null হতে পারে। `eligibility` string array। `fields`-এর ছয়টি boolean frontend-এর field visibility নির্দেশ করে; submit endpoint-এর সব field validation এই flag অনুসারে বাধ্যতামূলক হয় না।

`submissionCount` হলো সংশ্লিষ্ট form-এর cancelled ছাড়া সব আবেদন। `seatLimit` positive হলে submit-এর সময় এই count পরীক্ষা হয়। `isActive: false` হলে নতুন submit বন্ধ; status endpoints আলাদাভাবে কাজ করে। শূন্য/null limit-এ seat cap প্রয়োগ হয় না। Count pre-check একটি reservation lock নয়।

## ৪. নতুন নিবন্ধন জমা দেওয়া
POST `{base}/submit` | JSON body | সফল response: HTTP 201।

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
Flat payload-ও গ্রহণযোগ্য: participant wrapper বাদ দিয়ে একই participant field body-এর top level-এ দিন। Wrapper থাকলে participant field সেখান থেকেই পড়া হয়; externalId, source, senderNumber ও transactionId top level-এ থাকবে।

### সম্পূর্ণ উদাহরণ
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
এই HTTP API-তে `fullName` trim করার পরে অন্তত ২ অক্ষর এবং `phone` অন্তত ৬ অক্ষর হতে হবে। ফোনের বাংলাদেশি format বা email format-এর পূর্ণ validation এখানে নেই; নিজের ফর্মে উপযুক্ত validation রাখুন। ঐচ্ছিক ফাঁকা মান সাধারণত null হিসেবে জমা হয়।

## ৫. Submission field reference ও ছবি
### পরিচয় ও যোগাযোগ
- `fullName` (required string): alias `full_name`, `name`।
- `phone` (required string): alias `mobile`।
- `fatherName` (optional string): alias `father_name`।
- `email`, `institution`, `category` (optional string)।
- `previousInstitution` (optional string): alias `previous_institution`, `previousMadrasa`।
- `notes` (optional string): participant.notes অগ্রাধিকার পায়, না থাকলে body.notes।

### ঠিকানা
`address` থাকলে সেটিই ব্যবহার হয়। না থাকলে village, upazila, district, division এই ক্রমে comma দিয়ে জোড়া হয়। `upazila`-র alias `thana`। Webhook-এ address থেকে location components আনুমানিকভাবে comma ধরে পুনর্গঠন করা হয়; মূল address string সংরক্ষণ করুন।

### আইডি ও ছবি
- `idType`: `nid` বা `voter_id` হলে nid; `student_id` বা `student` হলে student_id। অন্য মানে খালি। Alias: id_type।
- `idNumber`: optional; alias id_number।
- ছবি: `photoDataUrl`, `photoUrl`, `photo_url` এই অগ্রাধিকারে।
- কার্ড: `idCardDataUrl`, `idCardUrl`, `id_card_url` এই অগ্রাধিকারে।
- HTTP/HTTPS URL অথবা `/` দিয়ে শুরু relative URL জমা রাখা হয়; URL-এর content এই ধাপে download করা হয় না।
- Data URL: JPEG/JPG, PNG, WebP ও GIF base64 গ্রহণ করা হয়। Whitespace সরানোর পরে base64 সর্বোচ্চ 900,000 character; আনুমানিক 650 KB binary। তার বেশি হলে 400।

Data URL আপলোডের পরে image D1 media storage-এ যায়। তৈরি path:
```text
/api/public/booking-media/{imageId}
```
এটি public image URL। GET-এ আসল image bytes, Content-Type এবং `Cache-Control: public, max-age=31536000, immutable` আসে। ID না মিললে 404 Not found। ব্যক্তিগত কার্ডের ছবি এই public URL-এ পাওয়া যায়—প্রাপকের সঙ্গে শেয়ার করার আগে সেই আচরণ বিবেচনায় রাখুন।

### Top-level metadata ও payment
`externalId`-এর alias external_id, bookingCode; এটি পার্টনারের local reference, deduplication key নয়। Partner source-এ feeAmount=0, paymentMethod=Partner Site, senderNumber/transactionId=null রাখা হয়। Subdomain/website source-এ positive fee ও requirePaymentProof হলে senderNumber অথবা transactionId অন্তত একটি লাগে। Alias: sender_number; transaction_id, trxId। Body-এর paymentMethod দিয়ে form-এর payment method বদলানো যায় না।

## ৬. Submit response, mapping ও retry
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
নতুন আবেদন pending হয়। Submit response-এ status/entryId field নেই; পরে status API থেকে পাওয়া যায়। `webhookStatus` সম্ভাব্য মান: sent, failed, not_configured, skipped_inbound। Partner-origin নতুন আবেদন আবার partner-এ echo না করতে skipped_inbound হয়।

নিজের database-এ local application ID, form slug, canonical submissionId ও bookingCode একসঙ্গে রাখুন। পরবর্তী status request-এ canonical submissionId দিন; externalId বা bookingCode দিয়ে endpoint কল করা যাবে না।

### Timeout ও duplicate submission
Submit idempotent নয়। একই externalId/phone আবার পাঠালে আলাদা আবেদন হতে পারে। সফল 201 response পাওয়া গেলে নতুন করে submit করবেন না। Submit response হারিয়ে গেলে আগে admin-এর মাধ্যমে canonical record খুঁজে mapping উদ্ধার করুন। এই version-এ externalId দিয়ে lookup বা public submission list endpoint নেই। একসঙ্গে নতুন আবেদন জমা দেওয়ার সময় bookingCode generation conflict হলে generic server failure হতে পারে; Entry ID allocation-এর duplicate protection এটি থেকে পৃথক।

### দুই সাইটের record mapping-এর বর্তমান সীমা
বর্তমান `booking.created` event-এ submissionId নেই; formSlug + bookingCode দিয়ে নিজের record মিলিয়ে নিন। Partner থেকে submit করা রেকর্ডের UUID 201 response-এই পাওয়া যায়। মূল সাইটের নতুন আবেদন partner-এ এলে এবং এখনও status_updated না এলে partner থেকে confirm করার আগে canonical submissionId admin-এর মাধ্যমে সংগ্রহ করতে হবে। প্রথম status_updated event-এ UUID পাওয়া গেলে mapping সংরক্ষণ করুন।

## ৭. দুই সাইট থেকে যৌথ এন্ট্রি সিরিয়াল
POST `{base}/submissions/{submissionId}/status` | non-empty Inbound API Key বাধ্যতামূলক।
```http
POST /api/public/forms/intellectual-seminar-2026/submissions/UUID/status
Content-Type: application/json
X-API-Key: YOUR_INBOUND_API_KEY
```
```json
{"status":"confirmed"}
```
সফল HTTP 200 response:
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
Allowed status: pending, confirmed, cancelled। entryId শুধু confirmed অবস্থায় সক্রিয় নম্বর; অন্য অবস্থায় null। confirmedSerial compatibility field-এ পূর্বের সংরক্ষিত নম্বর থাকতে পারে। Active display-এর জন্য status ও entryId ব্যবহার করুন।

### ডুপ্লিকেট প্রতিরোধের নিয়ম
দুই সাইট একই মূল ডাটাবেসে status change করে। প্রথম confirmation-এ trigger per-form counter বাড়িয়ে সিরিয়াল দেয়; unique index একই form-এ দুই রেকর্ডের সমান নম্বর আটকায়। আলাদা form-এ একই নম্বর থাকতে পারে। 0001, 0002 দিয়ে শুরু হলেও 9999-এর পরে নম্বর বড় হতে পারে; চার character hard limit দেবেন না।

একই status বারবার পাঠালে নতুন নম্বর বা আরেকটি status SMS হয় না। Cancel/pending করে আবার confirm করলে ওই রেকর্ড আগের নম্বর রাখে। রেকর্ড delete করলেও counter পিছিয়ে যায় না। এই কারণে তালিকায় gap থাকতে পারে। Repeated unchanged response-এ partnerSync=not_configured আসতে পারে, কারণ ওই call-এ webhook আবার চালানো হয়নি।

Status save আগে commit হয়, পরে webhook ও SMS যায়। Notification fail হলেও confirmation rollback হয় না। একই submissionId দিয়ে status retry করা নিরাপদ; নতুন submission বানিয়ে retry করবেন না। SMS delivery কোনো status API success-এর নিশ্চয়তা নয়।

## ৮. বর্তমান status ও Entry ID পুনরায় পড়া
GET `{base}/submissions/{submissionId}` | Inbound API Key বাধ্যতামূলক।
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
Pending/cancelled response-এ entryId=null। GET-এ confirmedSerial, participant বা payment data আসে না। API key এক form-এর হলে অন্য form-এর submission একই UUID দিয়েও পাওয়া যাবে না।

### পার্টনার UI workflow
Confirm click হলে নিজের backend-এ request পাঠান; backend মূল status API call করবে। HTTP 200 response-এর status ও entryId নিজের record-এ save করে frontend-এ দেখান। Network timeout বা webhook হারালে authenticated GET করে authoritative state পড়ুন। Response না পাওয়া পর্যন্ত নিজের serial বানাবেন না।

### পরিবর্তন একসঙ্গে ঘটলে
ভিন্ন নিবন্ধনের concurrent confirmation-এ unique serial বরাদ্দ হয়। একই নিবন্ধনে একসঙ্গে confirmed/cancelled ভিন্ন request এলে শেষ database update কার্যকর হয়; webhook delivery order নিশ্চিত নয়। দ্বন্দ্ব দেখা দিলে GET করে সর্বশেষ state গ্রহণ করুন। updatedAt event তৈরির সময়, persisted revision number নয়।

### Server-side JavaScript নমুনা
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

## ৯. নতুন নিবন্ধনের webhook: booking.created
মূল website/subdomain-এ আবেদন জমা হলে configured Partner Webhook URL-এ POST যায়। Partner-origin submission default-এ echo হয় না। Admin-এর manual resend-এ booking.created আবার যেতে পারে।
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
Optional participant values null হতে পারে। Created event-এ payment fields, status, entryId, submissionId বা externalId বর্তমানে নেই। Existing event format বজায় রয়েছে। formSlug + bookingCode দিয়ে upsert করুন; শুধু phone-কে unique পরিচয় ধরবেন না।

## ১০. স্ট্যাটাস webhook, delivery ও SMS
Status বদলালে উভয় origin-এর রেকর্ডের জন্য Partner Webhook URL-এ event যায়। Header `X-ISWDRI-Event: booking.status_updated`।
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
প্রথমে secret যাচাই করুন, তারপর event আলাদা করে handle করুন। submissionId দিয়ে status update করুন; পুরোনো booking.created record হলে formSlug + bookingCode দিয়ে মিলিয়ে UUID যুক্ত করুন। Unknown record হলে minimal record রেখে পরবর্তী reconciliation করুন। Save শেষ হলে HTTP 2xx দিন।

### Delivery result ও recovery
- sent: partner endpoint HTTP 2xx দিয়েছে; এটি end-user SMS delivery status নয়।
- failed: network error বা non-2xx। মূল নিবন্ধনের status তবুও save থাকতে পারে।
- not_configured: webhook URL নেই অথবা unchanged status call-এ webhook চালানো হয়নি।
- skipped_inbound: partner-origin নতুন submission-এর create echo বন্ধ।

Status webhook request-এর timeout 12 seconds। Automatic retry queue নেই। Admin-এর existing resend বোতাম booking.created আবার পাঠায়, status_updated replay নয়। Status recovery-তে authenticated GET ব্যবহার করুন। Duplicate বা out-of-order notification-এর পরে GET করে বর্তমান state মিলিয়ে নিন।

### SMS আচরণ
Admin Booking SMS Settings-এ global switch ও pending/confirmed/cancelled toggle থাকে। নতুন submit-এ pending toggle অনুযায়ী SMS চেষ্টা হয়; status বদলালে সংশ্লিষ্ট toggle অনুযায়ী SMS চেষ্টা হয়। Confirmed template-এ {entry_id} একই canonical ID দেখায়। API response-এ SMS delivery report নেই; admin logs থেকে দেখুন। PingoLine token ও encryption key partner registration key নয় এবং এই integration-এর জন্য partner-কে দিতে হবে না।

## ১১. Error reference ও বাস্তবায়ন নির্দেশনা
Forms API সাধারণ error response:
```json
{"error":"Registration not found"}
```
- 200: GET form/status বা সফল status update।
- 201: নতুন submission সফল।
- 204: OPTIONS preflight।
- 400: slug missing, invalid JSON, ছোট নাম/phone, ভুল status, image format/size সমস্যা বা প্রয়োজনীয় payment reference নেই।
- 401: partner submit-এ configured key ভুল/নেই; protected status read/change-এ key configured নয় বা মেলে না।
- 403: নতুন submission-এর form inactive।
- 404: form নেই, submission নেই/অন্য form-এর, অথবা media ID নেই।
- 405: method বা route অনুমোদিত নয়।
- 409: positive seat limit পূর্ণ।
- 5xx: database, migration, bookingCode collision অথবা অন্য internal failure। Runtime-এর error body সবসময় উপরের JSON shape নাও হতে পারে; non-JSON response-ও handle করুন।

### ইন্টিগ্রেশন ধাপ
১. Form slug, Inbound API Key, webhook URL ও shared secret মিলিয়ে নিন।
২. GET configuration দিয়ে frontend-এর বর্তমান title, fields ও payment instruction দেখান।
৩. Partner backend দিয়ে submit করুন এবং response-এর UUID/code সংরক্ষণ করুন।
৪. Confirm action-এ shared status API call করে returned entryId save/display করুন।
৫. booking.created এবং booking.status_updated পৃথকভাবে receive করে mapping ও UI update করুন।
৬. Timeout/notification failure-এ GET status দিয়ে মিলিয়ে নিন। Secret/token log বা PDF-এ প্রকাশ করবেন না।

### সংস্করণ ও deployment
API v3-তে protected status GET/POST ও shared serial allocation যোগ হয়েছে; আগের configuration/submit/create webhook format রয়েছে। Database migration `drizzle/migrations/0009_shared_entry_serial.sql` counter seed, trigger এবং unique index যোগ করে। Existing duplicate historical IDs থাকলে migration ব্যর্থ হবে; আগে admin-reviewed reconciliation প্রয়োজন। Deployment-এর আগে migration প্রয়োগ করতে হবে।

এই PDF বর্তমান repository implementation অনুযায়ী লেখা। Public registration API-তে list/search/edit/delete বা externalId deduplication endpoint নেই। Partner developer এই নথি অনুযায়ী নিজের backend সংযোগ করার পর দুই সাইটের end-to-end acceptance যাচাই করতে হবে।
