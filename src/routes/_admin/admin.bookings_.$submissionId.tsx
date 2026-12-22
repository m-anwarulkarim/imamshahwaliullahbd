import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Home,
  IdCard,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Printer,
  Send,
  Trash2,
  User,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import { adminHead } from "@/lib/admin-ui";
import {
  adminDeleteBookingSubmission,
  adminGetBookingSubmission,
  adminResendBookingWebhook,
  adminUpdateBookingAttendance,
  adminUpdateBookingSubmission,
  type BookingStatus,
} from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_admin/admin/bookings_/$submissionId")({
  head: () => adminHead("নিবন্ধনের বিস্তারিত তথ্য"),
  component: AdminBookingDetailPage,
});

const STATUS_BADGE: Record<BookingStatus, { label: string; className: string }> = {
  pending: {
    label: "পেন্ডিং",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  confirmed: {
    label: "কনফার্মড",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  cancelled: {
    label: "বাতিল",
    className: "bg-rose-50 text-rose-700 border border-rose-200",
  },
};

function AdminBookingDetailPage() {
  const { submissionId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const getFn = useServerFn(adminGetBookingSubmission);
  const updateFn = useServerFn(adminUpdateBookingSubmission);
  const deleteFn = useServerFn(adminDeleteBookingSubmission);
  const resendFn = useServerFn(adminResendBookingWebhook);
  const attendanceFn = useServerFn(adminUpdateBookingAttendance);

  const [editStatus, setEditStatus] = useState<BookingStatus>("pending");
  const [editNotes, setEditNotes] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (!previewImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewImage(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewImage]);

  const detailQ = useQuery({
    queryKey: ["admin", "booking-submission", submissionId],
    queryFn: () => getFn({ data: { id: submissionId } }),
  });

  const row = detailQ.data;

  useEffect(() => {
    if (row) {
      setEditStatus((row.status as BookingStatus) || "pending");
      setEditNotes(row.adminNotes ?? "");
    }
  }, [row?.id, row?.status, row?.adminNotes]);

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; status: BookingStatus; adminNotes?: string | null }) =>
      updateFn({ data: payload }),
    onSuccess: (res, vars) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submission", submissionId] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      if (vars.status === "confirmed" && res.confirmedSerial) {
        toast.success(`নিবন্ধন কনফার্ম হয়েছে! এন্ট্রি আইডি: ${res.confirmedSerial}`);
      } else {
        toast.success("নিবন্ধনের তথ্য আপডেট হয়েছে!");
      }
    },
    onError: () => toast.error("আপডেট করা যায়নি"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success("নিবন্ধন মুছে ফেলা হয়েছে");
      navigate({ to: "/admin/bookings" });
    },
    onError: () => toast.error("মুছে ফেলা যায়নি"),
  });

  const resendMutation = useMutation({
    mutationFn: (id: string) => resendFn({ data: { id } }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submission", submissionId] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      if (res.status === "sent") {
        toast.success("পার্টনার ওয়েবসাইটে ডেটা সফলভাবে সিঙ্ক হয়েছে!");
      } else {
        toast.error(res.error || "পার্টনার ওয়েবসাইটে পাঠানো যায়নি");
      }
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "পার্টনারে পাঠানো যায়নি"),
  });

  const attendanceMutation = useMutation({
    mutationFn: (payload: { id: string; attended: boolean }) =>
      attendanceFn({ data: payload }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submission", submissionId] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      if (res.attended) {
        toast.success("উপস্থিত (Check-in) চিহ্নিত করা হয়েছে!");
      } else {
        toast.success("উপস্থিতি বাতিল (Undo) করা হয়েছে।");
      }
    },
    onError: () => toast.error("উপস্থিতি আপডেট করা যায়নি"),
  });

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("কপি হয়েছে!");
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  if (detailQ.isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-7 w-7 animate-spin text-[#5542F6]" />
      </div>
    );
  }

  if (!row) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <p className="text-base font-semibold text-slate-800">নিবন্ধনটি খুঁজে পাওয়া যায়নি।</p>
        <Button asChild variant="outline" className="rounded-xl">
          <Link to="/admin/bookings">
            <ArrowLeft className="mr-2 h-4 w-4" />
            নিবন্ধন তালিকায় ফিরুন
          </Link>
        </Button>
      </div>
    );
  }

  const badge = STATUS_BADGE[(row.status as BookingStatus) ?? "pending"] ?? STATUS_BADGE.pending;
  const sourceLabel =
    row.source === "partner"
      ? "পার্টনার সাইট"
      : row.source === "subdomain"
        ? "সাবডোমেন"
        : "আমাদের সাইট";

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <Button asChild variant="outline" size="sm" className="w-fit rounded-xl">
          <Link to="/admin/bookings">
            <ArrowLeft className="mr-2 h-4 w-4" />
            নিবন্ধন তালিকায় ফিরুন
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={row.attended ? "default" : "outline"}
            className={cn(
              "rounded-xl",
              row.attended
                ? "bg-teal-600 text-white hover:bg-teal-700"
                : "text-teal-700 border-teal-200 hover:bg-teal-50",
            )}
            disabled={attendanceMutation.isPending}
            onClick={() =>
              attendanceMutation.mutate({ id: row.id, attended: !row.attended })
            }
          >
            {attendanceMutation.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
            )}
            {row.attended ? "উপস্থিত (Undo)" : "উপস্থিত মার্ক করুন"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => window.print()}
          >
            <Printer className="mr-1.5 h-4 w-4" />
            প্রিন্ট করুন
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl text-indigo-700 border-indigo-200 hover:bg-indigo-50"
            disabled={resendMutation.isPending}
            onClick={() => resendMutation.mutate(row.id)}
          >
            {resendMutation.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="mr-1.5 h-3.5 w-3.5" />
            )}
            পার্টনারে সিঙ্ক করুন
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50"
            disabled={deleteMutation.isPending}
            onClick={() => {
              if (window.confirm(`"${row.fullName}" (সিরিয়াল ${row.bookingCode}) স্থায়ীভাবে মুছে ফেলবেন?`)) {
                deleteMutation.mutate(row.id);
              }
            }}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            মুছে ফেলুন
          </Button>
        </div>
      </div>

      {/* Hero Summary Banner */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            {row.photoUrl ? (
              <button
                type="button"
                onClick={() =>
                  setPreviewImage({ url: row.photoUrl!, title: `${row.fullName} — সেলফি ছবি` })
                }
                className="shrink-0 group relative rounded-2xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#5542F6]"
                title="বড় করে দেখুন"
              >
                <img
                  src={row.photoUrl}
                  alt={row.fullName}
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border-2 border-slate-200 shadow-xs transition-transform group-hover:scale-105"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/35 transition-colors">
                  <ZoomIn className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </button>
            ) : (
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center text-2xl font-bold shrink-0">
                {row.fullName.slice(0, 1)}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {row.confirmedSerial ? (
                  <span className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-0.5 font-mono text-sm sm:text-base font-extrabold text-white shadow-2xs">
                    এন্ট্রি আইডি: {row.confirmedSerial}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-0.5 font-mono text-xs sm:text-sm font-bold text-slate-600">
                    আবেদন #{row.bookingCode} (আইডি তৈরি হয়নি)
                  </span>
                )}
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    badge.className
                  )}
                >
                  {badge.label}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  <Globe className="h-3 w-3" />
                  {sourceLabel}
                </span>
                {row.attended && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
                    <CheckCircle2 className="h-3 w-3" />
                    উপস্থিত
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 break-words">
                {row.fullName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 break-words">{row.formTitle}</p>
              {row.confirmedSerial && (
                <div className="pt-1 print:hidden">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg text-xs font-semibold border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    onClick={() =>
                      copyText(
                        `সম্মানিত ${row.fullName}, "বুদ্ধিবৃত্তিক সেমিনার ও প্রশিক্ষণ কর্মশালা-২০২৭"-এ আপনার নিবন্ধন অনুমোদিত হয়েছে। আপনার এন্ট্রি সিরিয়াল আইডি: ${row.confirmedSerial}। ধন্যবাদ।`,
                        "sms-text"
                      )
                    }
                  >
                    {copiedKey === "sms-text" ? (
                      <>
                        <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                        SMS টেক্সট কপি হয়েছে!
                      </>
                    ) : (
                      <>
                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                        SMS টেক্সট কপি করুন (ID: {row.confirmedSerial})
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 text-xs text-slate-500 border-t sm:border-t-0 pt-3 sm:pt-0">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {row.createdAt
                ? new Date(row.createdAt).toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : ""}
            </span>
            <span className="font-medium">
              Webhook:{" "}
              <strong
                className={
                  row.webhookStatus === "sent"
                    ? "text-emerald-600"
                    : row.webhookStatus === "failed"
                      ? "text-rose-600"
                      : "text-slate-700"
                }
              >
                {row.webhookStatus === "sent"
                  ? "পাঠানো হয়েছে"
                  : row.webhookStatus === "failed"
                    ? "ব্যর্থ"
                    : row.webhookStatus === "skipped_inbound"
                      ? "পার্টনার আগত"
                      : "সেট করা নেই"}
              </strong>
            </span>
            {row.webhookError && (
              <p className="text-[11px] text-rose-600 max-w-xs sm:text-right">{row.webhookError}</p>
            )}
          </div>
        </div>
      </div>

      {/* Main Responsive Two-Column Details */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr] items-start">
        {/* Left: All Applicant Information */}
        <div className="space-y-5 min-w-0">
          <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
            <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-slate-900">আবেদনকারীর পূর্ণাঙ্গ তথ্য</h2>
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5" /> নাম
                </dt>
                <dd className="font-semibold text-slate-900 break-words">{row.fullName}</dd>
              </div>

              {row.fatherName && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500">পিতার নাম</dt>
                  <dd className="text-slate-800 break-words">{row.fatherName}</dd>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" /> মোবাইল নাম্বার
                </dt>
                <dd className="flex items-center gap-2 flex-wrap">
                  <a
                    href={`tel:${row.phone}`}
                    className="font-mono font-bold text-[#5542F6] hover:underline"
                  >
                    {row.phone}
                  </a>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs rounded-lg print:hidden"
                    onClick={() => copyText(row.phone, "phone")}
                  >
                    {copiedKey === "phone" ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </dd>
              </div>

              {row.email && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> ইমেইল
                  </dt>
                  <dd className="text-slate-800 break-all">{row.email}</dd>
                </div>
              )}

              {row.address && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <Home className="h-3.5 w-3.5" /> ঠিকানা
                  </dt>
                  <dd className="text-slate-800 break-words">{row.address}</dd>
                </div>
              )}

              {row.institution && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> বর্তমান প্রতিষ্ঠান
                  </dt>
                  <dd className="text-slate-800 break-words">{row.institution}</dd>
                </div>
              )}

              {row.previousInstitution && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> পূর্বের মাদরাসা
                  </dt>
                  <dd className="text-slate-800 break-words">{row.previousInstitution}</dd>
                </div>
              )}

              {row.category && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500">ক্যাটাগরি</dt>
                  <dd className="text-slate-800 leading-relaxed break-words">{row.category}</dd>
                </div>
              )}

              {(row.idType || row.idNumber) && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <IdCard className="h-3.5 w-3.5" /> পরিচয়পত্র
                  </dt>
                  <dd className="text-slate-800">
                    {row.idType === "nid"
                      ? "ভোটার আইডি (NID)"
                      : row.idType === "student_id"
                        ? "স্টুডেন্ট আইডি"
                        : "আইডি কার্ড"}
                    {row.idNumber ? ` — ${row.idNumber}` : ""}
                  </dd>
                </div>
              )}

              {row.notes && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5">
                  <dt className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5" /> আবেদনকারীর মন্তব্য
                  </dt>
                  <dd className="text-slate-800 whitespace-pre-wrap break-words">{row.notes}</dd>
                </div>
              )}

              {(row.feeAmount > 0 || row.senderNumber || row.transactionId) && (
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-3 px-4 py-3 sm:px-5 bg-pink-50/40">
                  <dt className="text-xs font-semibold text-slate-500">পেমেন্ট তথ্য</dt>
                  <dd className="font-mono text-xs space-y-0.5">
                    <div className="font-bold text-slate-900">
                      ৳{row.feeAmount} ({row.paymentMethod ?? "—"})
                    </div>
                    {row.senderNumber && <div>From: {row.senderNumber}</div>}
                    {row.transactionId && (
                      <div className="text-pink-700 font-bold">TrxID: {row.transactionId}</div>
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Photo & ID Card Attachments */}
          {(row.photoUrl || row.idCardUrl) && (
            <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                <h2 className="text-sm font-bold text-slate-900">সংযুক্ত ছবি ও আইডি কার্ড</h2>
              </div>
              <div className="p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
                {row.photoUrl && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-600">সেলফি ছবি</p>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({ url: row.photoUrl!, title: `${row.fullName} — সেলফি ছবি` })
                      }
                      className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#5542F6]"
                    >
                      <img
                        src={row.photoUrl}
                        alt="Selfie"
                        className="w-full h-56 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <ZoomIn className="h-3.5 w-3.5" />
                          বড় করে দেখুন
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({ url: row.photoUrl!, title: `${row.fullName} — সেলফি ছবি` })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#5542F6] hover:underline"
                    >
                      ফুল সাইজ প্রিভিউ <ZoomIn className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {row.idCardUrl && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-600">
                      {row.idType === "nid" ? "ভোটার আইডি (NID)" : "স্টুডেন্ট আইডি কার্ড"}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({
                          url: row.idCardUrl!,
                          title: `${row.fullName} — ${row.idType === "nid" ? "ভোটার আইডি (NID)" : "স্টুডেন্ট আইডি কার্ড"}`,
                        })
                      }
                      className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#5542F6]"
                    >
                      <img
                        src={row.idCardUrl}
                        alt="ID Card"
                        className="w-full h-56 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <ZoomIn className="h-3.5 w-3.5" />
                          বড় করে দেখুন
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({
                          url: row.idCardUrl!,
                          title: `${row.fullName} — ${row.idType === "nid" ? "ভোটার আইডি (NID)" : "স্টুডেন্ট আইডি কার্ড"}`,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#5542F6] hover:underline"
                    >
                      ফুল সাইজ প্রিভিউ <ZoomIn className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Admin Status & Notes Control */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-4 print:hidden">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
            এডমিন অ্যাকশন ও নোট
          </h2>

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-slate-600">স্ট্যাটাস পরিবর্তন করুন</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["pending", "confirmed", "cancelled"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setEditStatus(st)}
                  className={cn(
                    "rounded-xl border py-2 text-xs font-bold transition-all",
                    editStatus === st
                      ? st === "confirmed"
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : st === "cancelled"
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "border-amber-500 bg-amber-500 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  {st === "pending" ? "পেন্ডিং" : st === "confirmed" ? "কনফার্মড" : "বাতিল"}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="admin-notes" className="text-xs font-semibold text-slate-600">
              এডমিন নোট
            </Label>
            <Textarea
              id="admin-notes"
              rows={4}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="এন্ট্রি চেক-ইন বা ভেরিফিকেশন সংক্রান্ত নোট লিখুন..."
              className="rounded-xl"
            />
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <Button
              type="button"
              disabled={updateMutation.isPending}
              onClick={() =>
                updateMutation.mutate({
                  id: row.id,
                  status: editStatus,
                  adminNotes: editNotes.trim() || null,
                })
              }
              className="w-full h-11 rounded-xl bg-[#5542F6] hover:bg-[#4634d6] text-white font-bold"
            >
              {updateMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              পরিবর্তন সেভ করুন
            </Button>

            {row.status !== "confirmed" && (
              <Button
                type="button"
                variant="outline"
                disabled={updateMutation.isPending}
                onClick={() =>
                  updateMutation.mutate({
                    id: row.id,
                    status: "confirmed",
                    adminNotes: editNotes.trim() || null,
                  })
                }
                className="w-full h-10 rounded-xl text-emerald-700 border-emerald-200 hover:bg-emerald-50 font-semibold"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                সরাসরি কনফার্ম করুন
              </Button>
            )}

            {row.status !== "cancelled" && (
              <Button
                type="button"
                variant="outline"
                disabled={updateMutation.isPending}
                onClick={() =>
                  updateMutation.mutate({
                    id: row.id,
                    status: "cancelled",
                    adminNotes: editNotes.trim() || null,
                  })
                }
                className="w-full h-10 rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50 font-semibold"
              >
                <XCircle className="mr-2 h-4 w-4" />
                বাতিল করুন
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* In-Page Image Preview Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-xs print:hidden"
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={previewImage.title}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-slate-950 shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <p className="truncate text-sm font-semibold">{previewImage.title}</p>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  নতুন ট্যাব
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-black/40 p-3 sm:p-5">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[78vh] w-auto max-w-full rounded-xl object-contain shadow-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
