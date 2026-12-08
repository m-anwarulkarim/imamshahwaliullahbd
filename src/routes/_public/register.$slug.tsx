import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  Smartphone,
  User,
  Users,
  Building2,
  Mail,
  Home,
  CreditCard,
  Loader2,
  Printer,
  AlertCircle,
  Sparkles,
  FileText,
  Camera,
  IdCard,
  X,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  getBookingFormBySlug,
  submitBooking,
  parseEligibility,
  type PublicBookingForm,
} from "@/lib/bookings";
import { compressImageFile } from "@/lib/bookings/image-compress";
import { seo } from "@/lib/seo";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_public/register/$slug")({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  head: ({ loaderData, params }: any) => {
    if (!loaderData) return { meta: [{ title: "নিবন্ধন ফর্ম — ISWDRI" }] };
    return seo({
      title: `${loaderData.title} — অনলাইন নিবন্ধন | ISWDRI`,
      description:
        loaderData.theme ||
        loaderData.description ||
        `${loaderData.title} এর অনলাইন নিবন্ধন ফর্ম।`,
      path: `/register/${params.slug}`,
      ogType: "article",
    });
  },
  loader: async ({ params }): Promise<PublicBookingForm> => {
    const form = await getBookingFormBySlug({ data: { slug: params.slug } });
    if (!form) throw notFound();
    return form;
  },
  notFoundComponent: () => (
    <div className="container mx-auto max-w-2xl px-6 py-28 text-center">
      <AlertCircle className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
      <h1 className="text-2xl font-bold text-primary">নিবন্ধন ফর্মটি পাওয়া যায়নি</h1>
      <p className="mt-2 text-muted-foreground">
        আপনি যে ফর্মের লিংকটি খুলেছেন সেটি সরানো হয়েছে বা সঠিক নয়।
      </p>
      <Button asChild className="mt-6">
        <Link to="/register">সকল চলমান ফর্ম দেখুন</Link>
      </Button>
    </div>
  ),
  component: BookingFormPage,
});

interface SubmittedReceipt {
  bookingCode: string;
  formTitle: string;
  feeAmount: number;
  paymentMethod: string | null;
  paymentNumber: string | null;
  fullName: string;
  phone: string;
  institution: string;
}

function BookingFormPage() {
  const form = Route.useLoaderData();
  const submitFn = useServerFn(submitBooking);

  const eligibilityList = parseEligibility(form.eligibilityJson);
  const seatsFull =
    form.seatLimit != null &&
    form.seatLimit > 0 &&
    form.submissionCount >= form.seatLimit;
  const isClosed = !form.isActive || seatsFull;

  const [fullName, setFullName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState(eligibilityList[0] ?? "");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [idType, setIdType] = useState<"" | "nid" | "student_id">("student_id");
  const [idNumber, setIdNumber] = useState("");
  const [idCardDataUrl, setIdCardDataUrl] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPayment, setCopiedPayment] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  const handleImagePick = async (
    file: File | undefined,
    setter: (val: string) => void,
    maxDim: number
  ) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const compressed = await compressImageFile(file, maxDim, 0.78);
      setter(compressed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ইমেজ আপলোড করা যায়নি");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCopyPayment = async () => {
    if (!form.paymentNumber) return;
    try {
      await navigator.clipboard.writeText(form.paymentNumber);
      setCopiedPayment(true);
      toast.success("বিকাশ নাম্বার কপি করা হয়েছে!");
      setTimeout(() => setCopiedPayment(false), 2000);
    } catch {
      toast.error("কপি করা যায়নি, অনুগ্রহ করে ম্যানুয়ালি কপি করুন।");
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      toast.success("রেজিস্ট্রেশন কোড কপি হয়েছে!");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await submitFn({
        data: {
          formId: form.id,
          fullName,
          fatherName,
          phone,
          email,
          institution,
          address,
          category,
          photoDataUrl,
          idType: form.showIdCard ? idType : "",
          idNumber: form.showIdCard ? idNumber : "",
          idCardDataUrl: form.showIdCard ? idCardDataUrl : "",
          notes,
          senderNumber,
          transactionId,
        },
      });
      setReceipt({
        bookingCode: res.bookingCode,
        formTitle: res.formTitle,
        feeAmount: res.feeAmount,
        paymentMethod: res.paymentMethod,
        paymentNumber: res.paymentNumber,
        fullName: res.fullName,
        phone: res.phone,
        institution: res.institution,
      });
      toast.success("আপনার নিবন্ধন সফলভাবে গৃহীত হয়েছে!");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "নিবন্ধন জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setReceipt(null);
    setFullName("");
    setFatherName("");
    setPhone("");
    setEmail("");
    setInstitution("");
    setAddress("");
    setPhotoDataUrl("");
    setIdType("student_id");
    setIdNumber("");
    setIdCardDataUrl("");
    setSenderNumber("");
    setTransactionId("");
    setNotes("");
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Premium Hero Banner */}
      <div className="relative overflow-hidden bg-primary text-primary-foreground">
        <div className="absolute inset-0 opacity-[0.07] islamic-pattern" />
        <div className="relative container mx-auto max-w-5xl px-6 py-10 md:py-14">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 text-xs font-medium text-primary-foreground/75 hover:text-accent transition-colors mb-6 print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            সকল নিবন্ধন ফর্ম
          </Link>

          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1 text-xs font-bold text-accent-foreground shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              {isClosed ? "নিবন্ধন বন্ধ" : "অনলাইন নিবন্ধন চলছে"}
            </span>
            {form.organizer && (
              <span className="rounded-full bg-white/10 border border-white/15 px-3.5 py-1 text-xs font-medium text-primary-foreground/95">
                আয়োজনে: {form.organizer}
              </span>
            )}
          </div>

          {form.theme && (
            <div className="mb-5 rounded-2xl border border-accent/30 bg-white/5 px-5 py-4 backdrop-blur-xs">
              <p className="text-sm md:text-base leading-relaxed text-primary-foreground/95 font-medium">
                ‘{form.theme}’ <span className="text-accent font-semibold">শীর্ষক</span>
              </p>
            </div>
          )}

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-snug tracking-tight">
            {form.title}
          </h1>

          {form.description && (
            <p className="mt-3 max-w-3xl text-sm md:text-base text-primary-foreground/80 leading-relaxed">
              {form.description}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3 text-xs sm:text-sm">
            {form.eventDate && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 border border-white/10">
                <Calendar className="h-4 w-4 text-accent" />
                <span>{form.eventDate}</span>
              </div>
            )}
            {form.location && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 border border-white/10">
                <MapPin className="h-4 w-4 text-accent" />
                <span>{form.location}</span>
              </div>
            )}
            <div className="inline-flex items-center gap-2 rounded-xl bg-accent/20 px-3.5 py-2 border border-accent/40 text-accent font-bold">
              <CreditCard className="h-4 w-4" />
              <span>
                {form.feeAmount > 0 ? `নিবন্ধন ফি: ${form.feeAmount} টাকা` : "বিনামূল্যে নিবন্ধন"}
              </span>
            </div>
            {form.seatLimit && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 border border-white/10">
                <Users className="h-4 w-4 text-accent" />
                <span>
                  আসন: {form.submissionCount} / {form.seatLimit}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto max-w-5xl px-6 -mt-6 relative z-10">
        {receipt ? (
          /* Success Digital Registration Slip */
          <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-card p-6 sm:p-10 shadow-xl">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                নিবন্ধন সফলভাবে গৃহীত হয়েছে
              </span>
              <h2 className="mt-3 text-2xl font-bold text-primary">জাযাকাল্লাহু খাইরান!</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                আপনার আবেদনটি আমাদের সিস্টেমে সংরক্ষিত হয়েছে। পেমেন্ট যাচাই শেষে আপনার নিবন্ধন চূড়ান্ত করা হবে।
              </p>
            </div>

            <div className="mt-6 rounded-2xl border border-dashed border-primary/25 bg-primary/5 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                আপনার নিবন্ধন কোড (Registration Code)
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-widest text-primary">
                  {receipt.bookingCode}
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-9 w-9 rounded-lg print:hidden"
                  onClick={() => handleCopyCode(receipt.bookingCode)}
                  aria-label="Copy code"
                >
                  {copiedCode ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                সেমিনারের দিন উপস্থিতির সময় এই কোডটি সংরক্ষণ করে দেখাবেন।
              </p>
            </div>

            <dl className="mt-6 divide-y divide-border/60 rounded-2xl border border-border/80 bg-muted/20 text-sm">
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">প্রোগ্রাম</dt>
                <dd className="font-semibold text-right text-foreground">{receipt.formTitle}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">আবেদনকারীর নাম</dt>
                <dd className="font-semibold text-right text-foreground">{receipt.fullName}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">মোবাইল নাম্বার</dt>
                <dd className="font-mono font-semibold text-right text-foreground">
                  {receipt.phone}
                </dd>
              </div>
              {receipt.institution && (
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-muted-foreground">প্রতিষ্ঠান</dt>
                  <dd className="font-medium text-right text-foreground">{receipt.institution}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">নিবন্ধন ফি</dt>
                <dd className="font-bold text-right text-primary">
                  {receipt.feeAmount > 0 ? `৳${receipt.feeAmount} টাকা` : "বিনামূল্যে"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">স্ট্যাটাস</dt>
                <dd className="font-semibold text-amber-700">যাচাইকরণ প্রক্রিয়াধীন (Pending)</dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 print:hidden">
              <Button type="button" variant="outline" onClick={() => window.print()}>
                <Printer className="mr-2 h-4 w-4" />
                স্লিপ প্রিন্ট / সেভ করুন
              </Button>
              <Button type="button" onClick={resetForm}>
                আরেকটি নিবন্ধন করুন
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] items-start">
            {/* Left Column: Eligibility + Payment Details */}
            <div className="space-y-6">
              {eligibilityList.length > 0 && (
                <div className="rounded-3xl border border-primary/15 bg-card p-6 shadow-md">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-border/70">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-primary">যারা নিবন্ধন করতে পারবেন</h2>
                      <p className="text-xs text-muted-foreground">অংশগ্রহণের যোগ্যতা ও ক্যাটাগরি</p>
                    </div>
                  </div>
                  <ol className="mt-4 space-y-3">
                    {eligibilityList.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm leading-relaxed">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                          {idx + 1}
                        </span>
                        <span className="text-foreground/90">{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {form.feeAmount > 0 && (
                <div className="rounded-3xl border border-pink-200/80 bg-gradient-to-br from-pink-50/80 via-white to-rose-50/60 p-6 shadow-md">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-pink-200/60">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2136E] text-white shadow-sm">
                        <Smartphone className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          নিবন্ধন ফি ও পেমেন্ট তথ্য
                        </h2>
                        <p className="text-xs text-slate-500">
                          {form.paymentMethod || "বিকাশ (bKash)"}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#E2136E] px-3.5 py-1 text-sm font-extrabold text-white shadow-xs">
                      ৳ {form.feeAmount} টাকা
                    </span>
                  </div>

                  {form.paymentNumber && (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-pink-200 bg-white px-4 py-3.5 shadow-2xs">
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          {form.paymentMethod || "বিকাশ"} নাম্বার
                        </p>
                        <p className="font-mono text-xl font-extrabold tracking-wider text-slate-900">
                          {form.paymentNumber}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyPayment}
                        className="border-pink-200 hover:bg-pink-50 text-[#E2136E] font-semibold"
                      >
                        {copiedPayment ? (
                          <>
                            <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                            কপি হয়েছে
                          </>
                        ) : (
                          <>
                            <Copy className="mr-1.5 h-4 w-4" />
                            কপি করুন
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-600">
                    {form.paymentInstructions ||
                      `উপরের নাম্বারে ${form.feeAmount} টাকা পাঠিয়ে আপনার সেন্ডার নাম্বার ও ট্রানজেকশন আইডি (TrxID) ফর্মে উল্লেখ করুন।`}
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Registration Form */}
            <div className="rounded-3xl border border-primary/15 bg-card p-6 sm:p-8 shadow-xl">
              <div className="pb-5 border-b border-border/70">
                <h2 className="text-xl sm:text-2xl font-bold text-primary flex items-center gap-2">
                  <FileText className="h-5 w-5 text-accent" />
                  নিবন্ধন ফরম
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                  নিচের তথ্যগুলো সঠিকভাবে পূরণ করে সাবমিট করুন। তারকাচিহ্নিত (*) ঘরগুলো আবশ্যক।
                </p>
              </div>

              {isClosed ? (
                <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
                  <AlertCircle className="mx-auto mb-2.5 h-8 w-8 text-amber-600" />
                  <h3 className="font-bold text-amber-900">
                    {seatsFull ? "আসন সংখ্যা পূর্ণ হয়ে গেছে" : "নিবন্ধন বর্তমানে বন্ধ রয়েছে"}
                  </h3>
                  <p className="mt-1 text-sm text-amber-800/80">
                    এই প্রোগ্রামের জন্য নতুন নিবন্ধন গ্রহণ বন্ধ আছে। বিস্তারিত জানতে আয়োজকদের সাথে যোগাযোগ করুন।
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName" className="text-sm font-semibold">
                      নাম <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="fullName"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="আপনার পূর্ণ নাম লিখুন"
                        className="pl-10 h-11 rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Father Name */}
                  {form.showFatherName && (
                    <div className="space-y-1.5">
                      <Label htmlFor="fatherName" className="text-sm font-semibold">
                        পিতার নাম <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <Users className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="fatherName"
                          required
                          value={fatherName}
                          onChange={(e) => setFatherName(e.target.value)}
                          placeholder="আপনার পিতার নাম লিখুন"
                          className="pl-10 h-11 rounded-xl"
                        />
                      </div>
                    </div>
                  )}

                  {/* Mobile Number */}
                  <div className="space-y-1.5">
                    <Label htmlFor="phone" className="text-sm font-semibold">
                      মোবাইল নাম্বার <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Smartphone className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="pl-10 h-11 rounded-xl font-mono"
                      />
                    </div>
                  </div>

                  {/* Institution */}
                  {form.showInstitution && (
                    <div className="space-y-1.5">
                      <Label htmlFor="institution" className="text-sm font-semibold">
                        যে প্রতিষ্ঠানে অধ্যয়নরত <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <Building2 className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="institution"
                          required
                          value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          placeholder="বিশ্ববিদ্যালয় / কলেজ / মাদরাসার নাম ও বিভাগ"
                          className="pl-10 h-11 rounded-xl"
                        />
                      </div>
                    </div>
                  )}

                  {/* Optional Email */}
                  {form.showEmail && (
                    <div className="space-y-1.5">
                      <Label htmlFor="email" className="text-sm font-semibold">
                        ইমেইল
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="example@email.com"
                          className="pl-10 h-11 rounded-xl"
                        />
                      </div>
                    </div>
                  )}

                  {/* Optional Address */}
                  {form.showAddress && (
                    <div className="space-y-1.5">
                      <Label htmlFor="address" className="text-sm font-semibold">
                        ঠিকানা
                      </Label>
                      <div className="relative">
                        <Home className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="address"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="বর্তমান ঠিকানা / জেলা"
                          className="pl-10 h-11 rounded-xl"
                        />
                      </div>
                    </div>
                  )}

                  {/* Eligibility Category Selector */}
                  {eligibilityList.length > 0 && (
                    <div className="space-y-1.5">
                      <Label htmlFor="category" className="text-sm font-semibold">
                        আপনার ক্যাটাগরি নির্বাচন করুন
                      </Label>
                      <select
                        id="category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="flex h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {eligibilityList.map((opt, idx) => (
                          <option key={idx} value={opt}>
                            {idx + 1}. {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Optional Photo Upload */}
                  {form.showPhoto && (
                    <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-semibold flex items-center gap-2">
                          <Camera className="h-4 w-4 text-primary" />
                          আপনার ছবি (ঐচ্ছিক)
                        </Label>
                        <span className="text-[11px] text-muted-foreground">দিতে চাইলে দিন</span>
                      </div>

                      {photoDataUrl ? (
                        <div className="flex items-center gap-4">
                          <img
                            src={photoDataUrl}
                            alt="Uploaded photo preview"
                            className="h-16 w-16 rounded-xl object-cover border border-primary/20 shadow-xs"
                          />
                          <div className="flex-1 text-xs text-muted-foreground">
                            ছবি সংযুক্ত হয়েছে।
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-destructive"
                            onClick={() => setPhotoDataUrl("")}
                          >
                            <X className="mr-1 h-3.5 w-3.5" />
                            মুছুন
                          </Button>
                        </div>
                      ) : (
                        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 bg-background px-4 py-3 text-xs font-medium text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors">
                          <Upload className="h-4 w-4" />
                          <span>ছবি নির্বাচন করুন (JPG / PNG)</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleImagePick(e.target.files?.[0], setPhotoDataUrl, 600)
                            }
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {/* Voter ID (NID) or Student ID Card */}
                  {form.showIdCard && (
                    <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-semibold flex items-center gap-2">
                          <IdCard className="h-4 w-4 text-primary" />
                          পরিচয়পত্র (ভোটার আইডি / স্টুডেন্ট আইডি)
                        </Label>
                        <span className="text-[11px] text-muted-foreground">যেকোনো একটি</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setIdType("nid")}
                          className={cn(
                            "rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all text-center",
                            idType === "nid"
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-input bg-background text-foreground hover:border-primary/40"
                          )}
                        >
                          ভোটার আইডি কার্ড (NID)
                        </button>
                        <button
                          type="button"
                          onClick={() => setIdType("student_id")}
                          className={cn(
                            "rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all text-center",
                            idType === "student_id"
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-input bg-background text-foreground hover:border-primary/40"
                          )}
                        >
                          স্টুডেন্ট আইডি কার্ড
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="idNumber" className="text-xs font-semibold">
                          {idType === "nid"
                            ? "ভোটার আইডি (NID) নাম্বার (ঐচ্ছিক)"
                            : "স্টুডেন্ট আইডি নাম্বার (ঐচ্ছিক)"}
                        </Label>
                        <Input
                          id="idNumber"
                          value={idNumber}
                          onChange={(e) => setIdNumber(e.target.value)}
                          placeholder={
                            idType === "nid"
                              ? "আপনার NID নাম্বার লিখুন"
                              : "আপনার স্টুডেন্ট আইডি / রোল নাম্বার লিখুন"
                          }
                          className="h-10 rounded-xl bg-background font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">
                          {idType === "nid"
                            ? "ভোটার আইডি কার্ডের ছবি (ঐচ্ছিক)"
                            : "স্টুডেন্ট আইডি কার্ডের ছবি (ঐচ্ছিক)"}
                        </Label>
                        {idCardDataUrl ? (
                          <div className="flex items-center gap-3 rounded-xl border bg-background p-2.5">
                            <img
                              src={idCardDataUrl}
                              alt="ID card preview"
                              className="h-14 w-20 rounded-lg object-cover border"
                            />
                            <span className="flex-1 text-xs text-muted-foreground">
                              আইডি কার্ডের ছবি সংযুক্ত হয়েছে।
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs text-destructive"
                              onClick={() => setIdCardDataUrl("")}
                            >
                              <X className="mr-1 h-3.5 w-3.5" />
                              মুছুন
                            </Button>
                          </div>
                        ) : (
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/25 bg-background px-4 py-2.5 text-xs font-medium text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors">
                            <Upload className="h-4 w-4" />
                            <span>আইডি কার্ডের ছবি আপলোড করুন</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleImagePick(e.target.files?.[0], setIdCardDataUrl, 900)
                              }
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Payment Proof Section */}
                  {form.feeAmount > 0 && (
                    <div className="rounded-2xl border border-primary/15 bg-primary/[0.03] p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-primary">
                          পেমেন্ট ভেরিফিকেশন তথ্য ({form.feeAmount} টাকা)
                        </h3>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {form.requirePaymentProof ? "আবশ্যক" : "ঐচ্ছিক"}
                        </span>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="senderNumber" className="text-xs font-semibold">
                            যে নাম্বার থেকে টাকা পাঠিয়েছেন{" "}
                            {form.requirePaymentProof && <span className="text-destructive">*</span>}
                          </Label>
                          <Input
                            id="senderNumber"
                            type="tel"
                            required={form.requirePaymentProof && !transactionId.trim()}
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="h-10 rounded-xl font-mono bg-background"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="transactionId" className="text-xs font-semibold">
                            ট্রানজেকশন আইডি (TrxID)
                          </Label>
                          <Input
                            id="transactionId"
                            value={transactionId}
                            onChange={(e) => setTransactionId(e.target.value)}
                            placeholder="যেমন: 9K7A2B3C4D"
                            className="h-10 rounded-xl font-mono uppercase bg-background"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Optional Note */}
                  <div className="space-y-1.5">
                    <Label htmlFor="notes" className="text-sm font-semibold">
                      অতিরিক্ত মন্তব্য (ঐচ্ছিক)
                    </Label>
                    <Textarea
                      id="notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="কোনো প্রশ্ন বা বিশেষ তথ্য থাকলে লিখতে পারেন..."
                      className="rounded-xl resize-none"
                    />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={submitting || uploadingImage}
                    className="w-full h-12 rounded-xl text-base font-bold shadow-md"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        নিবন্ধন জমা হচ্ছে...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-5 w-5" />
                        নিবন্ধন নিশ্চিত করুন
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
