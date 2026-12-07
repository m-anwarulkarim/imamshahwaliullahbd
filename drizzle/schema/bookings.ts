import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const bookingForms = sqliteTable("booking_forms", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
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
  requirePaymentProof: integer("require_payment_proof", { mode: "boolean" }).default(true).notNull(),
  showFatherName: integer("show_father_name", { mode: "boolean" }).default(true).notNull(),
  showInstitution: integer("show_institution", { mode: "boolean" }).default(true).notNull(),
  showEmail: integer("show_email", { mode: "boolean" }).default(false).notNull(),
  showAddress: integer("show_address", { mode: "boolean" }).default(false).notNull(),
  seatLimit: integer("seat_limit"),
  isActive: integer("is_active", { mode: "boolean" }).default(true).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
});

export const bookingSubmissions = sqliteTable("booking_submissions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  formId: text("form_id")
    .notNull()
    .references(() => bookingForms.id, { onDelete: "cascade" }),
  bookingCode: text("booking_code").notNull().unique(),
  fullName: text("full_name").notNull(),
  fatherName: text("father_name"),
  phone: text("phone").notNull(),
  email: text("email"),
  institution: text("institution"),
  address: text("address"),
  category: text("category"),
  notes: text("notes"),
  feeAmount: real("fee_amount").default(0).notNull(),
  paymentMethod: text("payment_method"),
  senderNumber: text("sender_number"),
  transactionId: text("transaction_id"),
  status: text("status").default("pending").notNull(),
  adminNotes: text("admin_notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()).notNull(),
});

export type BookingForm = typeof bookingForms.$inferSelect;
export type NewBookingForm = typeof bookingForms.$inferInsert;
export type BookingSubmission = typeof bookingSubmissions.$inferSelect;
export type NewBookingSubmission = typeof bookingSubmissions.$inferInsert;
