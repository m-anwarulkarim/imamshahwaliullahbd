import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const bookingForms = sqliteTable("booking_forms", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  theme: text("theme"),
  organizer: text("organizer"),
  description: text("description"),
  eventDate: text("event_date"),
  location: text("location"),
  eligibilityJson: text("eligibility_json"),
  feeAmount: real("fee_amount").default(0).notNull(),
  paymentMethod: text("payment_method").default("bKash"),
  paymentNumber: text("payment_number"),
  paymentInstructions: text("payment_instructions"),
  requirePaymentProof: integer("require_payment_proof", { mode: "boolean" })
    .default(true)
    .notNull(),
  showFatherName: integer("show_father_name", { mode: "boolean" }).default(true).notNull(),
  showInstitution: integer("show_institution", { mode: "boolean" }).default(true).notNull(),
  showEmail: integer("show_email", { mode: "boolean" }).default(false).notNull(),
  showAddress: integer("show_address", { mode: "boolean" }).default(false).notNull(),
  showPhoto: integer("show_photo", { mode: "boolean" }).default(true).notNull(),
  showIdCard: integer("show_id_card", { mode: "boolean" }).default(true).notNull(),
  webhookUrl: text("webhook_url"),
  webhookSecret: text("webhook_secret"),
  inboundApiKey: text("inbound_api_key"),
  seatLimit: integer("seat_limit"),
  isActive: integer("is_active", { mode: "boolean" }).default(true).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bookingSubmissions = sqliteTable("booking_submissions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  formId: text("form_id")
    .notNull()
    .references(() => bookingForms.id, { onDelete: "cascade" }),
  bookingCode: text("booking_code").notNull().unique(),
  confirmedSerial: text("confirmed_serial"),
  fullName: text("full_name").notNull(),
  fatherName: text("father_name"),
  phone: text("phone").notNull(),
  email: text("email"),
  institution: text("institution"),
  previousInstitution: text("previous_institution"),
  address: text("address"),
  category: text("category"),
  photoUrl: text("photo_url"),
  idType: text("id_type"),
  idNumber: text("id_number"),
  idCardUrl: text("id_card_url"),
  notes: text("notes"),
  feeAmount: real("fee_amount").default(0).notNull(),
  paymentMethod: text("payment_method"),
  senderNumber: text("sender_number"),
  transactionId: text("transaction_id"),
  source: text("source").default("website").notNull(),
  externalId: text("external_id"),
  webhookStatus: text("webhook_status").default("not_configured").notNull(),
  webhookError: text("webhook_error"),
  status: text("status").default("pending").notNull(),
  attended: integer("attended", { mode: "boolean" }).default(false).notNull(),
  attendedAt: integer("attended_at", { mode: "timestamp" }),
  checkedInBy: text("checked_in_by"),
  adminNotes: text("admin_notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bookingMedia = sqliteTable("booking_media", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  contentType: text("content_type").notNull(),
  dataBase64: text("data_base64").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bookingSmsSettings = sqliteTable("booking_sms_settings", {
  id: integer("id").primaryKey(),
  enabled: integer("enabled", { mode: "boolean" }).default(false).notNull(),
  tokenCiphertext: text("token_ciphertext"),
  provider: text("provider").$type<"pingoline" | "haqplus">().default("pingoline").notNull(),
  haqplusKeyCiphertext: text("haqplus_key_ciphertext"),
  onPending: integer("on_pending", { mode: "boolean" }).default(false).notNull(),
  onConfirmed: integer("on_confirmed", { mode: "boolean" }).default(true).notNull(),
  onCancelled: integer("on_cancelled", { mode: "boolean" }).default(false).notNull(),
  pendingTemplate: text("pending_template").notNull(),
  confirmedTemplate: text("confirmed_template").notNull(),
  cancelledTemplate: text("cancelled_template").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bookingSmsLogs = sqliteTable("booking_sms_logs", {
  id: text("id").primaryKey(),
  bookingId: text("booking_id"),
  phone: text("phone").notNull(),
  message: text("message").notNull(),
  event: text("event").notNull(),
  status: text("status").notNull(),
  providerResponse: text("provider_response"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bookingSmsCampaignBatches = sqliteTable("booking_sms_campaign_batches", {
  id: text("id").primaryKey(),
  fingerprint: text("fingerprint").notNull(),
  messageHash: text("message_hash").notNull(),
  status: text("status").notNull(),
  requestId: text("request_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export type BookingForm = typeof bookingForms.$inferSelect;
export type NewBookingForm = typeof bookingForms.$inferInsert;
export type BookingSubmission = typeof bookingSubmissions.$inferSelect;
export type NewBookingSubmission = typeof bookingSubmissions.$inferInsert;
export type BookingMedia = typeof bookingMedia.$inferSelect;
