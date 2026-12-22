import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import {
  bookingSubmissions,
  type BookingForm,
  type BookingSubmission,
} from "../../../drizzle/schema/bookings";

export const SITE_ORIGIN = "https://seminar.imamshahwaliullahbd.com";

function toAbsoluteUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) return `${SITE_ORIGIN}${url}`;
  return `${SITE_ORIGIN}/${url}`;
}

function parseLocationParts(address: string | null | undefined): {
  division: string | null;
  district: string | null;
  upazila: string | null;
  village: string | null;
} {
  if (!address) return { division: null, district: null, upazila: null, village: null };
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 4) {
    return {
      division: parts[parts.length - 1] ?? null,
      district: parts[parts.length - 2] ?? null,
      upazila: parts[parts.length - 3] ?? null,
      village: parts.slice(0, parts.length - 3).join(", ") || null,
    };
  }
  if (parts.length === 3) {
    return {
      division: null,
      district: parts[2] ?? null,
      upazila: parts[1] ?? null,
      village: parts[0] ?? null,
    };
  }
  if (parts.length === 2) {
    return {
      division: null,
      district: parts[1] ?? null,
      upazila: parts[0] ?? null,
      village: null,
    };
  }
  return { division: null, district: null, upazila: null, village: parts[0] ?? null };
}

/**
 * Builds the strictly sanitized outbound payload for partner websites.
 * IMPORTANT: Payment-related fields (feeAmount, paymentMethod, senderNumber, transactionId)
 * are INTENTIONALLY EXCLUDED and NEVER sent to external partner websites.
 */
export function buildSanitizedPartnerPayload(
  form: Pick<BookingForm, "slug" | "title" | "organizer">,
  submission: Pick<
    BookingSubmission,
    | "id"
    | "bookingCode"
    | "fullName"
    | "fatherName"
    | "phone"
    | "email"
    | "institution"
    | "previousInstitution"
    | "address"
    | "category"
    | "photoUrl"
    | "idType"
    | "idNumber"
    | "idCardUrl"
    | "notes"
    | "source"
    | "createdAt"
  >,
) {
  const loc = parseLocationParts(submission.address);
  return {
    event: "booking.created",
    source: "imamshahwaliullahbd",
    originSource: submission.source,
    formSlug: form.slug,
    formTitle: form.title,
    organizer: form.organizer ?? null,
    submissionId: submission.id,
    bookingCode: submission.bookingCode,
    participant: {
      fullName: submission.fullName,
      fatherName: submission.fatherName ?? null,
      phone: submission.phone,
      email: submission.email ?? null,
      institution: submission.institution ?? null,
      previousInstitution: submission.previousInstitution ?? null,
      address: submission.address ?? null,
      division: loc.division,
      district: loc.district,
      upazila: loc.upazila,
      village: loc.village,
      category: submission.category ?? null,
      idType: submission.idType ?? null,
      idNumber: submission.idNumber ?? null,
      photoUrl: toAbsoluteUrl(submission.photoUrl),
      idCardUrl: toAbsoluteUrl(submission.idCardUrl),
      notes: submission.notes ?? null,
    },
    createdAt:
      submission.createdAt instanceof Date
        ? submission.createdAt.toISOString()
        : new Date().toISOString(),
  };
}

export async function dispatchPartnerWebhook(
  db: DrizzleD1Database<Record<string, unknown>>,
  form: BookingForm,
  submission: BookingSubmission,
  options?: { force?: boolean },
): Promise<{ status: "sent" | "failed" | "not_configured" | "skipped_inbound"; error?: string }> {
  // Prevent infinite loop: do not echo back submissions that came from a partner site unless forced
  if (!options?.force && submission.source === "partner") {
    await db
      .update(bookingSubmissions)
      .set({ webhookStatus: "skipped_inbound", webhookError: null })
      .where(eq(bookingSubmissions.id, submission.id));
    return { status: "skipped_inbound" };
  }

  const webhookUrl = form.webhookUrl?.trim();
  if (!webhookUrl) {
    await db
      .update(bookingSubmissions)
      .set({ webhookStatus: "not_configured", webhookError: null })
      .where(eq(bookingSubmissions.id, submission.id));
    return { status: "not_configured" };
  }

  const payload = buildSanitizedPartnerPayload(form, submission);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-ISWDRI-Event": "booking.created",
    "X-ISWDRI-Source": "imamshahwaliullahbd",
  };
  if (form.webhookSecret?.trim()) {
    headers["X-Webhook-Secret"] = form.webhookSecret.trim();
    headers["Authorization"] = `Bearer ${form.webhookSecret.trim()}`;
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const errMsg = `HTTP ${res.status}: ${text.slice(0, 200)}`;
      await db
        .update(bookingSubmissions)
        .set({ webhookStatus: "failed", webhookError: errMsg })
        .where(eq(bookingSubmissions.id, submission.id));
      return { status: "failed", error: errMsg };
    }

    await db
      .update(bookingSubmissions)
      .set({ webhookStatus: "sent", webhookError: null })
      .where(eq(bookingSubmissions.id, submission.id));
    return { status: "sent" };
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : String(e);
    await db
      .update(bookingSubmissions)
      .set({ webhookStatus: "failed", webhookError: errMsg.slice(0, 250) })
      .where(eq(bookingSubmissions.id, submission.id));
    return { status: "failed", error: errMsg };
  }
}

/** Notify partner sites after the canonical site assigns or changes a registration status. */
export async function dispatchPartnerStatusWebhook(
  form: BookingForm,
  submission: Pick<
    BookingSubmission,
    "id" | "bookingCode" | "confirmedSerial" | "fullName" | "phone" | "source"
  >,
  status: "pending" | "confirmed" | "cancelled",
  options?: { confirmedBy?: "iswdri" | "partner"; smsSent?: boolean },
): Promise<{ status: "sent" | "failed" | "not_configured"; error?: string }> {
  const webhookUrl = form.webhookUrl?.trim();
  if (!webhookUrl) return { status: "not_configured" };
  const payload = {
    event: "booking.status_updated",
    source: "imamshahwaliullahbd",
    formSlug: form.slug,
    formTitle: form.title,
    submissionId: submission.id,
    bookingCode: submission.bookingCode,
    status,
    entryId: status === "confirmed" ? submission.confirmedSerial : null,
    confirmedSerial: submission.confirmedSerial ?? null,
    confirmedBy: options?.confirmedBy ?? "iswdri",
    smsSent: options?.smsSent ?? false,
    participant: { fullName: submission.fullName, phone: submission.phone },
    updatedAt: new Date().toISOString(),
  };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-ISWDRI-Event": "booking.status_updated",
    "X-ISWDRI-Source": "imamshahwaliullahbd",
  };
  if (form.webhookSecret?.trim()) {
    headers["X-Webhook-Secret"] = form.webhookSecret.trim();
    headers["Authorization"] = `Bearer ${form.webhookSecret.trim()}`;
  }
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return { status: "failed", error: `HTTP ${response.status}: ${detail.slice(0, 200)}` };
    }
    return { status: "sent" };
  } catch (error) {
    return {
      status: "failed",
      error: error instanceof Error ? error.message.slice(0, 250) : String(error),
    };
  }
}

/** Notify partner site when auditorium check-in (attendance) changes on ISWDRI. */
export async function dispatchPartnerAttendanceWebhook(
  form: BookingForm,
  submission: Pick<
    BookingSubmission,
    "id" | "bookingCode" | "confirmedSerial" | "attended" | "attendedAt" | "checkedInBy"
  >,
): Promise<{ status: "sent" | "failed" | "not_configured"; error?: string }> {
  const webhookUrl = form.webhookUrl?.trim();
  if (!webhookUrl) return { status: "not_configured" };
  const payload = {
    event: "booking.attendance_updated",
    source: "imamshahwaliullahbd",
    formSlug: form.slug,
    submissionId: submission.id,
    bookingCode: submission.bookingCode,
    entryId: submission.confirmedSerial ?? null,
    attended: Boolean(submission.attended),
    attendedAt:
      submission.attendedAt instanceof Date
        ? submission.attendedAt.toISOString()
        : null,
    checkedInBy: submission.checkedInBy ?? "iswdri",
    updatedAt: new Date().toISOString(),
  };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-ISWDRI-Event": "booking.attendance_updated",
    "X-ISWDRI-Source": "imamshahwaliullahbd",
  };
  if (form.webhookSecret?.trim()) {
    headers["X-Webhook-Secret"] = form.webhookSecret.trim();
    headers["Authorization"] = `Bearer ${form.webhookSecret.trim()}`;
  }
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return { status: "failed", error: `HTTP ${response.status}: ${detail.slice(0, 200)}` };
    }
    return { status: "sent" };
  } catch (error) {
    return {
      status: "failed",
      error: error instanceof Error ? error.message.slice(0, 250) : String(error),
    };
  }
}
