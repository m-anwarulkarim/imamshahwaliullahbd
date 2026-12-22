import { and, eq, ne, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "../../../drizzle/schema";
import { bookingForms, bookingSubmissions } from "../../../drizzle/schema/bookings";
import { parseEligibility } from "./types";
import { getBookingMediaById, persistBookingImage } from "./media";
import { generateNextSerialCode } from "./public";
import { dispatchPartnerWebhook } from "./sync";
import { sendStatusSms } from "./sms";
import { changeBookingStatus } from "./status";
import { changeBookingAttendance } from "./attendance";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-API-Key, Authorization, X-Source",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function handleBookingMediaRequest(
  request: Request,
  d1: D1Database,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const id = url.pathname.replace("/api/public/booking-media/", "").split("/")[0]?.split("?")[0];
  if (!id) return new Response("Not found", { status: 404 });

  const db = drizzle(d1, { schema });
  const media = await getBookingMediaById(db as never, id);
  if (!media) return new Response("Not found", { status: 404 });

  const bytes = base64ToUint8Array(media.dataBase64);
  return new Response(bytes as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": media.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      ...CORS_HEADERS,
    },
  });
}

export async function handlePublicFormsApiRequest(
  request: Request,
  d1: D1Database,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const subpath = url.pathname.replace(/^\/api\/public\/forms\/?/, "");
  const parts = subpath.split("/").filter(Boolean);
  const slug = parts[0];
  const action = parts[1]; // undefined or "submit"

  if (!slug) {
    return jsonResponse({ error: "Form slug is required" }, 400);
  }

  const db = drizzle(d1, { schema });
  const [form] = await db.select().from(bookingForms).where(eq(bookingForms.slug, slug)).limit(1);

  if (!form) {
    return jsonResponse({ error: "Form not found" }, 404);
  }

  // Partner status operations are server-to-server and always require a configured key.
  if (action === "submissions" && parts[2]) {
    const key =
      request.headers.get("x-api-key")?.trim() ||
      request.headers
        .get("authorization")
        ?.replace(/^Bearer\s+/i, "")
        .trim();
    if (!form.inboundApiKey?.trim() || key !== form.inboundApiKey.trim())
      return jsonResponse({ error: "Invalid API key" }, 401);
    const id = parts[2];
    const [row] = await db
      .select()
      .from(bookingSubmissions)
      .where(and(eq(bookingSubmissions.id, id), eq(bookingSubmissions.formId, form.id)))
      .limit(1);
    if (!row) return jsonResponse({ error: "Registration not found" }, 404);
    if (request.method === "GET" && parts.length === 3)
      return jsonResponse({
        submissionId: row.id,
        bookingCode: row.bookingCode,
        status: row.status,
        entryId: row.status === "confirmed" ? row.confirmedSerial : null,
        attended: Boolean(row.attended),
        attendedAt: row.attendedAt instanceof Date ? row.attendedAt.toISOString() : null,
      });
    if (request.method === "POST" && parts[3] === "status" && parts.length === 4) {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: "Invalid JSON" }, 400);
      }
      const status = body?.["status"];
      if (status !== "confirmed" && status !== "pending" && status !== "cancelled")
        return jsonResponse({ error: "Invalid status" }, 400);
      return jsonResponse(await changeBookingStatus(db, form, id, status, undefined, { actor: "partner" }));
    }
    if (request.method === "POST" && parts[3] === "attendance" && parts.length === 4) {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: "Invalid JSON" }, 400);
      }
      const attended = body?.["attended"];
      if (typeof attended !== "boolean")
        return jsonResponse({ error: "attended must be a boolean" }, 400);
      const attendedAt = typeof body?.["attendedAt"] === "string" ? body["attendedAt"] : null;
      return jsonResponse(
        await changeBookingAttendance(db, form, id, attended, {
          attendedAt,
          checkedInBy: "partner",
        }),
      );
    }
    return jsonResponse({ error: "Method or route not allowed" }, 405);
  }

  // GET /api/public/forms/:slug — fetch form configuration for external subdomain/frontend
  if (request.method === "GET" && !action) {
    const [cnt] = await db
      .select({ count: sql<number>`count(*)` })
      .from(bookingSubmissions)
      .where(
        and(eq(bookingSubmissions.formId, form.id), ne(bookingSubmissions.status, "cancelled")),
      );

    return jsonResponse({
      id: form.id,
      slug: form.slug,
      title: form.title,
      theme: form.theme,
      organizer: form.organizer,
      description: form.description,
      eventDate: form.eventDate,
      location: form.location,
      eligibility: parseEligibility(form.eligibilityJson),
      feeAmount: form.feeAmount,
      paymentMethod: form.paymentMethod,
      paymentNumber: form.paymentNumber,
      paymentInstructions: form.paymentInstructions,
      requirePaymentProof: form.requirePaymentProof,
      fields: {
        showFatherName: form.showFatherName,
        showInstitution: form.showInstitution,
        showEmail: form.showEmail,
        showAddress: form.showAddress,
        showPhoto: form.showPhoto,
        showIdCard: form.showIdCard,
      },
      seatLimit: form.seatLimit,
      submissionCount: Number(cnt?.count ?? 0),
      isActive: form.isActive,
    });
  }

  // POST /api/public/forms/:slug/submit — accept submission from separate subdomain OR partner website
  if (request.method === "POST" && action === "submit") {
    if (!form.isActive) {
      return jsonResponse({ error: "এই ফর্মের নিবন্ধন বর্তমানে বন্ধ রয়েছে।" }, 403);
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    // Support both flat JSON and nested { participant: { ... } } partner payloads
    const p =
      body["participant"] && typeof body["participant"] === "object"
        ? (body["participant"] as Record<string, unknown>)
        : body;

    const rawSource = String(request.headers.get("x-source") ?? body["source"] ?? "subdomain")
      .trim()
      .toLowerCase();
    const source =
      rawSource === "partner" || rawSource === "external"
        ? "partner"
        : rawSource === "website"
          ? "website"
          : "subdomain";

    // Optional API Key verification when partner site sends data and form has an inboundApiKey configured
    const providedKey =
      request.headers.get("x-api-key")?.trim() ||
      request.headers
        .get("authorization")
        ?.replace(/^Bearer\s+/i, "")
        .trim() ||
      "";
    if (source === "partner" && form.inboundApiKey?.trim()) {
      if (providedKey !== form.inboundApiKey.trim()) {
        return jsonResponse({ error: "Invalid or missing X-API-Key" }, 401);
      }
    }

    const fullName = String(p["fullName"] ?? p["full_name"] ?? p["name"] ?? "").trim();
    const fatherName = String(p["fatherName"] ?? p["father_name"] ?? "").trim();
    const phone = String(p["phone"] ?? p["mobile"] ?? "").trim();
    const email = String(p["email"] ?? "").trim();
    const institution = String(p["institution"] ?? "").trim();
    const previousInstitution = String(
      p["previousInstitution"] ?? p["previous_institution"] ?? p["previousMadrasa"] ?? "",
    ).trim();
    const division = String(p["division"] ?? "").trim();
    const district = String(p["district"] ?? "").trim();
    const upazila = String(p["upazila"] ?? p["thana"] ?? "").trim();
    const village = String(p["village"] ?? "").trim();
    const rawAddress = String(p["address"] ?? "").trim();
    const address = rawAddress || [village, upazila, district, division].filter(Boolean).join(", ");
    const category = String(p["category"] ?? "").trim();
    const notes = String(p["notes"] ?? body["notes"] ?? "").trim();
    const rawIdType = String(p["idType"] ?? p["id_type"] ?? "")
      .trim()
      .toLowerCase();
    const idType =
      rawIdType === "nid" || rawIdType === "voter_id"
        ? "nid"
        : rawIdType === "student_id" || rawIdType === "student"
          ? "student_id"
          : "";
    const idNumber = String(p["idNumber"] ?? p["id_number"] ?? "").trim();
    const senderNumber = String(body["senderNumber"] ?? body["sender_number"] ?? "").trim();
    const transactionId = String(
      body["transactionId"] ?? body["transaction_id"] ?? body["trxId"] ?? "",
    ).trim();
    const externalId = String(
      body["externalId"] ?? body["external_id"] ?? body["bookingCode"] ?? "",
    ).trim();

    if (fullName.length < 2) {
      return jsonResponse({ error: "নাম কমপক্ষে ২ অক্ষরের হতে হবে।" }, 400);
    }
    if (phone.length < 6) {
      return jsonResponse({ error: "সঠিক মোবাইল নাম্বার দিন।" }, 400);
    }

    // Check seat limit
    if (form.seatLimit && form.seatLimit > 0) {
      const [cnt] = await db
        .select({ count: sql<number>`count(*)` })
        .from(bookingSubmissions)
        .where(
          and(eq(bookingSubmissions.formId, form.id), ne(bookingSubmissions.status, "cancelled")),
        );
      if (Number(cnt?.count ?? 0) >= form.seatLimit) {
        return jsonResponse({ error: "দুঃখিত, নির্ধারিত আসন সংখ্যা পূর্ণ হয়ে গেছে।" }, 409);
      }
    }

    // For non-partner (subdomain) submissions, enforce payment proof if required
    if (source !== "partner" && form.feeAmount > 0 && form.requirePaymentProof) {
      if (!senderNumber && !transactionId) {
        return jsonResponse(
          { error: "পেমেন্ট নিশ্চিত করতে বিকাশ সেন্ডার নাম্বার বা TrxID প্রদান করুন।" },
          400,
        );
      }
    }

    // Persist optional photo and ID card images
    const rawPhoto = String(p["photoDataUrl"] ?? p["photoUrl"] ?? p["photo_url"] ?? "").trim();
    const rawIdCard = String(p["idCardDataUrl"] ?? p["idCardUrl"] ?? p["id_card_url"] ?? "").trim();

    let photoUrl: string | null = null;
    let idCardUrl: string | null = null;
    try {
      photoUrl = await persistBookingImage(db as never, rawPhoto);
      idCardUrl = await persistBookingImage(db as never, rawIdCard);
    } catch (imgErr) {
      return jsonResponse(
        { error: imgErr instanceof Error ? imgErr.message : "ইমেজ আপলোড ব্যর্থ হয়েছে।" },
        400,
      );
    }

    const id = crypto.randomUUID();
    const bookingCode = await generateNextSerialCode(db as never);
    const createdAt = new Date();

    const newRow = {
      id,
      formId: form.id,
      bookingCode,
      fullName,
      fatherName: fatherName || null,
      phone,
      email: email || null,
      institution: institution || null,
      previousInstitution: previousInstitution || null,
      address: address || null,
      category: category || null,
      photoUrl,
      idType: idType || null,
      idNumber: idNumber || null,
      idCardUrl,
      notes: notes || null,
      feeAmount: source === "partner" ? 0 : form.feeAmount,
      paymentMethod:
        source === "partner"
          ? "Partner Site"
          : form.feeAmount > 0
            ? (form.paymentMethod ?? "bKash")
            : "Free",
      senderNumber: source === "partner" ? null : senderNumber || null,
      transactionId: source === "partner" ? null : transactionId || null,
      source,
      externalId: externalId || null,
      webhookStatus: source === "partner" ? "skipped_inbound" : "not_configured",
      webhookError: null,
      status: "pending",
      adminNotes: null,
      createdAt,
    };

    await db.insert(bookingSubmissions).values(newRow);
    try {
      await sendStatusSms(id, "pending");
    } catch (error) {
      console.error("Pending booking SMS failed", error);
    }

    // Outbound sync to partner website (WITHOUT payment info!) if not already from partner
    let webhookStatus = newRow.webhookStatus;
    if (source !== "partner" && form.webhookUrl?.trim()) {
      const syncRes = await dispatchPartnerWebhook(db as never, form, newRow);
      webhookStatus = syncRes.status;
    }

    return jsonResponse(
      {
        success: true,
        submissionId: id,
        bookingCode,
        formTitle: form.title,
        source,
        webhookStatus,
      },
      201,
    );
  }

  return jsonResponse({ error: "Method or route not allowed" }, 405);
}
