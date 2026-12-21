import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/lib/auth/middleware";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client";
import { verifyAdmin } from "../db/access";
import { bookingForms, bookingSubmissions } from "../../../drizzle/schema/bookings";
import {
  normalizeSlug,
  serializeEligibility,
  type AdminBookingFormRow,
  type AdminBookingSubmissionRow,
} from "./types";
import { dispatchPartnerStatusWebhook, dispatchPartnerWebhook } from "./sync";
import { generateNextSerialCode } from "./public";
import {
  checkSmsBalance,
  getSmsSettings,
  listSmsLogs,
  saveSmsSettings,
  sendBookingSms,
  sendStatusSms,
} from "./sms";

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
        fullName: bookingSubmissions.fullName,
        phone: bookingSubmissions.phone,
        bookingCode: bookingSubmissions.bookingCode,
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

    return rows.map((r) => ({
      ...r,
      formTitle: r.formTitle ?? "Unknown Form",
      formSlug: r.formSlug ?? "",
    }));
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

    let nextConfirmedSerial = current.confirmedSerial ?? null;

    // Assign a sequential 4-digit Entry ID (0001, 0002, ...) when confirmed for the first time
    if (data.status === "confirmed" && !nextConfirmedSerial) {
      const existingConfirmed = await db
        .select({ serial: bookingSubmissions.confirmedSerial })
        .from(bookingSubmissions)
        .where(eq(bookingSubmissions.formId, current.formId));

      let maxNum = 0;
      for (const r of existingConfirmed) {
        if (r.serial && /^\d+$/.test(r.serial)) {
          const n = Number.parseInt(r.serial, 10);
          if (Number.isFinite(n) && n > maxNum) maxNum = n;
        }
      }
      nextConfirmedSerial = String(maxNum + 1).padStart(4, "0");
    }

    await db
      .update(bookingSubmissions)
      .set({
        status: data.status,
        confirmedSerial: nextConfirmedSerial,
        adminNotes: data.adminNotes ?? null,
      })
      .where(eq(bookingSubmissions.id, data.id));

    let partnerSync: "sent" | "failed" | "not_configured" = "not_configured";
    if (current.status !== data.status) {
      const [form] = await db
        .select()
        .from(bookingForms)
        .where(eq(bookingForms.id, current.formId))
        .limit(1);
      if (form) {
        const sync = await dispatchPartnerStatusWebhook(
          form,
          {
            id: current.id,
            bookingCode: current.bookingCode,
            confirmedSerial: nextConfirmedSerial,
            fullName: current.fullName,
            phone: current.phone,
            source: "website",
          },
          data.status,
        );
        partnerSync = sync.status;
        if (sync.status === "failed")
          console.error("Partner booking status sync failed", sync.error);
      }
    }

    if (current.status !== data.status) {
      try {
        await sendStatusSms(data.id, data.status);
      } catch (error) {
        console.error("Booking status SMS failed", error);
      }
    }

    return { success: true, confirmedSerial: nextConfirmedSerial, partnerSync };
  });

export const adminGetBookingSmsSettings = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await verifyAdmin(context.userId);
    const s = await getSmsSettings();
    return {
      enabled: s.enabled,
      hasToken: Boolean(s.tokenCiphertext),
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
        token: z.string().max(500).optional(),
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
    await saveSmsSettings({ ...data, token: data.token ?? "" });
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
