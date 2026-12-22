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
  options?: { actor?: "iswdri" | "partner" },
) {
  const actor = options?.actor ?? "iswdri";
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
  let smsSent = false;
  if (changed.length) {
    // Only the site that triggers the confirmation sends the SMS to avoid duplicates.
    if (actor === "iswdri") {
      try {
        smsSent = await sendStatusSms(id, status);
      } catch (error) {
        console.error("Status SMS failed", error);
      }
    }
    const sync = await dispatchPartnerStatusWebhook(form, row, status, {
      confirmedBy: actor,
      smsSent,
    });
    partnerSync = sync.status;
    await db
      .update(bookingSubmissions)
      .set({ webhookStatus: sync.status, webhookError: sync.error ?? null })
      .where(eq(bookingSubmissions.id, id));
  }
  return {
    success: true,
    submissionId: row.id,
    bookingCode: row.bookingCode,
    status: row.status,
    entryId: row.status === "confirmed" ? row.confirmedSerial : null,
    confirmedSerial: row.confirmedSerial,
    confirmedBy: actor,
    smsSent,
    partnerSync,
  };
}
