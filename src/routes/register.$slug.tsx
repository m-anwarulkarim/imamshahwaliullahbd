import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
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
  Camera,
  IdCard,
  X,
  Upload,
  Globe,
  FileCheck2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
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

export const Route = createFileRoute("/register/$slug")({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  head: ({ loaderData, params }: any) => {
    if (!loaderData) return { meta: [{ title: "Online Registration" }] };
    const isSeminar2026 = loaderData.slug === "intellectual-seminar-2026";
    return seo({
      title: isSeminar2026
        ? "Day-Long Intellectual Seminar & Training Workshop 2026 — Registration"
        : `${loaderData.title} — Registration`,
      description: isSeminar2026
        ? "Online registration for the Day-Long Intellectual Seminar & Training Workshop 2026, jointly organized by Payam-e-Insaniyat Bangladesh and Jamiatul Musliheen."
        : loaderData.theme || loaderData.description || `${loaderData.title} online registration.`,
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
    <div className="min-h-screen bg-[#f6f8f7] flex items-center justify-center px-6">
      <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <AlertCircle className="mx-auto mb-4 h-12 w-12 text-slate-300" />
        <h1 className="text-xl font-bold text-slate-900">Registration Form Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          The registration link you opened is either invalid or no longer available.
        </p>
        <Button asChild className="mt-6 rounded-xl bg-[#0f5132] hover:bg-[#0c4228]">
          <Link to="/register">View Active Programs</Link>
        </Button>
      </div>
    </div>
  ),
  component: StandaloneBookingLandingPage,
});

type Lang = "en" | "bn";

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

const SEMINAR_2026_EN = {
  title: "Day-Long Intellectual Seminar & Training Workshop 2026",
  theme:
    "Building a unified stream of scattered Islamic efforts and the role of madrasa-background general students in addressing intellectual apostasy (Fikri Irtidad) and contemporary ideological challenges",
  organizer: "Payam-e-Insaniyat Bangladesh & Jamiatul Musliheen",
  description:
    "A specialized day-long intellectual seminar and practical training workshop designed to build ideological clarity, research capability, and collaborative leadership among emerging scholars and university students.",
  eventDate: "2026",
  location: "Dhaka, Bangladesh",
  paymentMethod: "bKash",
  paymentInstructions:
    "Send Money of ৳200 to the bKash number above, then enter your bKash sender number and Transaction ID (TrxID) in the form to confirm your seat.",
  eligibility: [
    "University students who have completed Dawra-e-Hadith from a Qawmi Madrasa.",
    "Public and private university students who are currently studying in a madrasa.",
    "Practicing Alia Madrasa students currently enrolled in colleges or universities.",
    "Students passionate about writing, academic research, dawah, and intellectual work.",
  ],
};

function StandaloneBookingLandingPage() {
  const form = Route.useLoaderData();
  const submitFn = useServerFn(submitBooking);

  // Default to English as requested; visitors can switch to Bengali anytime
  const [lang, setLang] = useState<Lang>("en");
  const isEn = lang === "en";
  const isSeminar2026 = form.slug === "intellectual-seminar-2026";

  const bnEligibility = parseEligibility(form.eligibilityJson);
  const eligibilityList =
    isEn && isSeminar2026 ? SEMINAR_2026_EN.eligibility : bnEligibility;

  const displayTitle = isEn && isSeminar2026 ? SEMINAR_2026_EN.title : form.title;
  const displayTheme = isEn && isSeminar2026 ? SEMINAR_2026_EN.theme : form.theme;
  const displayOrganizer =
    isEn && isSeminar2026 ? SEMINAR_2026_EN.organizer : form.organizer;
  const displayDescription =
    isEn && isSeminar2026 ? SEMINAR_2026_EN.description : form.description;
  const displayDate = isEn && isSeminar2026 ? SEMINAR_2026_EN.eventDate : form.eventDate;
  const displayLocation =
    isEn && isSeminar2026 ? SEMINAR_2026_EN.location : form.location;
  const displayPaymentMethod =
    isEn && isSeminar2026 ? SEMINAR_2026_EN.paymentMethod : form.paymentMethod || "bKash";
  const displayPaymentInstructions =
    isEn && isSeminar2026
      ? SEMINAR_2026_EN.paymentInstructions
      : form.paymentInstructions ||
        (isEn
          ? `Send ৳${form.feeAmount} to the number above and enter your sender number and TrxID below.`
          : `উপরের নাম্বারে ${form.feeAmount} টাকা পাঠিয়ে আপনার সেন্ডার নাম্বার ও ট্রানজেকশন আইডি (TrxID) নিচের ঘরে প্রদান করুন।`);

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
  const [categoryIdx, setCategoryIdx] = useState(0);
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [idType, setIdType] = useState<"" | "nid" | "student_id">("student_id");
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

  const inputCls =
    "h-11 rounded-xl bg-white border-slate-200/90 text-slate-900 placeholder:text-slate-400/70 placeholder:font-normal focus-visible:border-[#0f5132] focus-visible:ring-[#0f5132]/15 transition-colors";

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
      toast.error(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not process image."
            : "ইমেজ আপলোড করা যায়নি।"
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCopyPayment = async () => {
    if (!form.paymentNumber) return;
    try {
      await navigator.clipboard.writeText(form.paymentNumber);
      setCopiedPayment(true);
      toast.success(isEn ? "bKash number copied!" : "বিকাশ নাম্বার কপি হয়েছে!");
      setTimeout(() => setCopiedPayment(false), 2000);
    } catch {
      toast.error(isEn ? "Copy failed. Please copy manually." : "কপি করা যায়নি।");
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      toast.success(isEn ? "Registration code copied!" : "রেজিস্ট্রেশন কোড কপি হয়েছে!");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const selectedCategory =
      bnEligibility[categoryIdx] ?? eligibilityList[categoryIdx] ?? "";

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
          category: selectedCategory,
          photoDataUrl,
          idType: form.showIdCard && idCardDataUrl ? idType : "",
          idNumber: "",
          idCardDataUrl: form.showIdCard ? idCardDataUrl : "",
          notes,
          senderNumber,
          transactionId,
        },
      });
      setReceipt({
        bookingCode: res.bookingCode,
        formTitle: displayTitle,
        feeAmount: res.feeAmount,
        paymentMethod: res.paymentMethod,
        paymentNumber: res.paymentNumber,
        fullName: res.fullName,
        phone: res.phone,
        institution: res.institution,
      });
      toast.success(
        isEn
          ? "Registration submitted successfully!"
          : "আপনার নিবন্ধন সফলভাবে গৃহীত হয়েছে!"
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not submit registration. Please try again."
            : "নিবন্ধন জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।";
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
    setIdCardDataUrl("");
    setSenderNumber("");
    setTransactionId("");
    setNotes("");
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f6] text-slate-900 antialiased selection:bg-[#0f5132]/15 selection:text-[#0f5132]">
      <Toaster richColors position="top-center" />

      {/* Standalone Minimal Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b3b24]/95 backdrop-blur-md text-white print:hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#d4af37] to-[#b59024] text-[#0b3b24] flex items-center justify-center font-extrabold text-xs shadow-xs shrink-0">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold tracking-tight truncate text-white">
                {displayOrganizer || (isEn ? "Event Registration" : "অনলাইন নিবন্ধন")}
              </p>
              <p className="text-[10px] text-emerald-200/75 hidden sm:block">
                {isEn ? "Official Online Registration Portal" : "অফিসিয়াল অনলাইন নিবন্ধন পোর্টাল"}
              </p>
            </div>
          </div>

          {/* Language Toggle (Default EN, switchable to বাংলা) */}
          <div className="inline-flex items-center rounded-full border border-white/15 bg-white/10 p-0.5 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setLang("en")}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-all",
                lang === "en"
                  ? "bg-white text-[#0b3b24] shadow-xs"
                  : "text-white/80 hover:text-white"
              )}
            >
              <Globe className="h-3 w-3" />
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang("bn")}
              className={cn(
                "rounded-full px-3 py-1 font-semibold transition-all",
                lang === "bn"
                  ? "bg-white text-[#0b3b24] shadow-xs"
                  : "text-white/80 hover:text-white"
              )}
            >
              বাংলা
            </button>
          </div>
        </div>
      </header>

      {/* Executive Landing Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#082f1d] via-[#0d462b] to-[#115937] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #d4af37 0%, transparent 45%), radial-gradient(circle at 85% 30%, #34d399 0%, transparent 40%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-20 md:pt-14 md:pb-24">
          <div className="flex flex-wrap items-center gap-2.5 mb-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d4af37] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#082f1d] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              {isClosed
                ? isEn
                  ? "Registration Closed"
                  : "নিবন্ধন বন্ধ"
                : isEn
                  ? "Registration Open"
                  : "নিবন্ধন চলছে"}
            </span>
            {displayOrganizer && (
              <span className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-emerald-50">
                {isEn ? "Organized by: " : "আয়োজনে: "}
                {displayOrganizer}
              </span>
            )}
          </div>

          <h1 className="max-w-4xl text-2xl sm:text-4xl md:text-[2.65rem] font-extrabold leading-[1.2] tracking-tight text-white">
            {displayTitle}
          </h1>

          {displayTheme && (
            <div className="mt-5 max-w-4xl rounded-2xl border border-[#d4af37]/30 bg-white/[0.06] px-5 py-4 backdrop-blur-xs">
              <p className="text-xs sm:text-sm md:text-[15px] leading-relaxed text-emerald-50/95">
                <span className="font-semibold text-[#f3d46b] uppercase tracking-wider text-[11px] mr-2">
                  {isEn ? "Theme:" : "মূল প্রতিপাদ্য:"}
                </span>
                “{displayTheme}”
              </p>
            </div>
          )}

          {displayDescription && (
            <p className="mt-4 max-w-3xl text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              {displayDescription}
            </p>
          )}

          <div className="mt-7 flex flex-wrap gap-3 text-xs sm:text-sm">
            {displayDate && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-emerald-50">
                <Calendar className="h-4 w-4 text-[#f3d46b]" />
                <span>{displayDate}</span>
              </div>
            )}
            {displayLocation && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-emerald-50">
                <MapPin className="h-4 w-4 text-[#f3d46b]" />
                <span>{displayLocation}</span>
              </div>
            )}
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#d4af37]/45 bg-[#d4af37]/15 px-4 py-2 font-bold text-[#f7de83]">
              <CreditCard className="h-4 w-4" />
              <span>
                {form.feeAmount > 0
                  ? isEn
                    ? `Registration Fee: ৳${form.feeAmount}`
                    : `নিবন্ধন ফি: ${form.feeAmount} টাকা`
                  : isEn
                    ? "Free Registration"
                    : "বিনামূল্যে নিবন্ধন"}
              </span>
            </div>
            {form.seatLimit && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-emerald-50">
                <Users className="h-4 w-4 text-[#f3d46b]" />
                <span>
                  {isEn ? "Seats: " : "আসন: "}
                  {form.submissionCount} / {form.seatLimit}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Two-Column Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 -mt-10 pb-20 relative z-10">
        {receipt ? (
          /* Success Digital Registration Slip */
          <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200/80 bg-white p-6 sm:p-10 shadow-xl shadow-slate-900/5">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs font-semibold text-emerald-700">
                {isEn ? "Registration Received" : "নিবন্ধন সফলভাবে গৃহীত হয়েছে"}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-slate-900">
                {isEn ? "Thank You for Registering!" : "জাযাকাল্লাহু খাইরান!"}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
                {isEn
                  ? "Your submission has been recorded. Our team will verify your payment and confirm your registration shortly."
                  : "আপনার আবেদনটি আমাদের সিস্টেমে সংরক্ষিত হয়েছে। পেমেন্ট যাচাই শেষে আপনার নিবন্ধন চূড়ান্ত করা হবে।"}
              </p>
            </div>

            <div className="mt-6 rounded-2xl border border-dashed border-[#0f5132]/30 bg-[#0f5132]/[0.04] p-5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                {isEn ? "Registration Code" : "আপনার নিবন্ধন কোড"}
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-widest text-[#0f5132]">
                  {receipt.bookingCode}
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-9 w-9 rounded-xl print:hidden"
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
              <p className="mt-2 text-xs text-slate-500">
                {isEn
                  ? "Please save or print this code and present it at the seminar check-in desk."
                  : "সেমিনারের দিন উপস্থিতির সময় এই কোডটি সংরক্ষণ করে দেখাবেন।"}
              </p>
            </div>

            <dl className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/50 text-sm">
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">{isEn ? "Program" : "প্রোগ্রাম"}</dt>
                <dd className="font-semibold text-right text-slate-900">{receipt.formTitle}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">{isEn ? "Full Name" : "আবেদনকারীর নাম"}</dt>
                <dd className="font-semibold text-right text-slate-900">{receipt.fullName}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">{isEn ? "Mobile Number" : "মোবাইল নাম্বার"}</dt>
                <dd className="font-mono font-semibold text-right text-slate-900">
                  {receipt.phone}
                </dd>
              </div>
              {receipt.institution && (
                <div className="flex justify-between gap-4 px-4 py-3">
                  <dt className="text-slate-500">{isEn ? "Institution" : "প্রতিষ্ঠান"}</dt>
                  <dd className="font-medium text-right text-slate-800">{receipt.institution}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">{isEn ? "Fee" : "নিবন্ধন ফি"}</dt>
                <dd className="font-bold text-right text-[#0f5132]">
                  {receipt.feeAmount > 0
                    ? isEn
                      ? `৳${receipt.feeAmount}`
                      : `৳${receipt.feeAmount} টাকা`
                    : isEn
                      ? "Free"
                      : "বিনামূল্যে"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">{isEn ? "Status" : "স্ট্যাটাস"}</dt>
                <dd className="font-semibold text-amber-600">
                  {isEn ? "Pending Verification" : "যাচাইকরণ প্রক্রিয়াধীন"}
                </dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 print:hidden">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => window.print()}
              >
                <Printer className="mr-2 h-4 w-4" />
                {isEn ? "Print / Save Slip" : "স্লিপ প্রিন্ট / সেভ করুন"}
              </Button>
              <Button
                type="button"
                className="rounded-xl bg-[#0f5132] hover:bg-[#0c4228]"
                onClick={resetForm}
              >
                {isEn ? "Register Another Person" : "আরেকটি নিবন্ধন করুন"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:gap-8 lg:grid-cols-[0.95fr_1.25fr] items-start">
            {/* Left Column: Eligibility + Payment Card */}
            <div className="space-y-6 lg:sticky lg:top-20">
              {eligibilityList.length > 0 && (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0f5132]/10 text-[#0f5132]">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {isEn ? "Who Can Register" : "যারা নিবন্ধন করতে পারবেন"}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {isEn ? "Eligibility criteria & categories" : "অংশগ্রহণের যোগ্যতা ও ক্যাটাগরি"}
                      </p>
                    </div>
                  </div>
                  <ol className="mt-4 space-y-3.5">
                    {eligibilityList.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-[13.5px] leading-relaxed">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0f5132] text-white text-xs font-bold">
                          {idx + 1}
                        </span>
                        <span className="text-slate-700">{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {form.feeAmount > 0 && (
                <div className="rounded-3xl border border-pink-200/70 bg-gradient-to-br from-pink-50/70 via-white to-rose-50/40 p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-pink-100">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E2136E] text-white shadow-sm">
                        <Smartphone className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          {isEn ? "Registration Fee & Payment" : "নিবন্ধন ফি ও পেমেন্ট"}
                        </h2>
                        <p className="text-xs text-slate-500">{displayPaymentMethod}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#E2136E] px-3.5 py-1 text-sm font-extrabold text-white shadow-xs">
                      ৳ {form.feeAmount}
                    </span>
                  </div>

                  {form.paymentNumber && (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-pink-200/80 bg-white px-4 py-3.5">
                      <div>
                        <p className="text-[11px] font-medium text-slate-400">
                          {displayPaymentMethod} {isEn ? "Number (Send Money)" : "নাম্বার (সেন্ড মানি)"}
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
                        className="rounded-xl border-pink-200 hover:bg-pink-50 text-[#E2136E] font-semibold"
                      >
                        {copiedPayment ? (
                          <>
                            <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                            {isEn ? "Copied" : "কপি হয়েছে"}
                          </>
                        ) : (
                          <>
                            <Copy className="mr-1.5 h-4 w-4" />
                            {isEn ? "Copy" : "কপি করুন"}
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  <p className="mt-4 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                    {displayPaymentInstructions}
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Clean Executive Registration Form */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xl shadow-slate-900/[0.04]">
              <div className="pb-5 border-b border-slate-100">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {isEn ? "Registration Form" : "নিবন্ধন ফরম"}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-500">
                  {isEn
                    ? "Fill in your details accurately below. Fields marked with * are required."
                    : "নিচের তথ্যগুলো সঠিকভাবে পূরণ করে সাবমিট করুন। তারকাচিহ্নিত (*) ঘরগুলো আবশ্যক।"}
                </p>
              </div>

              {isClosed ? (
                <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
                  <AlertCircle className="mx-auto mb-2.5 h-8 w-8 text-amber-600" />
                  <h3 className="font-bold text-amber-900">
                    {seatsFull
                      ? isEn
                        ? "All Seats Are Full"
                        : "আসন সংখ্যা পূর্ণ হয়ে গেছে"
                      : isEn
                        ? "Registration Is Currently Closed"
                        : "নিবন্ধন বর্তমানে বন্ধ রয়েছে"}
                  </h3>
                  <p className="mt-1 text-sm text-amber-800/80">
                    {isEn
                      ? "New submissions are no longer being accepted for this event."
                      : "এই প্রোগ্রামের জন্য নতুন নিবন্ধন গ্রহণ বর্তমানে বন্ধ আছে।"}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                    >
                      <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName" className="text-xs font-semibold text-slate-700">
                      {isEn ? "Full Name" : "নাম"} <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                      <Input
                        id="fullName"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isEn ? "Enter your full name" : "আপনার পূর্ণ নাম লিখুন"}
                        className={cn(inputCls, "pl-10")}
                      />
                    </div>
                  </div>

                  {/* Father Name (shown only if enabled in Admin) */}
                  {form.showFatherName && (
                    <div className="space-y-1.5">
                      <Label htmlFor="fatherName" className="text-xs font-semibold text-slate-700">
                        {isEn ? "Father's Name" : "পিতার নাম"}{" "}
                        <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Users className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                        <Input
                          id="fatherName"
                          required
                          value={fatherName}
                          onChange={(e) => setFatherName(e.target.value)}
                          placeholder={
                            isEn ? "Enter your father's name" : "আপনার পিতার নাম লিখুন"
                          }
                          className={cn(inputCls, "pl-10")}
                        />
                      </div>
                    </div>
                  )}

                  {/* Address (shown right here if enabled in Admin) */}
                  {form.showAddress && (
                    <div className="space-y-1.5">
                      <Label htmlFor="address" className="text-xs font-semibold text-slate-700">
                        {isEn ? "Address" : "ঠিকানা"} <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Home className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                        <Input
                          id="address"
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder={
                            isEn
                              ? "Present address / area & district"
                              : "বর্তমান ঠিকানা / এলাকা ও জেলা"
                          }
                          className={cn(inputCls, "pl-10")}
                        />
                      </div>
                    </div>
                  )}

                  {/* Mobile Number */}
                  <div className="space-y-1.5">
                    <Label htmlFor="phone" className="text-xs font-semibold text-slate-700">
                      {isEn ? "Mobile Number" : "মোবাইল নাম্বার"}{" "}
                      <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <Smartphone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                      <Input
                        id="phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className={cn(inputCls, "pl-10 font-mono")}
                      />
                    </div>
                  </div>

                  {/* Institution */}
                  {form.showInstitution && (
                    <div className="space-y-1.5">
                      <Label htmlFor="institution" className="text-xs font-semibold text-slate-700">
                        {isEn ? "Current Institution" : "যে প্রতিষ্ঠানে অধ্যয়নরত"}{" "}
                        <span className="text-rose-500">*</span>
                      </Label>
                      <div className="relative">
                        <Building2 className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                        <Input
                          id="institution"
                          required
                          value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          placeholder={
                            isEn
                              ? "University / College / Madrasa & Department"
                              : "বিশ্ববিদ্যালয় / কলেজ / মাদরাসার নাম ও বিভাগ"
                          }
                          className={cn(inputCls, "pl-10")}
                        />
                      </div>
                    </div>
                  )}

                  {/* Optional Email */}
                  {form.showEmail && (
                    <div className="space-y-1.5">
                      <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                        {isEn ? "Email Address" : "ইমেইল"}
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className={cn(inputCls, "pl-10")}
                        />
                      </div>
                    </div>
                  )}

                  {/* Category Selector */}
                  {eligibilityList.length > 0 && (
                    <div className="space-y-1.5">
                      <Label htmlFor="category" className="text-xs font-semibold text-slate-700">
                        {isEn ? "Participant Category" : "আপনার ক্যাটাগরি নির্বাচন করুন"}
                      </Label>
                      <select
                        id="category"
                        value={categoryIdx}
                        onChange={(e) => setCategoryIdx(Number(e.target.value))}
                        className="flex h-11 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#0f5132] focus:ring-2 focus:ring-[#0f5132]/15"
                      >
                        {eligibilityList.map((opt, idx) => (
                          <option key={idx} value={idx}>
                            {idx + 1}. {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Optional Photo & ID Card Uploads */}
                  {(form.showPhoto || form.showIdCard) && (
                    <div className="grid gap-4 sm:grid-cols-2 pt-1">
                      {form.showPhoto && (
                        <div className="space-y-2">
                          <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                            <Camera className="h-3.5 w-3.5 text-[#0f5132]" />
                            {isEn ? "Photo (Optional)" : "ছবি (ঐচ্ছিক)"}
                          </Label>

                          {photoDataUrl ? (
                            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-2">
                              <img
                                src={photoDataUrl}
                                alt="Photo preview"
                                className="h-12 w-12 rounded-lg object-cover border"
                              />
                              <span className="flex-1 text-xs font-medium text-emerald-800">
                                {isEn ? "Uploaded" : "যুক্ত হয়েছে"}
                              </span>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-rose-600 hover:bg-rose-50"
                                onClick={() => setPhotoDataUrl("")}
                                aria-label="Remove photo"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <label className="flex h-[74px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-3 text-xs font-medium text-slate-500 hover:border-[#0f5132] hover:text-[#0f5132] transition-colors">
                              <Upload className="h-4 w-4" />
                              <span>{isEn ? "Upload Photo" : "ছবি আপলোড করুন"}</span>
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

                      {form.showIdCard && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                              <IdCard className="h-3.5 w-3.5 text-[#0f5132]" />
                              {isEn ? "ID Card (Optional)" : "আইডি কার্ড (ঐচ্ছিক)"}
                            </Label>
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setIdType("nid")}
                                className={cn(
                                  "rounded-md px-2 py-0.5 font-semibold transition-colors",
                                  idType === "nid"
                                    ? "bg-[#0f5132] text-white"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                {isEn ? "NID" : "ভোটার আইডি"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setIdType("student_id")}
                                className={cn(
                                  "rounded-md px-2 py-0.5 font-semibold transition-colors",
                                  idType === "student_id"
                                    ? "bg-[#0f5132] text-white"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                {isEn ? "Student ID" : "স্টুডেন্ট আইডি"}
                              </button>
                            </div>
                          </div>

                          {idCardDataUrl ? (
                            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-2">
                              <img
                                src={idCardDataUrl}
                                alt="ID card preview"
                                className="h-12 w-16 rounded-lg object-cover border"
                              />
                              <span className="flex-1 text-xs font-medium text-emerald-800 truncate">
                                {idType === "nid"
                                  ? isEn
                                    ? "NID Added"
                                    : "ভোটার আইডি যুক্ত"
                                  : isEn
                                    ? "Student ID Added"
                                    : "স্টুডেন্ট আইডি যুক্ত"}
                              </span>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-rose-600 hover:bg-rose-50"
                                onClick={() => setIdCardDataUrl("")}
                                aria-label="Remove ID card"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <label className="flex h-[74px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-3 text-xs font-medium text-slate-500 hover:border-[#0f5132] hover:text-[#0f5132] transition-colors">
                              <Upload className="h-4 w-4" />
                              <span>
                                {idType === "nid"
                                  ? isEn
                                    ? "Upload Voter ID (NID)"
                                    : "ভোটার আইডি আপলোড করুন"
                                  : isEn
                                    ? "Upload Student ID"
                                    : "স্টুডেন্ট আইডি আপলোড করুন"}
                              </span>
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
                      )}
                    </div>
                  )}

                  {/* Payment Proof Section */}
                  {form.feeAmount > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                          {isEn
                            ? `Payment Verification (৳${form.feeAmount})`
                            : `পেমেন্ট ভেরিফিকেশন (${form.feeAmount} টাকা)`}
                        </h3>
                        <span className="text-[11px] font-semibold text-[#E2136E]">
                          {form.requirePaymentProof
                            ? isEn
                              ? "Required"
                              : "আবশ্যক"
                            : isEn
                              ? "Optional"
                              : "ঐচ্ছিক"}
                        </span>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="senderNumber"
                            className="text-xs font-semibold text-slate-700"
                          >
                            {isEn ? "bKash Sender Number" : "যে নাম্বার থেকে টাকা পাঠিয়েছেন"}{" "}
                            {form.requirePaymentProof && <span className="text-rose-500">*</span>}
                          </Label>
                          <Input
                            id="senderNumber"
                            type="tel"
                            required={form.requirePaymentProof && !transactionId.trim()}
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className={cn(inputCls, "h-10 font-mono")}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label
                            htmlFor="transactionId"
                            className="text-xs font-semibold text-slate-700"
                          >
                            {isEn ? "Transaction ID (TrxID)" : "ট্রানজেকশন আইডি (TrxID)"}
                          </Label>
                          <Input
                            id="transactionId"
                            value={transactionId}
                            onChange={(e) => setTransactionId(e.target.value)}
                            placeholder="e.g. 9K7A2B3C4D"
                            className={cn(inputCls, "h-10 font-mono uppercase")}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Optional Notes */}
                  <div className="space-y-1.5">
                    <Label htmlFor="notes" className="text-xs font-semibold text-slate-700">
                      {isEn ? "Additional Note (Optional)" : "অতিরিক্ত মন্তব্য (ঐচ্ছিক)"}
                    </Label>
                    <Textarea
                      id="notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={
                        isEn
                          ? "Any question or special note..."
                          : "কোনো প্রশ্ন বা বিশেষ তথ্য থাকলে লিখতে পারেন..."
                      }
                      className="rounded-xl resize-none bg-white border-slate-200/90 text-slate-900 placeholder:text-slate-400/70 placeholder:font-normal focus-visible:border-[#0f5132] focus-visible:ring-[#0f5132]/15"
                    />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={submitting || uploadingImage}
                    className="w-full h-12 rounded-xl bg-[#0f5132] hover:bg-[#0b3f26] text-white text-sm sm:text-base font-bold shadow-lg shadow-[#0f5132]/20 transition-all"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        {isEn ? "Submitting Registration..." : "নিবন্ধন জমা হচ্ছে..."}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-5 w-5" />
                        {isEn ? "Complete Registration" : "নিবন্ধন নিশ্চিত করুন"}
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Minimal Standalone Landing Footer */}
      <footer className="border-t border-slate-200/80 bg-white/80 py-5 text-center text-xs text-slate-500 print:hidden">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-medium text-slate-600">
            {displayOrganizer || "ISWDRI"} &bull; {isEn ? "Seminar Registration 2026" : "সেমিনার নিবন্ধন ২০২৬"}
          </p>
          {form.paymentNumber && (
            <p className="text-slate-500">
              {isEn ? "Helpline / bKash: " : "হেল্পলাইন / বিকাশ: "}
              <span className="font-mono font-semibold text-slate-700">{form.paymentNumber}</span>
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
