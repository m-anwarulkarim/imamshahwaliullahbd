import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client";
import { bookingForms, bookingSubmissions } from "../../../drizzle/schema/bookings";
import { formatBookingCode, type PublicBookingForm } from "./types";
import { persistBookingImage } from "./media";
import { dispatchPartnerWebhook } from "./sync";

export const getActiveBookingForms = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicBookingForm[]> => {
    try {
      const db = getDb();
      const forms = await db
        .select()
        .from(bookingForms)
        .where(eq(bookingForms.isActive, true))
        .orderBy(desc(bookingForms.createdAt));

      const counts = await db
        .select({
          formId: bookingSubmissions.formId,
          count: sql<number>`count(*)`,
        })
        .from(bookingSubmissions)
        .where(ne(bookingSubmissions.status, "cancelled"))
        .groupBy(bookingSubmissions.formId);

      const countMap = new Map(counts.map((c) => [c.formId, Number(c.count ?? 0)]));

      return forms.map((f) => ({
        ...f,
        submissionCount: countMap.get(f.id) ?? 0,
      }));
    } catch (e) {
      console.error("getActiveBookingForms failed:", e);
      return [];
    }
  }
);

export const getBookingFormBySlug = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => {
    const res = z.object({ slug: z.string().min(1) }).safeParse(data);
    return res.success ? res.data : { slug: "" };
  })
  .handler(async ({ data }): Promise<PublicBookingForm | null> => {
    if (!data.slug) return null;
    try {
      const db = getDb();
      const [form] = await db
        .select()
        .from(bookingForms)
        .where(eq(bookingForms.slug, data.slug))
        .limit(1);

      if (!form) return null;

      const [cnt] = await db
        .select({ count: sql<number>`count(*)` })
        .from(bookingSubmissions)
        .where(
          and(
            eq(bookingSubmissions.formId, form.id),
            ne(bookingSubmissions.status, "cancelled")
          )
        );

      return {
        ...form,
        submissionCount: Number(cnt?.count ?? 0),
      };
    } catch (e) {
      console.error("getBookingFormBySlug failed:", e);
      return null;
    }
  });

const submitBookingSchema = z.object({
  formId: z.string().min(1),
  fullName: z.string().trim().min(2, "নাম কমপক্ষে ২ অক্ষরের হতে হবে").max(160),
  fatherName: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().min(6, "সঠিক মোবাইল নাম্বার দিন").max(30),
  email: z.string().trim().max(160).optional().default(""),
  institution: z.string().trim().max(240).optional().default(""),
  previousInstitution: z.string().trim().max(240).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  category: z.string().trim().max(240).optional().default(""),
  photoDataUrl: z.string().max(1_000_000).optional().default(""),
  idType: z.enum(["", "nid", "student_id"]).optional().default(""),
  idNumber: z.string().trim().max(120).optional().default(""),
  idCardDataUrl: z.string().max(1_000_000).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  paymentMethod: z.string().trim().max(60).optional().default(""),
  senderNumber: z.string().trim().max(30).optional().default(""),
  transactionId: z.string().trim().max(80).optional().default(""),
});

export const submitBooking = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => submitBookingSchema.parse(data))
  .handler(async ({ data }) => {
    const db = getDb();

    const [form] = await db
      .select()
      .from(bookingForms)
      .where(eq(bookingForms.id, data.formId))
      .limit(1);

    if (!form) {
      throw new Error("ফর্মটি খুঁজে পাওয়া যায়নি।");
    }
    if (!form.isActive) {
      throw new Error("দুঃখিত, এই ফর্মের নিবন্ধন বর্তমানে বন্ধ রয়েছে।");
    }

    if (form.seatLimit && form.seatLimit > 0) {
      const [cnt] = await db
        .select({ count: sql<number>`count(*)` })
        .from(bookingSubmissions)
        .where(
          and(
            eq(bookingSubmissions.formId, form.id),
            ne(bookingSubmissions.status, "cancelled")
          )
        );
      if (Number(cnt?.count ?? 0) >= form.seatLimit) {
        throw new Error("দুঃখিত, নির্ধারিত আসন সংখ্যা পূর্ণ হয়ে গেছে।");
      }
    }

    if (form.showFatherName && !data.fatherName.trim()) {
      throw new Error("পিতার নাম প্রদান করুন।");
    }
    if (form.showInstitution && !data.institution.trim()) {
      throw new Error("অধ্যয়নরত প্রতিষ্ঠানের নাম প্রদান করুন।");
    }
    if (form.feeAmount > 0 && form.requirePaymentProof) {
      if (!data.senderNumber.trim() && !data.transactionId.trim()) {
        throw new Error(
          "পেমেন্ট নিশ্চিত করতে বিকাশ সেন্ডার নাম্বার বা ট্রানজেকশন আইডি (TrxID) প্রদান করুন।"
        );
      }
    }

    const photoUrl = await persistBookingImage(db as never, data.photoDataUrl);
    const idCardUrl = await persistBookingImage(db as never, data.idCardDataUrl);

    const bookingCode = formatBookingCode();
    const id = crypto.randomUUID();
    const createdAt = new Date();

    const newRow = {
      id,
      formId: form.id,
      bookingCode,
      fullName: data.fullName.trim(),
      fatherName: data.fatherName.trim() || null,
      phone: data.phone.trim(),
      email: data.email.trim() || null,
      institution: data.institution.trim() || null,
      previousInstitution: data.previousInstitution.trim() || null,
      address: data.address.trim() || null,
      category: data.category.trim() || null,
      photoUrl,
      idType: data.idType || null,
      idNumber: data.idNumber.trim() || null,
      idCardUrl,
      notes: data.notes.trim() || null,
      feeAmount: form.feeAmount,
      paymentMethod:
        form.feeAmount > 0
          ? data.paymentMethod.trim() || form.paymentMethod || "bKash / Nagad / Rocket"
          : "Free",
      senderNumber: data.senderNumber.trim() || null,
      transactionId: data.transactionId.trim() || null,
      source: "website",
      externalId: null,
      webhookStatus: "not_configured",
      webhookError: null,
      status: "pending",
      adminNotes: null,
      createdAt,
    };

    await db.insert(bookingSubmissions).values(newRow);

    // Automatically forward sanitized participant data (NO payment info!) to partner webhook if configured
    if (form.webhookUrl?.trim()) {
      await dispatchPartnerWebhook(db as never, form, newRow);
    }

    return {
      success: true,
      submissionId: id,
      bookingCode,
      formTitle: form.title,
      feeAmount: form.feeAmount,
      paymentMethod: form.paymentMethod,
      paymentNumber: form.paymentNumber,
      fullName: data.fullName.trim(),
      phone: data.phone.trim(),
      institution: data.institution.trim(),
      photoUrl,
      idType: data.idType || null,
      idNumber: data.idNumber.trim() || null,
    };
  });
