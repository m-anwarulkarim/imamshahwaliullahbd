import type { BookingForm, BookingSubmission } from "../../../drizzle/schema/bookings";

export type { BookingForm, BookingSubmission };

export type BookingStatus = "pending" | "confirmed" | "cancelled";

export interface PublicBookingForm extends BookingForm {
  submissionCount: number;
}

export interface AdminBookingFormRow extends BookingForm {
  totalSubmissions: number;
  pendingSubmissions: number;
  confirmedSubmissions: number;
}

export interface AdminBookingSubmissionRow extends BookingSubmission {
  formTitle: string;
  formSlug: string;
}

export function parseEligibility(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {
    // Fallback: newline-separated text
    return json
      .split(/\r?\n/)
      .map((line) => line.replace(/^[০-৯0-9]+[.)।\-\s]+/, "").trim())
      .filter(Boolean);
  }
  return [];
}

export function serializeEligibility(input: string | string[] | null | undefined): string {
  if (!input) return "[]";
  if (Array.isArray(input)) {
    return JSON.stringify(input.map((s) => s.trim()).filter(Boolean));
  }
  const items = input
    .split(/\r?\n/)
    .map((line) => line.replace(/^[০-৯0-9]+[.)।\-\s]+/, "").trim())
    .filter(Boolean);
  return JSON.stringify(items);
}

export function formatBookingCode(): string {
  const year = new Date().getFullYear().toString().slice(-2);
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let rand = "";
  for (let i = 0; i < 5; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ISW-${year}-${rand}`;
}

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
