import { and, eq, ne } from "drizzle-orm";
import type { Db } from "../db/client";
import { bookingSubmissions } from "../../../drizzle/schema/bookings";
import type { BookingForm } from "./types";
import { dispatchPartnerStatusWebhook } from "./sync";
import { sendStatusSms } from "./sms";

export async function changeBookingStatus(
  db: Db,
  form: BookingForm,
  id: string,
  status: "pending" | "confirmed" | "cancelled",
  adminNotes?: string | null,
) {
  const changed = await db
    .update(bookingSubmissions)
    .set({ status, ...(adminNotes !== undefined ? { adminNotes } : {}) })
    .where(
      and(
        eq(bookingSubmissions.id, id),
        eq(bookingSubmissions.formId, form.id),
        ne(bookingSubmissions.status, status),
      ),
    )
    .returning({ id: bookingSubmissions.id });
  const [row] = await db
    .select()
    .from(bookingSubmissions)
    .where(and(eq(bookingSubmissions.id, id), eq(bookingSubmissions.formId, form.id)))
    .limit(1);
  if (!row) throw new Error("Registration not found");
  if (!changed.length && adminNotes !== undefined) {
    await db.update(bookingSubmissions).set({ adminNotes }).where(eq(bookingSubmissions.id, id));
  }
  if (status === "confirmed" && !row.confirmedSerial)
    throw new Error("Entry serial migration is required");
  let partnerSync: "sent" | "failed" | "not_configured" = "not_configured";
  if (changed.length) {
    const sync = await dispatchPartnerStatusWebhook(form, row, status);
    partnerSync = sync.status;
    await db
      .update(bookingSubmissions)
      .set({ webhookStatus: sync.status, webhookError: sync.error ?? null })
      .where(eq(bookingSubmissions.id, id));
    try {
      await sendStatusSms(id, status);
    } catch (error) {
      console.error("Status SMS failed", error);
    }
  }
  return {
    success: true,
    submissionId: row.id,
    bookingCode: row.bookingCode,
    status: row.status,
    entryId: row.status === "confirmed" ? row.confirmedSerial : null,
    confirmedSerial: row.confirmedSerial,
    partnerSync,
  };
}
