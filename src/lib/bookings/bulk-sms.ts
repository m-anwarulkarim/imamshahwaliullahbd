import { and, asc, eq, inArray, lt } from "drizzle-orm";
import { getDb } from "../db/client";
import { bookingSubmissions, bookingSmsLogs } from "../../../drizzle/schema/bookings";

export type BulkSmsAudienceFilter = {
  formId: string;
  status: "all" | "pending" | "confirmed" | "cancelled";
  source: "all" | "website" | "partner" | "subdomain";
  excludeBulkBefore?: number | undefined;
};

export function normalizeBulkSmsPhone(raw: string): string | null {
  const bengaliDigits = "০১২৩৪৫৬৭৮৯";
  const digits = raw
    .replace(/[০-৯]/g, (digit) => String(bengaliDigits.indexOf(digit)))
    .replace(/[\s()-]/g, "");
  const local = digits.startsWith("+880")
    ? `0${digits.slice(4)}`
    : digits.startsWith("880")
      ? `0${digits.slice(3)}`
      : digits;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}

export function selectUniqueBulkSmsRecipients(rows: { id: string; phone: string }[]) {
  const recipients = new Map<string, string>();
  let invalidPhones = 0;
  for (const row of rows) {
    const phone = normalizeBulkSmsPhone(row.phone);
    if (!phone) {
      invalidPhones++;
      continue;
    }
    if (!recipients.has(phone)) recipients.set(phone, row.id);
  }
  return {
    recipients: [...recipients]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([phone, bookingId]) => ({ phone, bookingId })),
    invalidPhones,
    duplicatePhones: rows.length - invalidPhones - recipients.size,
  };
}

export async function getBookingBulkSmsAudience(filter: BulkSmsAudienceFilter) {
  const rows = await getDb()
    .select({ id: bookingSubmissions.id, phone: bookingSubmissions.phone })
    .from(bookingSubmissions)
    .where(
      and(
        filter.formId === "all" ? undefined : eq(bookingSubmissions.formId, filter.formId),
        filter.status === "all" ? undefined : eq(bookingSubmissions.status, filter.status),
        filter.source === "all" ? undefined : eq(bookingSubmissions.source, filter.source),
      ),
    )
    .orderBy(asc(bookingSubmissions.createdAt), asc(bookingSubmissions.id));

  const selected = selectUniqueBulkSmsRecipients(rows);
  const { invalidPhones, duplicatePhones } = selected;
  const prior = filter.excludeBulkBefore ? await getDb().select({ phone: bookingSmsLogs.phone }).from(bookingSmsLogs).where(and(eq(bookingSmsLogs.event, "bulk"), lt(bookingSmsLogs.createdAt, new Date(filter.excludeBulkBefore * 1000)), inArray(bookingSmsLogs.status, ["queued", "accepted", "success", "uncertain", "partial_unknown", "unknown_refunded"]))) : [];
  const excluded = new Set(prior.map((row) => normalizeBulkSmsPhone(row.phone)).filter(Boolean));
  const recipients = selected.recipients.filter((recipient) => !excluded.has(recipient.phone));
  const phones = recipients.map((recipient) => recipient.phone);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(phones.join("\n")));
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return {
    totalBookings: rows.length,
    previouslySubmitted: selected.recipients.length - recipients.length,
    recipientCount: recipients.length,
    duplicatePhones,
    invalidPhones,
    fingerprint,
    recipients,
  };
}
