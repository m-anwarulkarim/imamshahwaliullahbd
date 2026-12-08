import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { bookingMedia } from "../../../drizzle/schema/bookings";

const MAX_BASE64_LENGTH = 900_000; // ~650KB binary max per uploaded image

/**
 * Accepts either an existing HTTP/relative URL or a data URL (data:image/...;base64,...).
 * If a data URL is passed, stores it in D1 `booking_media` and returns `/api/public/booking-media/{id}`.
 */
export async function persistBookingImage(
  db: DrizzleD1Database<Record<string, unknown>>,
  input: string | null | undefined,
  origin?: string
): Promise<string | null> {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }

  const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) {
    throw new Error("সঠিক ইমেজ ফরম্যাট (JPG, PNG, বা WebP) নির্বাচন করুন।");
  }

  const contentType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, "");

  if (base64.length > MAX_BASE64_LENGTH) {
    throw new Error("ইমেজের সাইজ অনেক বড়। অনুগ্রহ করে ছোট ইমেজ দিন।");
  }

  const id = crypto.randomUUID();
  await db.insert(bookingMedia).values({
    id,
    contentType,
    dataBase64: base64,
    createdAt: new Date(),
  });

  const path = `/api/public/booking-media/${id}`;
  return origin ? `${origin}${path}` : path;
}

export async function getBookingMediaById(
  db: DrizzleD1Database<Record<string, unknown>>,
  id: string
) {
  const [row] = await db
    .select()
    .from(bookingMedia)
    .where(eq(bookingMedia.id, id))
    .limit(1);
  return row ?? null;
}
