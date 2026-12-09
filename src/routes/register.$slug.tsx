import { useEffect, useMemo, useRef, useState } from "react";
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
  RotateCcw,
  IdCard,
  X,
  Upload,
  Globe,
  FileCheck2,
  BookOpen,
  Award,
  UtensilsCrossed,
  ArrowRight,
  Quote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { SearchableSelect } from "@/components/SearchableSelect";
import bdLocationsData from "@/data/bd-locations.json";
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
        ? "Day-Long Intellectual Seminar & Training Workshop 2027 — Registration"
        : `${loaderData.title} — Registration`,
      description: isSeminar2026
        ? "Online registration for the Day-Long Intellectual Seminar & Training Workshop 2027, jointly organized by Payam-e-Insaniyat Bangladesh and Bangladesh Jamiatul Musliheen."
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
        <Button asChild className="mt-6 rounded-xl bg-[#5e1f10] hover:bg-[#47160b]">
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
  previousInstitution: string;
  address: string;
  photoUrl: string | null;
}

const SEMINAR_2026_EN = {
  title: "Day-Long Intellectual Seminar & Training Workshop 2027",
  theme:
    "Building a unified stream of scattered Islamic efforts and the role of madrasa-background general students in addressing intellectual apostasy (Fikri Irtidad) and contemporary ideological challenges",
  organizer: "Payam-e-Insaniyat Bangladesh & Bangladesh Jamiatul Musliheen",
  description:
    "A specialized day-long intellectual seminar and practical training workshop designed to build ideological clarity, research capability, and collaborative leadership among emerging scholars and university students.",
  eventDate: "2027",
  location: "Dhaka, Bangladesh",
  paymentMethod: "bKash / Nagad / Rocket",
  paymentInstructions:
    "Send Money of ৳200 via bKash, Nagad, or Rocket to the personal number above, then enter your sender number and Transaction ID (TrxID) in the form to confirm your seat.",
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
  const [previousInstitution, setPreviousInstitution] = useState("");
  const [divisionEn, setDivisionEn] = useState("");
  const [districtEn, setDistrictEn] = useState("");
  const [thanaEn, setThanaEn] = useState("");
  const [villageArea, setVillageArea] = useState("");
  const [categoryIdx, setCategoryIdx] = useState(0);

  const normalizeBdPhone = (raw: string) => {
    const bnDigits = "০১২৩৪৫৬৭৮৯";
    const ascii = raw
      .replace(/[০-৯]/g, (d) => String(bnDigits.indexOf(d)))
      .replace(/[\s\-()]/g, "");
    if (ascii.startsWith("+880")) return `0${ascii.slice(4)}`;
    if (ascii.startsWith("880")) return `0${ascii.slice(3)}`;
    return ascii;
  };

  const isValidBdPhone = (raw: string) => /^01[3-9]\d{8}$/.test(normalizeBdPhone(raw));
  const phoneNormalized = normalizeBdPhone(phone);
  const phoneInvalid = phone.trim().length > 0 && !isValidBdPhone(phone);

  const divisionOptions = useMemo(() => {
    const seen = new Map<string, { en: string; bn: string }>();
    for (const d of bdLocationsData) {
      if (!seen.has(d.divisionEn)) {
        seen.set(d.divisionEn, { en: d.divisionEn, bn: d.divisionBn });
      }
    }
    return Array.from(seen.values()).map((div) => ({
      value: div.en,
      label: isEn ? div.en : div.bn,
      searchText: `${div.en} ${div.bn}`,
    }));
  }, [isEn]);

  const selectedDistrict = useMemo(
    () => bdLocationsData.find((d) => d.en === districtEn) ?? null,
    [districtEn]
  );

  const districtOptions = useMemo(
    () =>
      bdLocationsData
        .filter((d) => !divisionEn || d.divisionEn === divisionEn)
        .map((d) => ({
          value: d.en,
          label: isEn ? d.en : d.bn,
          searchText: `${d.en} ${d.bn}`,
        })),
    [divisionEn, isEn]
  );

  const thanaOptions = useMemo(
    () =>
      (selectedDistrict?.thanas ?? []).map((t) => ({
        value: t.en,
        label: isEn ? t.en : t.bn,
        searchText: `${t.en} ${t.bn}`,
      })),
    [selectedDistrict, isEn]
  );
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [idType, setIdType] = useState<"" | "nid" | "student_id">("student_id");
  const [idCardDataUrl, setIdCardDataUrl] = useState("");
  const [paymentChannel, setPaymentChannel] = useState<"bKash" | "Nagad" | "Rocket">("bKash");
  const [senderNumber, setSenderNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPayment, setCopiedPayment] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [formHighlighted, setFormHighlighted] = useState(false);
  const [submitBtnInView, setSubmitBtnInView] = useState(false);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  const formRef = useRef<HTMLFormElement | null>(null);
  const submitBtnRef = useRef<HTMLButtonElement | null>(null);

  const isFormReadyToSubmit =
    fullName.trim().length >= 2 &&
    (!form.showFatherName || fatherName.trim().length > 0) &&
    (!form.showAddress ||
      (Boolean(divisionEn) &&
        Boolean(districtEn) &&
        Boolean(thanaEn) &&
        villageArea.trim().length > 0)) &&
    isValidBdPhone(phone) &&
    (!form.showInstitution || institution.trim().length > 0) &&
    (!form.showPhoto || Boolean(photoDataUrl)) &&
    (form.feeAmount === 0 ||
      !form.requirePaymentProof ||
      Boolean(senderNumber.trim() || transactionId.trim()));

  useEffect(() => {
    if (isClosed || receipt) {
      setSubmitBtnInView(true);
      return;
    }
    const el = submitBtnRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setSubmitBtnInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isClosed, receipt]);

  const scrollToRegistrationForm = (focusFieldId = "fullName") => {
    const target = document.getElementById("registration-form");
    if (!target) return;

    const headerOffset = 72;
    const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });

    setFormHighlighted(true);
    window.setTimeout(() => {
      document.getElementById(focusFieldId)?.focus({ preventScroll: true });
    }, 520);
    window.setTimeout(() => {
      setFormHighlighted(false);
    }, 1500);
  };

  const handleScrollToForm = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    scrollToRegistrationForm("fullName");
  };

  const handleFloatingAction = () => {
    if (isFormReadyToSubmit) {
      formRef.current?.requestSubmit();
      return;
    }

    // Find first missing required field so user lands right where needed
    let focusId = "fullName";
    if (fullName.trim().length < 2) {
      focusId = "fullName";
    } else if (form.showFatherName && !fatherName.trim()) {
      focusId = "fatherName";
    } else if (form.showAddress && !divisionEn) {
      focusId = "address-division";
    } else if (form.showAddress && !districtEn) {
      focusId = "address-district";
    } else if (form.showAddress && !thanaEn) {
      focusId = "address-thana";
    } else if (form.showAddress && !villageArea.trim()) {
      focusId = "address-village";
    } else if (!isValidBdPhone(phone)) {
      focusId = "phone";
    } else if (form.showInstitution && !institution.trim()) {
      focusId = "institution";
    } else if (form.showPhoto && !photoDataUrl) {
      focusId = "selfie-capture-btn";
    } else if (form.feeAmount > 0 && form.requirePaymentProof && !senderNumber.trim() && !transactionId.trim()) {
      focusId = "senderNumber";
    }

    scrollToRegistrationForm(focusId);
    toast.info(
      form.showPhoto && !photoDataUrl && focusId === "selfie-capture-btn"
        ? isEn
          ? "Please take a live selfie photo to submit."
          : "সাবমিট করার আগে অনুগ্রহ করে সরাসরি একটি সেলফি তুলুন।"
        : isEn
          ? "Please fill in the registration form first."
          : "অনুগ্রহ করে আগে নিবন্ধন ফর্মটি পূরণ করুন।"
    );
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const selfieFallbackInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraOpen) return;
    let cancelled = false;

    const startStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 720 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch {
        if (!cancelled) {
          stopCamera();
          toast.error(
            isEn
              ? "Camera access unavailable. Opening device camera..."
              : "ক্যামেরা চালু করা যায়নি। ডিভাইস ক্যামেরা খোলা হচ্ছে..."
          );
          selfieFallbackInputRef.current?.click();
        }
      }
    };

    startStream();
    return () => {
      cancelled = true;
    };
  }, [cameraOpen]);

  const openSelfieCamera = () => {
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      setCameraReady(false);
      setCameraOpen(true);
    } else {
      selfieFallbackInputRef.current?.click();
    }
  };

  const captureSelfie = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxDim = 600;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror horizontally to match the selfie viewfinder
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    setPhotoDataUrl(dataUrl);
    stopCamera();
    toast.success(isEn ? "Selfie captured!" : "সেলফি তোলা হয়েছে!");
  };

  const inputCls =
    "h-11 rounded-xl bg-white border-stone-200/90 text-slate-900 placeholder:text-slate-400/70 placeholder:font-normal focus-visible:border-[#5e1f10] focus-visible:ring-[#5e1f10]/15 transition-colors";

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
      toast.success(isEn ? "Payment number copied!" : "পেমেন্ট নাম্বার কপি হয়েছে!");
      setTimeout(() => setCopiedPayment(false), 2000);
    } catch {
      toast.error(isEn ? "Copy failed. Please copy manually." : "কপি করা যায়নি।");
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      toast.success(isEn ? "Serial number copied!" : "সিরিয়াল নম্বর কপি হয়েছে!");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    let composedAddress = "";
    if (form.showAddress) {
      if (!divisionEn) {
        const msg = isEn
          ? "Please select your division."
          : "অনুগ্রহ করে আপনার বিভাগ নির্বাচন করুন।";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      if (!districtEn) {
        const msg = isEn
          ? "Please select your district."
          : "অনুগ্রহ করে আপনার জেলা নির্বাচন করুন।";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      if (!thanaEn) {
        const msg = isEn
          ? "Please select your upazila / thana."
          : "অনুগ্রহ করে আপনার থানা / উপজেলা নির্বাচন করুন।";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      if (!villageArea.trim()) {
        const msg = isEn
          ? "Please enter your village / area name."
          : "অনুগ্রহ করে আপনার গ্রাম / এলাকার নাম লিখুন।";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      const distObj = bdLocationsData.find((d) => d.en === districtEn);
      const thanaObj = distObj?.thanas.find((t) => t.en === thanaEn);
      const divLabel = distObj ? (isEn ? distObj.divisionEn : distObj.divisionBn) : divisionEn;
      const distLabel = distObj ? (isEn ? distObj.en : distObj.bn) : districtEn;
      const thanaLabel = thanaObj ? (isEn ? thanaObj.en : thanaObj.bn) : thanaEn;
      composedAddress = [villageArea.trim(), thanaLabel, distLabel, divLabel]
        .filter(Boolean)
        .join(", ");
    }

    if (!isValidBdPhone(phone)) {
      const msg = isEn
        ? "Please enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX)."
        : "অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)।";
      setErrorMsg(msg);
      toast.error(msg);
      document.getElementById("phone")?.focus();
      return;
    }

    if (form.showPhoto && !photoDataUrl) {
      const msg = isEn
        ? "Please take a live selfie photo before submitting."
        : "সাবমিট করার আগে অনুগ্রহ করে সরাসরি একটি সেলফি ছবি তুলুন।";
      setErrorMsg(msg);
      toast.error(msg);
      document.getElementById("selfie-capture-btn")?.focus();
      return;
    }

    setSubmitting(true);

    const selectedCategory =
      bnEligibility[categoryIdx] ?? eligibilityList[categoryIdx] ?? "";

    try {
      const res = await submitFn({
        data: {
          formId: form.id,
          fullName,
          fatherName,
          phone: phoneNormalized,
          email,
          institution,
          previousInstitution,
          address: composedAddress,
          category: selectedCategory,
          photoDataUrl,
          idType: form.showIdCard && idCardDataUrl ? idType : "",
          idNumber: "",
          idCardDataUrl: form.showIdCard ? idCardDataUrl : "",
          notes,
          paymentMethod: paymentChannel,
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
        previousInstitution: previousInstitution.trim(),
        address: composedAddress,
        photoUrl: res.photoUrl ?? (photoDataUrl || null),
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
    setPreviousInstitution("");
    setDivisionEn("");
    setDistrictEn("");
    setThanaEn("");
    setVillageArea("");
    setPhotoDataUrl("");
    setIdType("student_id");
    setIdCardDataUrl("");
    setSenderNumber("");
    setTransactionId("");
    setNotes("");
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#faf8f5] text-slate-900 antialiased selection:bg-[#5e1f10]/15 selection:text-[#5e1f10]">
      <Toaster richColors position="top-center" />

      {/* Standalone Minimal Top Header (Crisp Frosted White) */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md text-slate-900 print:hidden">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 min-h-14 py-2 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="/images/seminar-logo.jpg"
              alt={isEn ? "Seminar Registration Logo" : "সেমিনার নিবন্ধন লোগো"}
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-full object-cover ring-1 ring-stone-200/90 shadow-xs shrink-0 bg-white"
            />
            <div className="min-w-0">
              <p className="text-[11.5px] sm:text-sm font-bold leading-tight tracking-tight text-slate-900">
                {isEn ? "Official Online Registration Portal" : "অফিসিয়াল অনলাইন নিবন্ধন পোর্টাল"}
              </p>
              <p className="text-[10px] text-slate-500 hidden sm:block leading-tight mt-0.5">
                {isSeminar2026
                  ? isEn
                    ? "Intellectual Seminar & Training Workshop 2027"
                    : "বুদ্ধিবৃত্তিক সেমিনার ও প্রশিক্ষণ কর্মশালা ২০২৭"
                  : displayOrganizer || ""}
              </p>
            </div>
          </div>

          {/* Language Toggle (Default EN, switchable to বাংলা) */}
          <div className="inline-flex items-center rounded-full border border-stone-200 bg-stone-100/90 p-0.5 text-[11px] sm:text-xs shrink-0">
            <button
              type="button"
              onClick={() => setLang("en")}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1 font-semibold transition-all",
                lang === "en"
                  ? "bg-[#5e1f10] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Globe className="h-3 w-3" />
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang("bn")}
              className={cn(
                "rounded-full px-2.5 sm:px-3 py-1 font-semibold transition-all",
                lang === "bn"
                  ? "bg-[#5e1f10] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              বাংলা
            </button>
          </div>
        </div>
      </header>

      {/* Royal Joint Organizers Banner (Color-matched to Poster: Deep Maroon & Gold) */}
      {isSeminar2026 && (
        <section
          className={cn(
            "relative overflow-hidden border-y border-[#d4af37]/50 bg-gradient-to-r from-[#451409] via-[#5e1f10] to-[#451409] text-white shadow-lg",
            receipt && "print:hidden"
          )}
        >
          <style>{`
            @keyframes iswdriGoldSheen {
              0% { transform: translateX(-120%); }
              55%, 100% { transform: translateX(220%); }
            }
            @keyframes iswdriFadeRise {
              from { opacity: 0; transform: translateY(8px); }
              to { opacity: 1; transform: translateY(0); }
            }
          `}</style>

          {/* Subtle Animated Golden Light Sweep along Top Edge */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-[#d4af37]/25">
            <div
              className="h-full w-1/3 bg-gradient-to-r from-transparent via-[#ffe27a] to-transparent"
              style={{ animation: "iswdriGoldSheen 6s ease-in-out infinite" }}
            />
          </div>

          {/* Ambient Radial Warmth */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(ellipse at 50% 0%, #f5c82e 0%, transparent 65%)",
            }}
          />

          <div
            className="relative mx-auto max-w-6xl px-3.5 sm:px-6 py-3.5 sm:py-5"
            style={{ animation: "iswdriFadeRise 0.65s ease-out both" }}
          >
            {/* Centered "আয়োজনে" / "Jointly Organized By" Heading */}
            <div className="flex items-center justify-center gap-3 mb-2.5 sm:mb-3">
              <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#f5c82e]/70" />
              <span className="text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase text-amber-50/95">
                {isEn ? "Jointly Organized By" : "আয়োজনে"}
              </span>
              <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#f5c82e]/70" />
            </div>

            {/* Two-Column Symmetrical Organizations Grid */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-6 text-center">
              {/* Left Organization: Payam-e-Insaniyat Bangladesh */}
              <div className="group px-2 py-0.5 transition-transform duration-300 hover:-translate-y-0.5">
                <h2 className="text-base sm:text-xl md:text-[22px] font-extrabold tracking-tight text-[#ffd84d] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] leading-snug">
                  {isEn ? "Payam-e-Insaniyat Bangladesh" : "পয়ামে ইনসানিয়াত বাংলাদেশ"}
                </h2>
                <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs md:text-[13px] font-medium text-amber-50/90 leading-relaxed">
                  {isEn
                    ? "Dawah Organization Founded by Hazrat Abul Hasan Ali Nadwi (Rah.)"
                    : "হযরত আবুল হাসান আলী নদভী রহ. প্রতিষ্ঠিত দাওয়াতী সংগঠন"}
                </p>
              </div>

              {/* Center Divider (Vertical on Desktop, Horizontal on Mobile) */}
              <div className="hidden md:block w-[2px] h-12 rounded-full bg-gradient-to-b from-transparent via-[#ffd84d]/80 to-transparent" />
              <div className="md:hidden h-px w-2/3 mx-auto bg-gradient-to-r from-transparent via-[#ffd84d]/55 to-transparent" />

              {/* Right Organization: Bangladesh Jamiatul Musliheen */}
              <div className="group px-2 py-0.5 transition-transform duration-300 hover:-translate-y-0.5">
                <h2 className="text-base sm:text-xl md:text-[22px] font-extrabold tracking-tight text-[#ffd84d] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] leading-snug">
                  {isEn ? "Bangladesh Jamiatul Musliheen" : "বাংলাদেশ জমিয়াতুল মুছলিহীন"}
                </h2>
                <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs md:text-[13px] font-medium text-amber-50/90 leading-relaxed">
                  {isEn
                    ? "Islamic Organization Founded by Hazrat Qayed Saheb Huzur (Rah.)"
                    : "হযরত কায়েদ ছাহেব হুজুর রহ. প্রতিষ্ঠিত দ্বীনি সংগঠন"}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Clean Executive Light-Ivory Landing Hero */}
      <section
        className={cn(
          "relative overflow-hidden border-b border-stone-200/80 bg-gradient-to-b from-[#f4eee5] via-[#f9f6f1] to-[#faf8f5] text-slate-900",
          receipt && "print:hidden"
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 12% 15%, rgba(212,175,55,0.12) 0%, transparent 45%), radial-gradient(circle at 88% 25%, rgba(94,31,16,0.06) 0%, transparent 45%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-3.5 sm:px-6 py-6 sm:py-8 md:py-9">
          <div className="flex flex-wrap items-center gap-2 mb-2.5 sm:mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5e1f10]/20 bg-[#5e1f10]/[0.08] px-2.5 sm:px-3 py-0.5 text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-[#5e1f10]">
              <Sparkles className="h-3 w-3 shrink-0" />
              {isClosed
                ? isEn
                  ? "Registration Closed"
                  : "নিবন্ধন বন্ধ"
                : isEn
                  ? "Registration Open"
                  : "নিবন্ধন চলছে"}
            </span>
            {form.feeAmount > 0 && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300/80 bg-amber-50 px-2.5 sm:px-3 py-0.5 text-[11px] font-bold text-amber-900">
                {isEn ? `Fee: ৳${form.feeAmount}` : `ফি: ${form.feeAmount} টাকা`}
              </span>
            )}
          </div>

          <h1 className="max-w-3xl text-lg sm:text-3xl md:text-[34px] font-extrabold leading-snug tracking-tight text-slate-900 break-words">
            {displayTitle}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-600 font-medium">
            {displayDate && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#8a351c] shrink-0" />
                <span>{displayDate}</span>
              </span>
            )}
            {displayLocation && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#8a351c] shrink-0" />
                <span>{displayLocation}</span>
              </span>
            )}
            {form.seatLimit && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#8a351c] shrink-0" />
                <span>{form.submissionCount}/{form.seatLimit}</span>
              </span>
            )}
          </div>

          {!isClosed && !receipt && (
            <div className="mt-5 lg:hidden">
              <a
                href="#registration-form"
                onClick={handleScrollToForm}
                className="group relative inline-flex w-full sm:w-auto items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-[#d4af37]/45 bg-gradient-to-r from-[#5e1f10] via-[#762916] to-[#5e1f10] px-6 py-3 text-sm font-bold tracking-wide text-white shadow-md shadow-[#5e1f10]/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#5e1f10]/30 active:scale-[0.99]"
              >
                <span
                  className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  style={{ animation: "iswdriGoldSheen 4.5s ease-in-out infinite" }}
                />
                <span className="relative flex items-center gap-2">
                  <span>{isEn ? "Register Now" : "এখনই নিবন্ধন করুন"}</span>
                  <ArrowRight className="h-4 w-4 text-[#ffd84d] transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Main Two-Column Content */}
      <main
        className={cn(
          "flex-1 mx-auto w-full max-w-6xl px-3 sm:px-6 pt-6 sm:pt-8 pb-12 sm:pb-16 relative z-10",
          receipt && "print:mt-0 print:pt-0 print:pb-0 print:px-0"
        )}
      >
        {receipt ? (
          /* Premium Single-Page Digital Registration Pass */
          <div className="mx-auto max-w-xl overflow-hidden rounded-2xl sm:rounded-3xl border border-stone-200/90 bg-white shadow-2xl shadow-stone-900/10 print:max-w-none print:rounded-2xl print:border-slate-300 print:shadow-none">
            {/* Pass Top Royal Maroon Banner */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#451409] via-[#5e1f10] to-[#3f1308] px-4 py-5 sm:px-8 sm:py-7 text-white">
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 85% 15%, #ffd84d 0%, transparent 45%)",
                }}
              />
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffd84d] px-2.5 sm:px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#451409]">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    {isEn ? "Registration Received" : "নিবন্ধন গৃহীত হয়েছে"}
                  </span>
                  <h2 className="mt-2 sm:mt-2.5 text-base sm:text-2xl font-extrabold leading-snug tracking-tight">
                    {isEn ? "Thank You for Registering!" : "নিবন্ধনের জন্য জাযাকাল্লাহু খাইরান!"}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-amber-100/85 break-words">
                    {receipt.formTitle}
                  </p>
                </div>
                {receipt.photoUrl && (
                  <img
                    src={receipt.photoUrl}
                    alt={receipt.fullName}
                    className="h-12 w-12 sm:h-16 sm:w-16 rounded-xl sm:rounded-2xl object-cover border-2 border-[#ffd84d]/70 shadow-md shrink-0"
                  />
                )}
              </div>
            </div>

            {/* Ticket Divider with Notches */}
            <div className="relative flex items-center justify-between px-4 sm:px-8 py-4 bg-gradient-to-b from-[#faf6f0] to-white border-b border-dashed border-stone-200">
              <div className="w-full text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] sm:tracking-[0.2em] text-slate-400">
                  {isEn ? "Entry Serial Number" : "এন্ট্রি সিরিয়াল নম্বর"}
                </p>
                <div className="mt-1.5 flex items-center justify-center gap-2">
                  <span className="whitespace-nowrap font-mono text-2xl sm:text-4xl font-black tracking-[0.14em] text-[#5e1f10]">
                    {receipt.bookingCode}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 rounded-lg border-stone-200 bg-white hover:bg-stone-50 print:hidden shrink-0"
                    onClick={() => handleCopyCode(receipt.bookingCode)}
                    aria-label="Copy serial number"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-[#5e1f10]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-600" />
                    )}
                  </Button>
                </div>
                <p className="mt-1.5 text-[11px] sm:text-xs text-slate-500">
                  {receipt.feeAmount > 0
                    ? isEn
                      ? "Present this serial number at the seminar check-in desk. Payment verification is in progress."
                      : "সেমিনারের দিন গেটে এই সিরিয়াল নম্বরটি বলে এন্ট্রি চেকিং করবেন। পেমেন্ট যাচাইকরণ প্রক্রিয়াধীন।"
                    : isEn
                      ? "Please remember or save this serial number — mention it at the seminar entry gate for check-in."
                      : "অনুগ্রহ করে এই সিরিয়াল নম্বরটি মনে রাখুন বা সেভ করে রাখুন — অনুষ্ঠানের দিন গেটে এই নম্বর বলে এন্ট্রি চেকিং করবেন।"}
                </p>
              </div>
            </div>

            {/* Participant Details Grid */}
            <div className="p-4 sm:p-7 space-y-4 sm:space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-sm">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    {isEn ? "Participant Name" : "আবেদনকারীর নাম"}
                  </p>
                  <p className="mt-0.5 font-bold text-slate-900 break-words">{receipt.fullName}</p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    {isEn ? "Mobile Number" : "মোবাইল নাম্বার"}
                  </p>
                  <p className="mt-0.5 font-mono font-bold text-slate-900">{receipt.phone}</p>
                </div>

                {receipt.institution && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:col-span-2">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                      {isEn ? "Current Institution" : "বর্তমান প্রতিষ্ঠান"}
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-800 break-words">
                      {receipt.institution}
                    </p>
                  </div>
                )}

                {receipt.previousInstitution && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:col-span-2">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                      {isEn ? "Previous Madrasa" : "পূর্বের মাদরাসা"}
                    </p>
                    <p className="mt-0.5 font-medium text-slate-800 break-words">
                      {receipt.previousInstitution}
                    </p>
                  </div>
                )}

                {receipt.address && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:col-span-2">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                      {isEn ? "Address" : "ঠিকানা"}
                    </p>
                    <p className="mt-0.5 font-medium text-slate-800 break-words">
                      {receipt.address}
                    </p>
                  </div>
                )}

                {receipt.feeAmount > 0 && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                      {isEn ? "Registration Fee" : "নিবন্ধন ফি"}
                    </p>
                    <p className="mt-0.5 font-extrabold text-[#5e1f10]">
                      {isEn ? `৳${receipt.feeAmount}` : `৳${receipt.feeAmount} টাকা`}
                    </p>
                  </div>
                )}

                <div
                  className={cn(
                    "rounded-xl border px-3.5 py-2.5",
                    receipt.feeAmount > 0
                      ? "border-amber-200/70 bg-amber-50/60"
                      : "border-[#5e1f10]/15 bg-[#faf6f0] sm:col-span-2"
                  )}
                >
                  <p
                    className={cn(
                      "text-[10.5px] font-semibold uppercase tracking-wider",
                      receipt.feeAmount > 0 ? "text-amber-700/80" : "text-[#7a2815]"
                    )}
                  >
                    {isEn ? "Registration Status" : "স্ট্যাটাস"}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 font-bold",
                      receipt.feeAmount > 0 ? "text-amber-700" : "text-[#5e1f10]"
                    )}
                  >
                    {receipt.feeAmount > 0
                      ? isEn
                        ? "Pending Verification"
                        : "যাচাইকরণ প্রক্রিয়াধীন"
                      : isEn
                        ? "Successfully Recorded"
                        : "নিবন্ধন সফলভাবে গৃহীত হয়েছে"}
                  </p>
                </div>
              </div>

              {/* Organizer & Helpline Strip for Print */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-[11px] text-slate-500">
                <span className="font-medium text-slate-600">
                  {displayOrganizer || "ISWDRI"}
                </span>
                {receipt.paymentNumber && (
                  <span>
                    {isEn ? "Helpline: " : "হেল্পলাইন: "}
                    <strong className="font-mono text-slate-700">{receipt.paymentNumber}</strong>
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1 print:hidden">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl h-11 flex-1 font-semibold border-slate-200"
                  onClick={() => window.print()}
                >
                  <Printer className="mr-2 h-4 w-4" />
                  {isEn ? "Print / Save Pass" : "স্লিপ প্রিন্ট / সেভ করুন"}
                </Button>
                <Button
                  type="button"
                  className="rounded-xl h-11 flex-1 font-semibold bg-[#5e1f10] hover:bg-[#47160b] text-white"
                  onClick={resetForm}
                >
                  {isEn ? "Register Another Person" : "আরেকটি নিবন্ধন করুন"}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:gap-6 lg:gap-8 lg:grid-cols-[0.95fr_1.25fr] items-start">
            {/* Left Column: Theme + Eligibility + Payment Card */}
            <div className="min-w-0 space-y-4 sm:space-y-5 lg:sticky lg:top-20">
              {displayTheme && (
                <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-stone-200/90 bg-gradient-to-br from-white via-[#fdfbf7] to-[#f7f1e7] p-5 sm:p-6 shadow-sm">
                  <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#5e1f10] via-[#d4af37] to-[#5e1f10]" />
                  <Quote className="pointer-events-none absolute right-4 top-4 h-10 w-10 text-[#d4af37]/20" />
                  <div className="relative pl-2">
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#5e1f10]" />
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#7a2815]">
                        {isEn ? "Seminar Theme" : "মূল প্রতিপাদ্য"}
                      </p>
                    </div>
                    <blockquote className="text-[13.5px] sm:text-[15px] leading-[1.75] text-slate-800 font-semibold tracking-[-0.01em] break-words">
                      “{displayTheme}”
                    </blockquote>
                    {displayOrganizer && !isSeminar2026 && (
                      <p className="mt-3.5 pt-3 border-t border-stone-200/70 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {isEn ? "Organized by: " : "আয়োজনে: "}
                        </span>
                        {displayOrganizer}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {eligibilityList.length > 0 && (
                <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-stone-200/90 bg-white shadow-sm">
                  <div className="h-1 bg-gradient-to-r from-[#5e1f10] via-[#d4af37] to-[#5e1f10]" />
                  <div className="p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-2 pb-3.5 sm:pb-4 border-b border-stone-100">
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5e1f10] to-[#3f1308] text-[#ffd84d] shadow-xs">
                          <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900">
                            {isEn ? "Who Can Register" : "যারা নিবন্ধন করতে পারবেন"}
                          </h2>
                          <p className="text-[11px] sm:text-xs text-slate-500">
                            {isEn ? "Eligibility criteria & categories" : "অংশগ্রহণের যোগ্যতা ও ক্যাটাগরি"}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[10.5px] font-bold text-[#5e1f10]">
                        {isEn ? `${eligibilityList.length} Groups` : `${eligibilityList.length}টি ক্যাটাগরি`}
                      </span>
                    </div>

                    <ol className="mt-3.5 sm:mt-4 space-y-2.5">
                      {eligibilityList.map((item, idx) => (
                        <li
                          key={idx}
                          className="group flex items-start gap-3 rounded-xl border border-stone-200/70 bg-gradient-to-r from-[#faf7f2] to-white px-3 py-2.5 sm:px-3.5 sm:py-3 transition-all hover:border-[#5e1f10]/30 hover:shadow-xs"
                        >
                          <span className="mt-0.5 flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg bg-[#5e1f10] font-mono text-[11px] font-extrabold text-[#ffd84d] shadow-2xs">
                            0{idx + 1}
                          </span>
                          <span className="text-[12.5px] sm:text-[13.5px] font-medium leading-relaxed text-slate-800 break-words">
                            {item}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}

              {form.feeAmount === 0 && isSeminar2026 && (
                <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-stone-200/90 bg-white shadow-sm">
                  <div className="h-1 bg-gradient-to-r from-[#d4af37] via-[#5e1f10] to-[#d4af37]" />
                  <div className="p-4 sm:p-6">
                    <div className="flex items-center gap-2.5 sm:gap-3 pb-3.5 sm:pb-4 border-b border-stone-100">
                      <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 border border-amber-200/80 text-[#5e1f10]">
                        <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900">
                          {isEn ? "Program Highlights" : "কর্মশালার বিশেষত্ব ও সুবিধাসমূহ"}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500">
                          {isEn
                            ? "Exclusive inclusions for registered participants"
                            : "নিবন্ধিত অংশগ্রহণকারীদের জন্য বিশেষ আয়োজন"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 sm:mt-4 space-y-2.5">
                      <div className="flex items-start gap-3 rounded-xl border border-stone-200/70 bg-[#faf8f4]/80 p-3 transition-all hover:bg-white hover:border-[#d4af37]/70 hover:shadow-xs">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-amber-200/80 text-[#5e1f10] shadow-2xs">
                          <UtensilsCrossed className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-[13.5px] font-bold text-slate-900">
                            {isEn ? "Refreshments & Lunch" : "নাশতা ও দুপুরের খাবার"}
                          </p>
                          <p className="mt-0.5 text-[11.5px] sm:text-xs text-slate-600 leading-relaxed">
                            {isEn
                              ? "Complete hospitality arranged for all registered participants."
                              : "সকল অংশগ্রহণকারীর জন্য উন্নত নাশতা ও দুপুরের খাবারের ব্যবস্থা।"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 rounded-xl border border-stone-200/70 bg-[#faf8f4]/80 p-3 transition-all hover:bg-white hover:border-[#d4af37]/70 hover:shadow-xs">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-amber-200/80 text-[#5e1f10] shadow-2xs">
                          <BookOpen className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-[13.5px] font-bold text-slate-900">
                            {isEn ? "Selected Books & Gift Pack" : "নির্বাচিত বই ও উপহারসামগ্রী"}
                          </p>
                          <p className="mt-0.5 text-[11.5px] sm:text-xs text-slate-600 leading-relaxed">
                            {isEn
                              ? "Curated Islamic publications and scholarly seminar kit."
                              : "গবেষণাধর্মী নির্বাচিত বই ও বিশেষ উপহারসামগ্রী প্রদান।"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 rounded-xl border border-stone-200/70 bg-[#faf8f4]/80 p-3 transition-all hover:bg-white hover:border-[#d4af37]/70 hover:shadow-xs">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-amber-200/80 text-[#5e1f10] shadow-2xs">
                          <Award className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-[13.5px] font-bold text-slate-900">
                            {isEn ? "Exclusive ‘Dawah Crest’" : "বিশেষ ‘দাওয়াহ ক্রেস্ট’"}
                          </p>
                          <p className="mt-0.5 text-[11.5px] sm:text-xs text-slate-600 leading-relaxed">
                            {isEn
                              ? "Commemorative honor crest for every registered attendee."
                              : "নিবন্ধিত অংশগ্রহণকারীদের জন্য বিশেষ সম্মাননা স্মারক।"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {form.feeAmount > 0 && (
                <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-stone-200/90 bg-white shadow-sm">
                  {/* Executive Charcoal & Gold Top Bar */}
                  <div className="bg-gradient-to-r from-[#231f20] via-[#312928] to-[#231f20] px-4 py-3.5 sm:px-5 sm:py-4 text-white flex items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-white/10 border border-white/15 text-[#ffd84d]">
                        <Smartphone className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-bold leading-tight text-white">
                          {isEn ? "Registration Fee" : "নিবন্ধন ফি ও পেমেন্ট"}
                        </h2>
                        <p className="text-[11px] text-stone-300 mt-0.5 truncate">
                          {isEn ? "Mobile Banking (Send Money)" : "মোবাইল ব্যাংকিং (সেন্ড মানি)"}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-xl bg-[#ffd84d] px-3 py-1 sm:px-3.5 sm:py-1.5 text-sm sm:text-base font-black tracking-tight text-[#231f20] shadow-xs">
                      ৳{form.feeAmount}
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
                    {/* Accepted Methods: bKash, Nagad, Rocket */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2136E]/25 bg-[#E2136E]/[0.07] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold text-[#C81062]">
                        <span className="h-2 w-2 rounded-full bg-[#E2136E]" />
                        {isEn ? "bKash" : "বিকাশ"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F26522]/30 bg-[#F26522]/[0.08] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold text-[#D94E0F]">
                        <span className="h-2 w-2 rounded-full bg-[#F26522]" />
                        {isEn ? "Nagad" : "নগদ"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8C3494]/25 bg-[#8C3494]/[0.07] px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-bold text-[#7A2982]">
                        <span className="h-2 w-2 rounded-full bg-[#8C3494]" />
                        {isEn ? "Rocket" : "রকেট"}
                      </span>
                    </div>

                    {/* Number Copy Box */}
                    {form.paymentNumber && (
                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 sm:px-4 py-3 sm:py-3.5">
                        <div className="min-w-0">
                          <p className="text-[10.5px] sm:text-[11px] font-medium text-slate-500">
                            {isEn
                              ? "Personal Number (bKash / Nagad / Rocket)"
                              : "পার্সোনাল নাম্বার (বিকাশ / নগদ / রকেট)"}
                          </p>
                          <p className="mt-0.5 font-mono text-base sm:text-xl font-extrabold tracking-wide sm:tracking-wider text-slate-900 break-all">
                            {form.paymentNumber}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCopyPayment}
                          className="h-9 shrink-0 whitespace-nowrap rounded-xl border-[#5e1f10]/25 bg-white hover:bg-[#5e1f10] hover:text-white text-[#5e1f10] text-xs sm:text-sm font-semibold transition-colors"
                        >
                          {copiedPayment ? (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5" />
                              {isEn ? "Copied" : "কপি হয়েছে"}
                            </>
                          ) : (
                            <>
                              <Copy className="mr-1.5 h-3.5 w-3.5" />
                              {isEn ? "Copy" : "কপি"}
                            </>
                          )}
                        </Button>
                      </div>
                    )}

                    <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                      {displayPaymentInstructions}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Clean Executive Registration Form */}
            <div
              id="registration-form"
              className={cn(
                "min-w-0 scroll-mt-20 rounded-2xl sm:rounded-3xl border bg-white p-4 sm:p-7 md:p-8 shadow-xl shadow-slate-900/[0.04] transition-all duration-500",
                formHighlighted
                  ? "border-[#d4af37] ring-4 ring-[#d4af37]/25"
                  : "border-slate-200/80"
              )}
            >
              <div className="pb-4 sm:pb-5 border-b border-slate-100">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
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
                <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-5">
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

                  {/* Cascading Address: Division -> District -> Upazila/Thana -> Village/Area */}
                  {form.showAddress && (
                    <div className="space-y-3 rounded-xl sm:rounded-2xl border border-slate-200/75 bg-slate-50/50 p-3.5 sm:p-4">
                      <div className="flex items-center gap-1.5">
                        <Home className="h-3.5 w-3.5 text-[#5e1f10] shrink-0" />
                        <span className="text-xs font-bold text-slate-800">
                          {isEn ? "Address" : "ঠিকানা"}{" "}
                          <span className="text-rose-500">*</span>
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 min-w-0">
                          <Label
                            htmlFor="address-division"
                            className="text-[11.5px] font-semibold text-slate-600"
                          >
                            {isEn ? "Division" : "বিভাগ"}{" "}
                            <span className="text-rose-500">*</span>
                          </Label>
                          <SearchableSelect
                            id="address-division"
                            options={divisionOptions}
                            value={divisionEn}
                            onChange={(val) => {
                              setDivisionEn(val);
                              setDistrictEn("");
                              setThanaEn("");
                            }}
                            placeholder={isEn ? "Select division" : "বিভাগ নির্বাচন করুন"}
                            searchPlaceholder={
                              isEn ? "Search division..." : "বিভাগ খুঁজুন (বাংলা / English)..."
                            }
                            emptyText={
                              isEn ? "No division found" : "কোনো বিভাগ পাওয়া যায়নি"
                            }
                          />
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <Label
                            htmlFor="address-district"
                            className="text-[11.5px] font-semibold text-slate-600"
                          >
                            {isEn ? "District" : "জেলা"}{" "}
                            <span className="text-rose-500">*</span>
                          </Label>
                          <SearchableSelect
                            id="address-district"
                            options={districtOptions}
                            value={districtEn}
                            onChange={(val) => {
                              setDistrictEn(val);
                              setThanaEn("");
                            }}
                            disabled={!divisionEn}
                            placeholder={
                              !divisionEn
                                ? isEn
                                  ? "Select division first"
                                  : "আগে বিভাগ নির্বাচন করুন"
                                : isEn
                                  ? "Select district"
                                  : "জেলা নির্বাচন করুন"
                            }
                            searchPlaceholder={
                              isEn ? "Search district..." : "জেলা খুঁজুন (বাংলা / English)..."
                            }
                            emptyText={
                              isEn ? "No district found" : "কোনো জেলা পাওয়া যায়নি"
                            }
                          />
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <Label
                            htmlFor="address-thana"
                            className="text-[11.5px] font-semibold text-slate-600"
                          >
                            {isEn ? "Upazila / Thana" : "থানা / উপজেলা"}{" "}
                            <span className="text-rose-500">*</span>
                          </Label>
                          <SearchableSelect
                            id="address-thana"
                            options={thanaOptions}
                            value={thanaEn}
                            onChange={setThanaEn}
                            disabled={!districtEn}
                            placeholder={
                              !districtEn
                                ? isEn
                                  ? "Select district first"
                                  : "আগে জেলা নির্বাচন করুন"
                                : isEn
                                  ? "Select upazila / thana"
                                  : "থানা / উপজেলা নির্বাচন করুন"
                            }
                            searchPlaceholder={
                              isEn ? "Search upazila / thana..." : "থানা / উপজেলা খুঁজুন..."
                            }
                            emptyText={
                              isEn ? "No thana found" : "কোনো থানা পাওয়া যায়নি"
                            }
                          />
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <Label
                            htmlFor="address-village"
                            className="text-[11.5px] font-semibold text-slate-600"
                          >
                            {isEn ? "Village / Area" : "গ্রাম / এলাকা"}{" "}
                            <span className="text-rose-500">*</span>
                          </Label>
                          <Input
                            id="address-village"
                            required
                            value={villageArea}
                            onChange={(e) => setVillageArea(e.target.value)}
                            placeholder={
                              isEn ? "Village or area name" : "গ্রাম বা এলাকার নাম"
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Mobile Number (Bangladesh Validation) */}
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
                        inputMode="tel"
                        required
                        maxLength={14}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        aria-invalid={phoneInvalid}
                        className={cn(
                          inputCls,
                          "pl-10 font-mono",
                          phoneInvalid && "border-rose-400 focus-visible:border-rose-500 focus-visible:ring-rose-500/15"
                        )}
                      />
                    </div>
                    {phoneInvalid && (
                      <p className="text-[11px] font-medium text-rose-600">
                        {isEn
                          ? "Enter a valid 11-digit Bangladesh number starting with 013–019."
                          : "013–019 দিয়ে শুরু হওয়া সঠিক ১১ ডিজিটের বাংলাদেশী নাম্বার দিন।"}
                      </p>
                    )}
                  </div>

                  {/* Current Institution & Previous Madrasa */}
                  {form.showInstitution && (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="institution"
                          className="text-xs font-semibold text-slate-700"
                        >
                          {isEn ? "Current Institution" : "বর্তমানে যে প্রতিষ্ঠানে অধ্যয়নরত"}{" "}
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

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="previousInstitution"
                          className="text-xs font-semibold text-slate-700"
                        >
                          {isEn ? "Previous Madrasa" : "পূর্বে যে মাদরাসায় পড়েছেন"}
                        </Label>
                        <div className="relative">
                          <Building2 className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                          <Input
                            id="previousInstitution"
                            value={previousInstitution}
                            onChange={(e) => setPreviousInstitution(e.target.value)}
                            placeholder={
                              isEn
                                ? "Name of your previous Qawmi / Alia Madrasa"
                                : "আপনার পূর্বের কওমী / আলিয়া মাদরাসার নাম লিখুন"
                            }
                            className={cn(inputCls, "pl-10")}
                          />
                        </div>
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
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="category" className="text-xs font-semibold text-slate-700">
                        {isEn ? "Participant Category" : "আপনার ক্যাটাগরি নির্বাচন করুন"}
                      </Label>
                      <select
                        id="category"
                        value={categoryIdx}
                        onChange={(e) => setCategoryIdx(Number(e.target.value))}
                        className="flex h-11 w-full min-w-0 max-w-full truncate rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#5e1f10] focus:ring-2 focus:ring-[#5e1f10]/15"
                      >
                        {eligibilityList.map((opt, idx) => (
                          <option key={idx} value={idx}>
                            {idx + 1}. {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Photo (Live Selfie) & ID Card */}
                  {(form.showPhoto || form.showIdCard) && (
                    <div className="grid gap-4 md:grid-cols-2 md:items-stretch pt-1">
                      {form.showPhoto && (
                        <div className="flex flex-col justify-between gap-2 min-w-0">
                          <div className="flex items-center min-h-[26px]">
                            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                              <Camera className="h-3.5 w-3.5 text-[#5e1f10] shrink-0" />
                              <span>
                                {isEn ? "Selfie Photo" : "সেলফি ছবি"}{" "}
                                <span className="text-rose-500">*</span>
                              </span>
                            </Label>
                          </div>

                          <input
                            ref={selfieFallbackInputRef}
                            type="file"
                            accept="image/*"
                            capture="user"
                            className="hidden"
                            onChange={(e) => {
                              handleImagePick(e.target.files?.[0], setPhotoDataUrl, 600);
                              e.target.value = "";
                            }}
                          />

                          {photoDataUrl ? (
                            <div className="mt-auto flex h-[74px] items-center gap-2 rounded-xl border border-amber-200/90 bg-amber-50/40 p-2">
                              <img
                                src={photoDataUrl}
                                alt="Selfie preview"
                                className="h-12 w-12 rounded-lg object-cover border shrink-0"
                              />
                              <span className="flex-1 min-w-0 truncate text-xs font-medium text-slate-800">
                                {isEn ? "Selfie Captured" : "সেলফি যুক্ত হয়েছে"}
                              </span>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 shrink-0 text-[#5e1f10] hover:bg-amber-100/70"
                                onClick={openSelfieCamera}
                                aria-label="Retake selfie"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 shrink-0 text-rose-600 hover:bg-rose-50"
                                onClick={() => setPhotoDataUrl("")}
                                aria-label="Remove photo"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <button
                              id="selfie-capture-btn"
                              type="button"
                              onClick={openSelfieCamera}
                              className="mt-auto flex h-[74px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-stone-300 bg-stone-50/60 px-3 text-center text-xs font-medium text-slate-600 hover:border-[#5e1f10] hover:bg-[#5e1f10]/[0.03] hover:text-[#5e1f10] transition-colors"
                            >
                              <Camera className="h-4 w-4 shrink-0" />
                              <span>{isEn ? "Take Selfie" : "সেলফি তুলুন"}</span>
                            </button>
                          )}
                        </div>
                      )}

                      {form.showIdCard && (
                        <div className="flex flex-col justify-between gap-2 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-1 min-h-[26px]">
                            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
                              <IdCard className="h-3.5 w-3.5 text-[#5e1f10] shrink-0" />
                              {isEn ? "ID Card" : "আইডি কার্ড"}
                            </Label>
                            <div className="inline-flex shrink-0 rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setIdType("nid")}
                                className={cn(
                                  "whitespace-nowrap rounded-md px-1.5 py-0.5 font-semibold transition-colors",
                                  idType === "nid"
                                    ? "bg-[#5e1f10] text-white"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                {isEn ? "NID" : "ভোটার আইডি"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setIdType("student_id")}
                                className={cn(
                                  "whitespace-nowrap rounded-md px-1.5 py-0.5 font-semibold transition-colors",
                                  idType === "student_id"
                                    ? "bg-[#5e1f10] text-white"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                {isEn ? "Student ID" : "স্টুডেন্ট আইডি"}
                              </button>
                            </div>
                          </div>

                          {idCardDataUrl ? (
                            <div className="mt-auto flex h-[74px] items-center gap-2.5 rounded-xl border border-amber-200/90 bg-amber-50/40 p-2">
                              <img
                                src={idCardDataUrl}
                                alt="ID card preview"
                                className="h-12 w-16 rounded-lg object-cover border shrink-0"
                              />
                              <span className="flex-1 min-w-0 text-xs font-medium text-slate-800 truncate">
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
                                className="h-7 w-7 shrink-0 text-rose-600 hover:bg-rose-50"
                                onClick={() => setIdCardDataUrl("")}
                                aria-label="Remove ID card"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <label className="mt-auto flex h-[74px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-stone-300 bg-stone-50/60 px-3 text-center text-xs font-medium text-slate-600 hover:border-[#5e1f10] hover:bg-[#5e1f10]/[0.03] hover:text-[#5e1f10] transition-colors">
                              <Upload className="h-4 w-4 shrink-0" />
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
                    <div className="rounded-xl sm:rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                          {isEn
                            ? `Payment Verification (৳${form.feeAmount})`
                            : `পেমেন্ট ভেরিফিকেশন (${form.feeAmount} টাকা)`}
                        </h3>
                        {form.requirePaymentProof && (
                          <span className="text-[11px] font-semibold text-[#5e1f10]">
                            {isEn ? "Required" : "আবশ্যক"}
                          </span>
                        )}
                      </div>

                      {/* Payment Method Selector */}
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {(
                          [
                            { id: "bKash", labelEn: "bKash", labelBn: "বিকাশ", active: "border-[#E2136E] bg-[#E2136E] text-white" },
                            { id: "Nagad", labelEn: "Nagad", labelBn: "নগদ", active: "border-[#F26522] bg-[#F26522] text-white" },
                            { id: "Rocket", labelEn: "Rocket", labelBn: "রকেট", active: "border-[#8C3494] bg-[#8C3494] text-white" },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentChannel(m.id)}
                            className={cn(
                              "min-h-[40px] rounded-xl border py-2 px-1.5 text-xs font-bold transition-all text-center",
                              paymentChannel === m.id
                                ? `${m.active} shadow-xs`
                                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                            )}
                          >
                            {isEn ? m.labelEn : m.labelBn}
                          </button>
                        ))}
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="senderNumber"
                            className="text-xs font-semibold text-slate-700"
                          >
                            {isEn
                              ? `${paymentChannel} Sender Number`
                              : `যে নাম্বার থেকে টাকা পাঠিয়েছেন`}{" "}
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

                  {/* Additional Notes */}
                  <div className="space-y-1.5">
                    <Label htmlFor="notes" className="text-xs font-semibold text-slate-700">
                      {isEn ? "Additional Note" : "অতিরিক্ত মন্তব্য"}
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
                      className="rounded-xl resize-none bg-white border-stone-200/90 text-slate-900 placeholder:text-slate-400/70 placeholder:font-normal focus-visible:border-[#5e1f10] focus-visible:ring-[#5e1f10]/15"
                    />
                  </div>

                  <Button
                    ref={submitBtnRef}
                    type="submit"
                    size="lg"
                    disabled={submitting || uploadingImage}
                    className="group relative w-full h-12 overflow-hidden rounded-xl border border-[#d4af37]/45 bg-gradient-to-r from-[#5e1f10] via-[#762916] to-[#5e1f10] text-white text-sm sm:text-base font-bold tracking-wide shadow-lg shadow-[#5e1f10]/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#5e1f10]/30 active:scale-[0.99] disabled:hover:translate-y-0"
                  >
                    {!submitting && (
                      <span
                        className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                        style={{ animation: "iswdriGoldSheen 4.5s ease-in-out infinite" }}
                      />
                    )}
                    {submitting ? (
                      <span className="relative inline-flex items-center">
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        {isEn ? "Submitting Registration..." : "নিবন্ধন জমা হচ্ছে..."}
                      </span>
                    ) : (
                      <span className="relative inline-flex items-center gap-2">
                        <span>{isEn ? "Register Now" : "নিবন্ধন সম্পন্ন করুন"}</span>
                        <ArrowRight className="h-4 w-4 text-[#ffd84d] transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Live Selfie Camera Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-6 print:hidden">
          <div className="w-full max-w-md overflow-hidden rounded-2xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#5e1f10]/10 text-[#5e1f10]">
                  <Camera className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {isEn ? "Take Live Selfie" : "সরাসরি সেলফি তুলুন"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isEn
                      ? "Center your face and tap Capture"
                      : "মুখটি মাঝখানে রেখে ছবি তুলুন বাটনে চাপ দিন"}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8 rounded-full text-slate-500 hover:text-slate-900"
                onClick={stopCamera}
                aria-label="Close camera"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="relative bg-slate-950 flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full aspect-[3/4] sm:aspect-[4/3] max-h-[58vh] object-cover -scale-x-100"
              />
              {!cameraReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80 bg-slate-950/70">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="text-xs font-medium">
                    {isEn ? "Starting front camera..." : "সেলফি ক্যামেরা চালু হচ্ছে..."}
                  </span>
                </div>
              )}
              {cameraReady && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-48 w-36 sm:h-52 sm:w-40 rounded-full border-2 border-dashed border-white/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.22)]" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 p-4 bg-white">
              <Button
                type="button"
                variant="outline"
                onClick={stopCamera}
                className="flex-1 h-11 rounded-xl font-semibold"
              >
                {isEn ? "Cancel" : "বাতিল"}
              </Button>
              <Button
                type="button"
                disabled={!cameraReady}
                onClick={captureSelfie}
                className="flex-1 h-11 rounded-xl bg-[#5e1f10] hover:bg-[#47160b] text-white font-bold"
              >
                <Camera className="mr-2 h-4 w-4" />
                {isEn ? "Capture" : "ছবি তুলুন"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Floating Bottom Register / Submit Button */}
      {!isClosed && !receipt && !cameraOpen && (
        <div
          className={cn(
            "fixed bottom-4 inset-x-3.5 sm:inset-x-auto sm:right-6 sm:bottom-6 z-40 print:hidden transition-all duration-300 ease-out",
            submitBtnInView
              ? "opacity-0 translate-y-5 pointer-events-none"
              : "opacity-100 translate-y-0"
          )}
        >
          <button
            type="button"
            disabled={submitting || uploadingImage}
            onClick={handleFloatingAction}
            className="group relative flex w-full sm:w-auto items-center justify-center gap-2.5 overflow-hidden rounded-full border border-[#d4af37]/60 bg-gradient-to-r from-[#5e1f10] via-[#762916] to-[#5e1f10] px-6 py-3.5 text-sm font-bold tracking-wide text-white shadow-2xl shadow-[#451409]/40 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[#451409]/50 active:scale-[0.98] disabled:opacity-70"
          >
            {!submitting && (
              <span
                className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                style={{ animation: "iswdriGoldSheen 4.5s ease-in-out infinite" }}
              />
            )}
            <span className="relative inline-flex items-center gap-2">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#ffd84d]" />
                  <span>{isEn ? "Submitting..." : "জমা হচ্ছে..."}</span>
                </>
              ) : isFormReadyToSubmit ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#ffd84d]" />
                  <span>{isEn ? "Submit Registration" : "নিবন্ধন জমা দিন"}</span>
                </>
              ) : (
                <>
                  <span>{isEn ? "Register Now" : "এখনই নিবন্ধন করুন"}</span>
                  <ArrowRight className="h-4 w-4 text-[#ffd84d] transition-transform duration-300 group-hover:translate-x-1" />
                </>
              )}
            </span>
          </button>
        </div>
      )}

      {/* Minimal Standalone Landing Footer */}
      <footer className="border-t border-stone-200/80 bg-white/90 py-4 sm:py-5 text-center text-xs text-slate-500 print:hidden">
        <div className="mx-auto max-w-6xl px-3.5 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-medium text-slate-700">
            {displayOrganizer || "ISWDRI"} &bull; {isEn ? "Seminar Registration 2027" : "সেমিনার নিবন্ধন ২০২৭"}
          </p>
          {form.paymentNumber && (
            <p className="text-slate-500">
              {isEn ? "Helpline: " : "হেল্পলাইন: "}
              <span className="font-mono font-semibold text-slate-800">{form.paymentNumber}</span>
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
