import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/lib/auth/middleware";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client";
import { verifyAdmin } from "../db/access";
import { bookingForms, bookingSmsCampaignBatches, bookingSmsLogs, bookingSubmissions } from "../../../drizzle/schema/bookings";
import {
  normalizeSlug,
  serializeEligibility,
  type AdminBookingFormRow,
  type AdminBookingSubmissionRow,
} from "./types";
import { dispatchPartnerWebhook } from "./sync";
import { changeBookingStatus } from "./status";
import { changeBookingAttendance } from "./attendance";
import { generateNextSerialCode } from "./public";
import {
  checkSmsBalance,
  getSmsSettings,
  listSmsLogs,
  saveSmsSettings,
  sendBookingSms,
  sendBookingBulkSmsBatch,
  sendHaqPlusBulkSms,
  getHaqPlusBulkResult,
  sendStatusSms,
} from "./sms";
import { getBookingBulkSmsAudience } from "./bulk-sms";

const formPayloadSchema = z.object({
  title: z.string().trim().min(2, "শিরোনাম আবশ্যক").max(260),
  slug: z.string().trim().min(2, "URL স্লাগ আবশ্যক").max(120),
  theme: z.string().trim().max(500).optional().nullable(),
  organizer: z.string().trim().max(260).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  eventDate: z.string().trim().max(120).optional().nullable(),
  location: z.string().trim().max(240).optional().nullable(),
  eligibilityText: z.string().max(4000).optional().nullable(),
  feeAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.string().trim().max(80).optional().nullable(),
  paymentNumber: z.string().trim().max(60).optional().nullable(),
  paymentInstructions: z.string().trim().max(1000).optional().nullable(),
  requirePaymentProof: z.boolean().default(true),
  showFatherName: z.boolean().default(true),
  showInstitution: z.boolean().default(true),
  showEmail: z.boolean().default(false),
  showAddress: z.boolean().default(false),
  showPhoto: z.boolean().default(true),
  showIdCard: z.boolean().default(true),
  webhookUrl: z.string().trim().max(500).optional().nullable(),
  webhookSecret: z.string().trim().max(200).optional().nullable(),
  inboundApiKey: z.string().trim().max(200).optional().nullable(),
  seatLimit: z.union([z.coerce.number().int().positive(), z.null(), z.literal("")]).optional(),
  isActive: z.boolean().default(true),
});

export const adminListBookingForms = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<AdminBookingFormRow[]> => {
    await verifyAdmin(context.userId);
    const db = getDb();

    const forms = await db
      .select()
      .from(bookingForms)
      .orderBy(desc(bookingForms.createdAt), desc(bookingForms.id));

    const stats = await db
      .select({
        formId: bookingSubmissions.formId,
        total: sql<number>`count(*)`,
        pending: sql<number>`sum(case when ${bookingSubmissions.status} = 'pending' then 1 else 0 end)`,
        confirmed: sql<number>`sum(case when ${bookingSubmissions.status} = 'confirmed' then 1 else 0 end)`,
      })
      .from(bookingSubmissions)
      .groupBy(bookingSubmissions.formId);

    const map = new Map(
      stats.map((s) => [
        s.formId,
        {
          total: Number(s.total ?? 0),
          pending: Number(s.pending ?? 0),
          confirmed: Number(s.confirmed ?? 0),
        },
      ]),
    );

    return forms.map((f) => {
      const s = map.get(f.id);
      return {
        ...f,
        totalSubmissions: s?.total ?? 0,
        pendingSubmissions: s?.pending ?? 0,
        confirmedSubmissions: s?.confirmed ?? 0,
      };
    });
  });

export const adminCreateBookingForm = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => formPayloadSchema.parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    const slug = normalizeSlug(data.slug);
    if (!slug) throw new Error("সঠিক ইংরেজি URL স্লাগ দিন (যেমন: seminar-2026)");

    const [existing] = await db
      .select({ id: bookingForms.id })
      .from(bookingForms)
      .where(eq(bookingForms.slug, slug))
      .limit(1);
    if (existing) {
      throw new Error("এই URL স্লাগটি ইতিমধ্যে ব্যবহৃত হয়েছে। অন্য একটি স্লাগ দিন।");
    }

    const now = new Date();
    const id = crypto.randomUUID();

    await db.insert(bookingForms).values({
      id,
      slug,
      title: data.title,
      theme: data.theme || null,
      organizer: data.organizer || null,
      description: data.description || null,
      eventDate: data.eventDate || null,
      location: data.location || null,
      eligibilityJson: serializeEligibility(data.eligibilityText),
      feeAmount: data.feeAmount,
      paymentMethod: data.paymentMethod || "বিকাশ (bKash)",
      paymentNumber: data.paymentNumber || null,
      paymentInstructions: data.paymentInstructions || null,
      requirePaymentProof: data.requirePaymentProof,
      showFatherName: data.showFatherName,
      showInstitution: data.showInstitution,
      showEmail: data.showEmail,
      showAddress: data.showAddress,
      showPhoto: data.showPhoto,
      showIdCard: data.showIdCard,
      webhookUrl: data.webhookUrl || null,
      webhookSecret: data.webhookSecret || null,
      inboundApiKey: data.inboundApiKey || null,
      seatLimit: typeof data.seatLimit === "number" ? data.seatLimit : null,
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now,
    });

    return { success: true, id, slug };
  });

export const adminUpdateBookingForm = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    formPayloadSchema.extend({ id: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    const slug = normalizeSlug(data.slug);
    if (!slug) throw new Error("সঠিক ইংরেজি URL স্লাগ দিন।");

    await db
      .update(bookingForms)
      .set({
        slug,
        title: data.title,
        theme: data.theme || null,
        organizer: data.organizer || null,
        description: data.description || null,
        eventDate: data.eventDate || null,
        location: data.location || null,
        eligibilityJson: serializeEligibility(data.eligibilityText),
        feeAmount: data.feeAmount,
        paymentMethod: data.paymentMethod || "বিকাশ (bKash)",
        paymentNumber: data.paymentNumber || null,
        paymentInstructions: data.paymentInstructions || null,
        requirePaymentProof: data.requirePaymentProof,
        showFatherName: data.showFatherName,
        showInstitution: data.showInstitution,
        showEmail: data.showEmail,
        showAddress: data.showAddress,
        showPhoto: data.showPhoto,
        showIdCard: data.showIdCard,
        webhookUrl: data.webhookUrl || null,
        webhookSecret: data.webhookSecret || null,
        inboundApiKey: data.inboundApiKey || null,
        seatLimit: typeof data.seatLimit === "number" ? data.seatLimit : null,
        isActive: data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(bookingForms.id, data.id));

    return { success: true };
  });

export const adminToggleBookingFormActive = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().min(1), isActive: z.boolean() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    await db
      .update(bookingForms)
      .set({ isActive: data.isActive, updatedAt: new Date() })
      .where(eq(bookingForms.id, data.id));
    return { success: true };
  });

export const adminDeleteBookingForm = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().min(1) }).parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    await db.delete(bookingForms).where(eq(bookingForms.id, data.id));
    return { success: true };
  });

export const adminListBookingSubmissions = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<AdminBookingSubmissionRow[]> => {
    await verifyAdmin(context.userId);
    const db = getDb();

    const rows = await db
      .select({
        id: bookingSubmissions.id,
        formId: bookingSubmissions.formId,
        bookingCode: bookingSubmissions.bookingCode,
        confirmedSerial: bookingSubmissions.confirmedSerial,
        status: bookingSubmissions.status,
        attended: bookingSubmissions.attended,
        attendedAt: bookingSubmissions.attendedAt,
        checkedInBy: bookingSubmissions.checkedInBy,
        fullName: bookingSubmissions.fullName,
        fatherName: bookingSubmissions.fatherName,
        phone: bookingSubmissions.phone,
        email: bookingSubmissions.email,
        institution: bookingSubmissions.institution,
        previousInstitution: bookingSubmissions.previousInstitution,
        address: bookingSubmissions.address,
        category: bookingSubmissions.category,
        photoUrl: bookingSubmissions.photoUrl,
        idType: bookingSubmissions.idType,
        idNumber: bookingSubmissions.idNumber,
        idCardUrl: bookingSubmissions.idCardUrl,
        notes: bookingSubmissions.notes,
        feeAmount: bookingSubmissions.feeAmount,
        paymentMethod: bookingSubmissions.paymentMethod,
        senderNumber: bookingSubmissions.senderNumber,
        transactionId: bookingSubmissions.transactionId,
        source: bookingSubmissions.source,
        externalId: bookingSubmissions.externalId,
        webhookStatus: bookingSubmissions.webhookStatus,
        webhookError: bookingSubmissions.webhookError,
        adminNotes: bookingSubmissions.adminNotes,
        createdAt: bookingSubmissions.createdAt,
        formTitle: bookingForms.title,
        formSlug: bookingForms.slug,
      })
      .from(bookingSubmissions)
      .leftJoin(bookingForms, eq(bookingSubmissions.formId, bookingForms.id))
      .orderBy(desc(bookingSubmissions.createdAt), desc(bookingSubmissions.id));

    return rows
      .map((r) => ({
        ...r,
        formTitle: r.formTitle ?? "Unknown Form",
        formSlug: r.formSlug ?? "",
      }))
      .sort((a, b) => {
        // R6: Confirmed registrations first ordered numerically by entryId, then rest by createdAt desc
        const aConfirmed = a.status === "confirmed" && a.confirmedSerial ? 0 : 1;
        const bConfirmed = b.status === "confirmed" && b.confirmedSerial ? 0 : 1;
        if (aConfirmed !== bConfirmed) return aConfirmed - bConfirmed;
        if (aConfirmed === 0 && bConfirmed === 0) {
          return Number(a.confirmedSerial) - Number(b.confirmedSerial);
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  });

export const adminUpdateBookingAttendance = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().min(1), attended: z.boolean() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    const [current] = await db
      .select({ id: bookingSubmissions.id, formId: bookingSubmissions.formId })
      .from(bookingSubmissions)
      .where(eq(bookingSubmissions.id, data.id))
      .limit(1);
    if (!current) throw new Error("নিবন্ধন খুঁজে পাওয়া যায়নি।");
    const [form] = await db
      .select()
      .from(bookingForms)
      .where(eq(bookingForms.id, current.formId))
      .limit(1);
    if (!form) throw new Error("ফর্ম পাওয়া যায়নি।");
    return changeBookingAttendance(db, form, data.id, data.attended, {
      checkedInBy: "iswdri",
    });
  });

export const adminUpdateBookingSubmission = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().min(1),
        status: z.enum(["pending", "confirmed", "cancelled"]),
        adminNotes: z.string().max(1000).optional().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();

    const [current] = await db
      .select({
        id: bookingSubmissions.id,
        formId: bookingSubmissions.formId,
        confirmedSerial: bookingSubmissions.confirmedSerial,
        status: bookingSubmissions.status,
      })
      .from(bookingSubmissions)
      .where(eq(bookingSubmissions.id, data.id))
      .limit(1);

    if (!current) throw new Error("নিবন্ধন খুঁজে পাওয়া যায়নি।");

    const [form] = await db
      .select()
      .from(bookingForms)
      .where(eq(bookingForms.id, current.formId))
      .limit(1);
    if (!form) throw new Error("Form not found");
    return changeBookingStatus(db, form, data.id, data.status, data.adminNotes);
  });

export const adminGetBookingSmsSettings = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await verifyAdmin(context.userId);
    const s = await getSmsSettings();
    return {
      enabled: s.enabled,
      hasToken: Boolean(s.tokenCiphertext),
      hasHaqplusKey: Boolean(s.haqplusKeyCiphertext),
      provider: s.provider,
      onPending: s.onPending,
      onConfirmed: s.onConfirmed,
      onCancelled: s.onCancelled,
      pendingTemplate: s.pendingTemplate,
      confirmedTemplate: s.confirmedTemplate,
      cancelledTemplate: s.cancelledTemplate,
    };
  });

export const adminSaveBookingSmsSettings = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        enabled: z.boolean(),
        provider: z.enum(["pingoline", "haqplus"]),
        token: z.string().max(500).optional(),
        haqplusKey: z.string().max(500).optional(),
        onPending: z.boolean(),
        onConfirmed: z.boolean(),
        onCancelled: z.boolean(),
        pendingTemplate: z.string().min(1).max(1000),
        confirmedTemplate: z.string().min(1).max(1000),
        cancelledTemplate: z.string().min(1).max(1000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    await saveSmsSettings({ ...data, token: data.token ?? "", haqplusKey: data.haqplusKey ?? "" });
    return { success: true };
  });

export const adminSendBookingSms = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        bookingId: z.string().optional(),
        phone: z
          .string()
          .trim()
          .regex(/^(?:01\d{9}|8801\d{9})$/, "বাংলাদেশি মোবাইল নম্বর দিন"),
        message: z.string().trim().min(1).max(1000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    if (data.bookingId) {
      const [booking] = await getDb()
        .select({ phone: bookingSubmissions.phone })
        .from(bookingSubmissions)
        .where(eq(bookingSubmissions.id, data.bookingId))
        .limit(1);
      if (!booking || booking.phone !== data.phone) throw new Error("Booking phone mismatch.");
    }
    await sendBookingSms(data.phone, data.message, "manual", data.bookingId);
    return { success: true };
  });

const bulkAudienceSchema = z.object({
  formId: z.string().min(1),
  status: z.enum(["all", "pending", "confirmed", "cancelled"]),
  source: z.enum(["all", "website", "partner", "subdomain"]),
  excludeBulkBefore: z.number().int().min(0).max(4102444800).optional(),
});

export const adminPreviewBookingBulkSms = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => bulkAudienceSchema.parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const audience = await getBookingBulkSmsAudience(data);
    return {
      totalBookings: audience.totalBookings,
      previouslySubmitted: audience.previouslySubmitted,
      recipientCount: audience.recipientCount,
      duplicatePhones: audience.duplicatePhones,
      invalidPhones: audience.invalidPhones,
      fingerprint: audience.fingerprint,
    };
  });

export const adminSendBookingBulkSms = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => bulkAudienceSchema.extend({
    message: z.string().trim().min(1).max(1000).refine(
      (message) => !/\{(?:name|booking_code|entry_id)\}/i.test(message),
      "বাল্ক SMS-এ ব্যক্তিগত placeholder ব্যবহার করা যায় না। একই বার্তা সবার কাছে যাবে।",
    ),
    fingerprint: z.string().regex(/^[0-9a-f]{64}$/),
    campaignId: z.string().uuid(),
    batchIndex: z.number().int().min(0).max(100),
  }).parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const settings = await getSmsSettings();
    if (!(settings.provider === "haqplus" ? settings.haqplusKeyCiphertext : settings.tokenCiphertext)) throw new Error("নির্বাচিত SMS সেবার API key আগে সংরক্ষণ করুন।");
    const audience = await getBookingBulkSmsAudience(data);
    if (!audience.recipientCount) throw new Error("এই নির্বাচনে SMS পাঠানোর মতো বৈধ নম্বর নেই।");
    if (audience.fingerprint !== data.fingerprint) {
      throw new Error("প্রাপক তালিকা বদলেছে। আবার প্রিভিউ দেখে পাঠান।");
    }
    if (audience.recipientCount > (settings.provider === "haqplus" ? 10000 : 1000)) {
      throw new Error(settings.provider === "haqplus" ? "এক প্রচারে সর্বোচ্চ ১০,০০০ জন। ফিল্টার দিয়ে তালিকা ছোট করুন।" : "একবারে সর্বোচ্চ ১০০০ জনকে পাঠান। ফর্ম বা স্ট্যাটাস দিয়ে তালিকা ছোট করুন।");
    }

    if (settings.provider === "haqplus") {
      const totalBatches = Math.ceil(audience.recipientCount / 100);
      if (data.batchIndex >= totalBatches) throw new Error("এই SMS দলে কোনো প্রাপক নেই।");
      const recipients = audience.recipients.slice(data.batchIndex * 100, (data.batchIndex + 1) * 100);
      const id = `${data.campaignId}-${data.batchIndex}`;
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.message));
      const messageHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const db = getDb();
      const inserted = await db.insert(bookingSmsCampaignBatches).values({ id, fingerprint: data.fingerprint, messageHash, status: "reserved", requestId: null, createdAt: new Date() }).onConflictDoNothing().returning({ id: bookingSmsCampaignBatches.id });
      if (!inserted.length) {
        const [existing] = await db.select().from(bookingSmsCampaignBatches).where(eq(bookingSmsCampaignBatches.id, id)).limit(1);
        if (!existing || existing.fingerprint !== data.fingerprint || existing.messageHash !== messageHash) throw new Error("এই প্রচারের প্রাপক বা বার্তা বদলেছে। নতুন প্রচার শুরু করুন।");
        return { recipientCount: audience.recipientCount, accepted: 0, failed: 0, uncertain: 0, unprocessed: 0, loggingWarning: false, errorMessage: null, requestId: existing.requestId, batchNumber: data.batchIndex + 1, totalBatches, batchSize: recipients.length, alreadyProcessed: true, batchStatus: existing.status };
      }
      let requestId: string | null = null;
      let errorMessage: string | null = null;
      let uncertain = false;
      try {
        const result = await sendHaqPlusBulkSms(recipients.map((recipient) => recipient.phone), data.message);
        requestId = result.requestId;
      } catch (error) {
        errorMessage = error instanceof Error ? error.message : "HaqPlus bulk SMS ব্যর্থ হয়েছে।";
        uncertain = /timeout|abort|network|uncertain/i.test(errorMessage);
      }
      await db.update(bookingSmsCampaignBatches).set({ status: requestId ? "queued" : uncertain ? "uncertain" : "failed", requestId }).where(eq(bookingSmsCampaignBatches.id, id));
      let loggingWarning = false;
      try {
        for (let index = 0; index < recipients.length; index += 10) {
          await db.insert(bookingSmsLogs).values(recipients.slice(index, index + 10).map((recipient, offset) => ({
            id: crypto.randomUUID(),
            bookingId: recipient.bookingId,
            phone: recipient.phone,
            message: data.message,
            event: "bulk",
            status: requestId ? "queued" : uncertain ? "uncertain" : "failed",
            providerResponse: requestId ? JSON.stringify({ provider: "haqplus", request_id: requestId, position: index + offset + 1 }) : errorMessage,
            createdAt: new Date(),
          })));
        }
      } catch { loggingWarning = true; }
      return { recipientCount: audience.recipientCount, accepted: requestId ? recipients.length : 0, failed: !requestId && !uncertain ? recipients.length : 0, uncertain: uncertain ? recipients.length : 0, unprocessed: 0, loggingWarning, errorMessage, requestId, batchNumber: data.batchIndex + 1, totalBatches, batchSize: recipients.length, alreadyProcessed: false, batchStatus: requestId ? "queued" : uncertain ? "uncertain" : "failed" };
    }

    const db = getDb();
    let accepted = 0;
    let failed = 0;
    let uncertain = 0;
    let processed = 0;
    let loggingWarning = false;
    let errorMessage: string | null = null;
    for (let index = 0; index < audience.recipients.length; index += 500) {
      const batch = audience.recipients.slice(index, index + 500);
      let status = "accepted";
      let responseSummary = "";
      try {
        const result = await sendBookingBulkSmsBatch(batch.map((recipient) => recipient.phone), data.message);
        accepted += result.sent;
        failed += result.failed;
        if (result.failed) status = "partial_unknown";
        responseSummary = `PingoLine bulk: ${result.sent} sent, ${result.failed} failed`;
      } catch (error) {
        status = "uncertain";
        uncertain += batch.length;
        errorMessage = error instanceof Error ? error.message : "PingoLine bulk SMS যাচাই করা যায়নি।";
        responseSummary = errorMessage.slice(0, 500);
      }
      processed += batch.length;
      try {
        for (let offset = 0; offset < batch.length; offset += 100) {
          await db.insert(bookingSmsLogs).values(batch.slice(offset, offset + 100).map((recipient) => ({
            id: crypto.randomUUID(),
            bookingId: recipient.bookingId,
            phone: recipient.phone,
            message: data.message,
            event: "bulk",
            status,
            providerResponse: responseSummary,
            createdAt: new Date(),
          })));
        }
      } catch {
        loggingWarning = true;
      }
      if (errorMessage) break;
    }
    return {
      recipientCount: audience.recipientCount,
      accepted,
      failed,
      uncertain,
      unprocessed: audience.recipientCount - processed,
      loggingWarning,
      errorMessage,
    };
  });

export const adminGetBookingSmsBalance = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await verifyAdmin(context.userId);
    return checkSmsBalance();
  });
export const adminListBookingSmsLogs = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await verifyAdmin(context.userId);
    return listSmsLogs();
  });

export const adminRefreshHaqPlusBulkResults = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    const queuedLogs = await db.select().from(bookingSmsLogs).where(eq(bookingSmsLogs.status, "queued")).orderBy(desc(bookingSmsLogs.createdAt)).limit(500);
    const campaigns = new Map<string, Array<{ id: string; position: number }>>();
    for (const log of queuedLogs) {
      try {
        const info = JSON.parse(log.providerResponse ?? "") as Record<string, unknown>;
        if (info["provider"] !== "haqplus" || typeof info["request_id"] !== "string" || !Number.isInteger(info["position"])) continue;
        const rows = campaigns.get(info["request_id"]) ?? [];
        rows.push({ id: log.id, position: Number(info["position"]) });
        campaigns.set(info["request_id"], rows);
      } catch { /* Legacy logs can contain plain text. */ }
    }
    let updated = 0;
    for (const [requestId, logs] of campaigns) {
      const results = await getHaqPlusBulkResult(requestId);
      const byPosition = new Map(results.map((result) => [Number(result["position"]), result]));
      for (const log of logs) {
        const result = byPosition.get(log.position);
        const state = result?.["state"];
        if (!(["accepted", "refunded", "unknown_refunded"] as unknown[]).includes(state)) continue;
        await db.update(bookingSmsLogs).set({ status: String(state), providerResponse: JSON.stringify({ provider: "haqplus", request_id: requestId, position: log.position, result }) }).where(eq(bookingSmsLogs.id, log.id));
        updated++;
      }
    }
    return { updated, pending: queuedLogs.length - updated };
  });

export const adminResendBookingWebhook = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().min(1) }).parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();

    const [submission] = await db
      .select()
      .from(bookingSubmissions)
      .where(eq(bookingSubmissions.id, data.id))
      .limit(1);
    if (!submission) throw new Error("নিবন্ধন পাওয়া যায়নি।");

    const [form] = await db
      .select()
      .from(bookingForms)
      .where(eq(bookingForms.id, submission.formId))
      .limit(1);
    if (!form) throw new Error("ফর্ম পাওয়া যায়নি।");
    if (!form.webhookUrl?.trim()) {
      throw new Error("এই ফর্মে কোনো পার্টনার Webhook URL সেট করা নেই।");
    }

    return dispatchPartnerWebhook(db as never, form, submission, { force: true });
  });

export const adminGetBookingSubmission = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().min(1) }).parse(data))
  .handler(async ({ data, context }): Promise<AdminBookingSubmissionRow | null> => {
    await verifyAdmin(context.userId);
    const db = getDb();

    const [row] = await db
      .select({
        id: bookingSubmissions.id,
        formId: bookingSubmissions.formId,
        bookingCode: bookingSubmissions.bookingCode,
        confirmedSerial: bookingSubmissions.confirmedSerial,
        fullName: bookingSubmissions.fullName,
        fatherName: bookingSubmissions.fatherName,
        phone: bookingSubmissions.phone,
        email: bookingSubmissions.email,
        institution: bookingSubmissions.institution,
        previousInstitution: bookingSubmissions.previousInstitution,
        address: bookingSubmissions.address,
        category: bookingSubmissions.category,
        photoUrl: bookingSubmissions.photoUrl,
        idType: bookingSubmissions.idType,
        idNumber: bookingSubmissions.idNumber,
        idCardUrl: bookingSubmissions.idCardUrl,
        notes: bookingSubmissions.notes,
        feeAmount: bookingSubmissions.feeAmount,
        paymentMethod: bookingSubmissions.paymentMethod,
        senderNumber: bookingSubmissions.senderNumber,
        transactionId: bookingSubmissions.transactionId,
        source: bookingSubmissions.source,
        externalId: bookingSubmissions.externalId,
        webhookStatus: bookingSubmissions.webhookStatus,
        webhookError: bookingSubmissions.webhookError,
        status: bookingSubmissions.status,
        attended: bookingSubmissions.attended,
        attendedAt: bookingSubmissions.attendedAt,
        checkedInBy: bookingSubmissions.checkedInBy,
        adminNotes: bookingSubmissions.adminNotes,
        createdAt: bookingSubmissions.createdAt,
        formTitle: bookingForms.title,
        formSlug: bookingForms.slug,
      })
      .from(bookingSubmissions)
      .leftJoin(bookingForms, eq(bookingSubmissions.formId, bookingForms.id))
      .where(eq(bookingSubmissions.id, data.id))
      .limit(1);

    if (!row) return null;
    return {
      ...row,
      formTitle: row.formTitle ?? "Unknown Form",
      formSlug: row.formSlug ?? "",
    };
  });

const importRowSchema = z.object({
  bookingCode: z.string().trim().max(40).optional().default(""),
  fullName: z.string().trim().min(1).max(160),
  fatherName: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().min(4).max(30),
  email: z.string().trim().max(160).optional().default(""),
  institution: z.string().trim().max(240).optional().default(""),
  previousInstitution: z.string().trim().max(240).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  category: z.string().trim().max(240).optional().default(""),
  idType: z.string().trim().max(40).optional().default(""),
  idNumber: z.string().trim().max(120).optional().default(""),
  photoUrl: z.string().trim().max(600).optional().default(""),
  idCardUrl: z.string().trim().max(600).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  feeAmount: z.coerce.number().min(0).optional().default(0),
  senderNumber: z.string().trim().max(30).optional().default(""),
  transactionId: z.string().trim().max(80).optional().default(""),
  source: z.string().trim().max(40).optional().default("import"),
  status: z.enum(["pending", "confirmed", "cancelled"]).optional().default("pending"),
  adminNotes: z.string().trim().max(1000).optional().default(""),
});

export const adminImportBookingSubmissions = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        formId: z.string().min(1),
        rows: z.array(importRowSchema).min(1).max(500),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();

    const [form] = await db
      .select()
      .from(bookingForms)
      .where(eq(bookingForms.id, data.formId))
      .limit(1);
    if (!form) throw new Error("ফর্মটি খুঁজে পাওয়া যায়নি।");

    const existingRows = await db
      .select({ code: bookingSubmissions.bookingCode })
      .from(bookingSubmissions);
    const usedCodes = new Set(existingRows.map((r) => r.code));

    let maxNum = 0;
    for (const c of usedCodes) {
      if (/^\d+$/.test(c)) {
        const n = Number.parseInt(c, 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }

    let imported = 0;
    let skipped = 0;

    for (const r of data.rows) {
      try {
        let code = r.bookingCode.trim();
        if (!code || usedCodes.has(code)) {
          maxNum += 1;
          code = String(maxNum).padStart(3, "0");
          while (usedCodes.has(code)) {
            maxNum += 1;
            code = String(maxNum).padStart(3, "0");
          }
        }
        usedCodes.add(code);

        const rawId = r.idType.toLowerCase();
        const normalizedIdType =
          rawId.includes("nid") || rawId.includes("ভোটার")
            ? "nid"
            : rawId.includes("student") || rawId.includes("স্টুডেন্ট")
              ? "student_id"
              : null;

        const rawSrc = r.source.toLowerCase();
        const normalizedSrc =
          rawSrc.includes("partner") || rawSrc.includes("পার্টনার")
            ? "partner"
            : rawSrc.includes("sub") || rawSrc.includes("সাবডোমেন")
              ? "subdomain"
              : "website";

        await db.insert(bookingSubmissions).values({
          id: crypto.randomUUID(),
          formId: form.id,
          bookingCode: code,
          fullName: r.fullName,
          fatherName: r.fatherName || null,
          phone: r.phone,
          email: r.email || null,
          institution: r.institution || null,
          previousInstitution: r.previousInstitution || null,
          address: r.address || null,
          category: r.category || null,
          photoUrl: r.photoUrl || null,
          idType: normalizedIdType,
          idNumber: r.idNumber || null,
          idCardUrl: r.idCardUrl || null,
          notes: r.notes || null,
          feeAmount: r.feeAmount || 0,
          paymentMethod: r.feeAmount > 0 ? "bKash / Nagad / Rocket" : "Free",
          senderNumber: r.senderNumber || null,
          transactionId: r.transactionId || null,
          source: normalizedSrc,
          externalId: null,
          webhookStatus: "not_configured",
          webhookError: null,
          status: r.status,
          adminNotes: r.adminNotes || null,
          createdAt: new Date(),
        });
        imported += 1;
      } catch {
        skipped += 1;
      }
    }

    // Keep reference to generateNextSerialCode to avoid unused import warning
    void generateNextSerialCode;

    return { imported, skipped };
  });

export const adminDeleteBookingSubmission = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().min(1) }).parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    await db.delete(bookingSubmissions).where(eq(bookingSubmissions.id, data.id));
    return { success: true };
  });
