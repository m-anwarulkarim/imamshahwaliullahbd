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
import { dispatchPartnerWebhook } from "./sync";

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
      ])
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
    formPayloadSchema.extend({ id: z.string().min(1) }).parse(data)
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
    z.object({ id: z.string().min(1), isActive: z.boolean() }).parse(data)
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
        fullName: bookingSubmissions.fullName,
        fatherName: bookingSubmissions.fatherName,
        phone: bookingSubmissions.phone,
        email: bookingSubmissions.email,
        institution: bookingSubmissions.institution,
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
      .parse(data)
  )
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    await db
      .update(bookingSubmissions)
      .set({
        status: data.status,
        adminNotes: data.adminNotes ?? null,
      })
      .where(eq(bookingSubmissions.id, data.id));
    return { success: true };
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

export const adminDeleteBookingSubmission = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().min(1) }).parse(data))
  .handler(async ({ data, context }) => {
    await verifyAdmin(context.userId);
    const db = getDb();
    await db.delete(bookingSubmissions).where(eq(bookingSubmissions.id, data.id));
    return { success: true };
  });
