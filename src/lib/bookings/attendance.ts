import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { bookingSubmissions } from "../../../drizzle/schema/bookings";
import type { BookingForm } from "./types";
import { dispatchPartnerAttendanceWebhook } from "./sync";

export async function changeBookingAttendance(
  db: Db,
  form: BookingForm,
  id: string,
  attended: boolean,
  options?: { attendedAt?: string | null; checkedInBy?: "iswdri" | "partner" },
) {
  const checkedInBy = options?.checkedInBy ?? "iswdri";
  const [existing] = await db
    .select()
    .from(bookingSubmissions)
    .where(and(eq(bookingSubmissions.id, id), eq(bookingSubmissions.formId, form.id)))
    .limit(1);
  if (!existing) throw new Error("Registration not found");

  // Idempotent: same value again changes nothing and sends no webhook.
  if (Boolean(existing.attended) === attended) {
    return {
      success: true,
      submissionId: existing.id,
      bookingCode: existing.bookingCode,
      entryId: existing.status === "confirmed" ? existing.confirmedSerial : null,
      attended: Boolean(existing.attended),
      attendedAt: existing.attendedAt instanceof Date ? existing.attendedAt.toISOString() : null,
      checkedInBy: existing.checkedInBy ?? checkedInBy,
      partnerSync: "not_configured" as const,
    };
  }

  let parsedAt: Date | null = null;
  if (attended) {
    if (options?.attendedAt) {
      const d = new Date(options.attendedAt);
      parsedAt = Number.isNaN(d.getTime()) ? new Date() : d;
    } else {
      parsedAt = new Date();
    }
  }

  await db
    .update(bookingSubmissions)
    .set({
      attended,
      attendedAt: parsedAt,
      checkedInBy: attended ? checkedInBy : null,
    })
    .where(and(eq(bookingSubmissions.id, id), eq(bookingSubmissions.formId, form.id)));

  const updated = {
    ...existing,
    attended,
    attendedAt: parsedAt,
    checkedInBy: attended ? checkedInBy : checkedInBy,
  };

  // Do not echo a partner check-in back to the partner webhook.
  let partnerSync: "sent" | "failed" | "not_configured" = "not_configured";
  if (checkedInBy !== "partner") {
    const sync = await dispatchPartnerAttendanceWebhook(form, updated);
    partnerSync = sync.status;
  }

  return {
    success: true,
    submissionId: updated.id,
    bookingCode: updated.bookingCode,
    entryId: updated.status === "confirmed" ? updated.confirmedSerial : null,
    attended,
    attendedAt: parsedAt ? parsedAt.toISOString() : null,
    checkedInBy,
    partnerSync,
  };
}
