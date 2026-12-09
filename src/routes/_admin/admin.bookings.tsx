import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Trash2,
  Copy,
  Check,
  ClipboardList,
  Phone,
  Building2,
  Banknote,
  Loader2,
  IdCard,
  Send,
  Globe,
  ExternalLink,
} from "lucide-react";
import { adminHead } from "@/lib/admin-ui";
import { RecordList } from "@/components/admin/RecordList";
import {
  adminListBookingForms,
  adminListBookingSubmissions,
  adminUpdateBookingSubmission,
  adminDeleteBookingSubmission,
  adminResendBookingWebhook,
  type AdminBookingSubmissionRow,
  type BookingStatus,
} from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_admin/admin/bookings")({
  head: () => adminHead("বুকিং ও নিবন্ধন ইনবক্স"),
  validateSearch: (s: Record<string, unknown>): { formId?: string } =>
    typeof s["formId"] === "string" && s["formId"].length > 0 ? { formId: s["formId"] } : {},
  component: AdminBookingsPage,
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

function AdminBookingsPage() {
  const { formId: initialFormId } = Route.useSearch();
  const qc = useQueryClient();

  const listSubmissionsFn = useServerFn(adminListBookingSubmissions);
  const listFormsFn = useServerFn(adminListBookingForms);
  const updateFn = useServerFn(adminUpdateBookingSubmission);
  const deleteFn = useServerFn(adminDeleteBookingSubmission);
  const resendWebhookFn = useServerFn(adminResendBookingWebhook);

  const [selectedFormId, setSelectedFormId] = useState<string>(initialFormId ?? "all");
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "website" | "partner" | "subdomain">("all");
  const [activeRow, setActiveRow] = useState<AdminBookingSubmissionRow | null>(null);
  const [editStatus, setEditStatus] = useState<BookingStatus>("pending");
  const [editNotes, setEditNotes] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const submissionsQ = useQuery({
    queryKey: ["admin", "booking-submissions"],
    queryFn: () => listSubmissionsFn(),
    refetchInterval: 30_000,
  });

  const formsQ = useQuery({
    queryKey: ["admin", "booking-forms"],
    queryFn: () => listFormsFn(),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; status: BookingStatus; adminNotes?: string | null }) =>
      updateFn({ data: payload }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success("বুকিং স্ট্যাটাস আপডেট হয়েছে!");
      setActiveRow(null);
    },
    onError: () => toast.error("আপডেট করা যায়নি"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success("বুকিং মুছে ফেলা হয়েছে");
      setActiveRow(null);
    },
    onError: () => toast.error("মুছে ফেলা যায়নি"),
  });

  const resendMutation = useMutation({
    mutationFn: (id: string) => resendWebhookFn({ data: { id } }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      if (res.status === "sent") {
        toast.success("পার্টনার ওয়েবসাইটে ডেটা (পেমেন্ট তথ্য ছাড়া) সফলভাবে পাঠানো হয়েছে!");
      } else {
        toast.error(res.error || "পার্টনার ওয়েবসাইটে পাঠানো যায়নি");
      }
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "পার্টনারে পাঠানো যায়নি"),
  });

  const allRows = submissionsQ.data ?? [];
  const filteredRows = allRows.filter((row) => {
    if (selectedFormId !== "all" && row.formId !== selectedFormId) return false;
    if (statusFilter !== "all" && row.status !== statusFilter) return false;
    if (sourceFilter !== "all" && (row.source ?? "website") !== sourceFilter) return false;
    return true;
  });

  const pendingCount = allRows.filter(
    (r) => (selectedFormId === "all" || r.formId === selectedFormId) && r.status === "pending"
  ).length;
  const confirmedCount = allRows.filter(
    (r) => (selectedFormId === "all" || r.formId === selectedFormId) && r.status === "confirmed"
  ).length;
  const confirmedRevenue = allRows
    .filter(
      (r) => (selectedFormId === "all" || r.formId === selectedFormId) && r.status === "confirmed"
    )
    .reduce((sum, r) => sum + Number(r.feeAmount ?? 0), 0);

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

  const openDetails = (row: AdminBookingSubmissionRow) => {
    setActiveRow(row);
    setEditStatus((row.status as BookingStatus) || "pending");
    setEditNotes(row.adminNotes ?? "");
  };

  return (
    <div className="space-y-6">
      {/* Top Bar & Stats */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">বুকিং ও নিবন্ধন ইনবক্স</h1>
          <p className="text-sm text-slate-500 mt-1">
            পেমেন্ট TrxID যাচাই করে নিবন্ধন কনফার্ম করুন অথবা উপস্থিতি শিটের জন্য CSV ডাউনলোড করুন।
          </p>
        </div>
        <Button asChild variant="outline" className="rounded-xl">
          <Link to="/admin/forms">
            <ClipboardList className="mr-2 h-4 w-4" />
            ফর্ম ম্যানেজার
          </Link>
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">পেন্ডিং যাচাই</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock className="h-5 w-5" />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">কনফার্মড নিবন্ধন</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{confirmedCount}</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">মোট কনফার্মড ফি</p>
            <p className="text-2xl font-bold text-[#5542F6] mt-1">৳{confirmedRevenue}</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#5542F6]/10 flex items-center justify-center text-[#5542F6]">
            <Banknote className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* RecordList Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-5 shadow-xs overflow-hidden">
        <RecordList<AdminBookingSubmissionRow>
          title="নিবন্ধন তালিকা"
          rows={filteredRows}
          loading={submissionsQ.isLoading}
          error={submissionsQ.error}
          retry={() => submissionsQ.refetch()}
          searchText={(r) =>
            `${r.bookingCode} ${r.fullName} ${r.fatherName ?? ""} ${r.phone} ${r.institution ?? ""} ${r.previousInstitution ?? ""} ${r.address ?? ""} ${r.idNumber ?? ""} ${r.transactionId ?? ""} ${r.senderNumber ?? ""} ${r.formTitle} ${r.source ?? ""}`
          }
          extra={
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <select
                value={selectedFormId}
                onChange={(e) => setSelectedFormId(e.target.value)}
                className="h-9 max-w-full min-w-0 truncate rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5542F6]/20"
                aria-label="Filter by form"
              >
                <option value="all">সকল ফর্ম ({allRows.length})</option>
                {(formsQ.data ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title} ({f.totalSubmissions})
                  </option>
                ))}
              </select>

              <select
                value={sourceFilter}
                onChange={(e) =>
                  setSourceFilter(e.target.value as "all" | "website" | "partner" | "subdomain")
                }
                className="h-9 max-w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5542F6]/20"
                aria-label="Filter by source"
              >
                <option value="all">সকল সোর্স</option>
                <option value="website">আমাদের সাইট</option>
                <option value="partner">পার্টনার সাইট</option>
                <option value="subdomain">সাবডোমেন</option>
              </select>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(["all", "pending", "confirmed", "cancelled"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      "px-2.5 py-1 rounded-md font-medium transition-colors",
                      statusFilter === st
                        ? "bg-white text-[#5542F6] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {st === "all"
                      ? "সকল"
                      : st === "pending"
                        ? "পেন্ডিং"
                        : st === "confirmed"
                          ? "কনফার্মড"
                          : "বাতিল"}
                  </button>
                ))}
              </div>
            </div>
          }
          exportRow={(r) => ({
            "সিরিয়াল নম্বর": r.bookingCode,
            "ফর্ম": r.formTitle,
            "সোর্স":
              r.source === "partner"
                ? "পার্টনার সাইট"
                : r.source === "subdomain"
                  ? "সাবডোমেন"
                  : "আমাদের সাইট",
            "নাম": r.fullName,
            "পিতার নাম": r.fatherName ?? "",
            "মোবাইল": r.phone,
            "প্রতিষ্ঠান": r.institution ?? "",
            "পূর্বের মাদরাসা": r.previousInstitution ?? "",
            "ঠিকানা": r.address ?? "",
            "ক্যাটাগরি": r.category ?? "",
            "আইডি ধরন":
              r.idType === "nid"
                ? "ভোটার আইডি (NID)"
                : r.idType === "student_id"
                  ? "স্টুডেন্ট আইডি"
                  : "",
            "আইডি নাম্বার": r.idNumber ?? "",
            "ছবি লিংক": r.photoUrl ?? "",
            "আইডি কার্ড লিংক": r.idCardUrl ?? "",
            "ফি (টাকা)": r.feeAmount,
            "বিকাশ নাম্বার": r.senderNumber ?? "",
            "TrxID": r.transactionId ?? "",
            "স্ট্যাটাস": r.status,
            "পার্টনার সিঙ্ক": r.webhookStatus ?? "",
            "এডমিন নোট": r.adminNotes ?? "",
            "তারিখ": r.createdAt ? new Date(r.createdAt).toLocaleString("en-GB") : "",
          })}
          columns={[
            {
              label: "সিরিয়াল ও তারিখ",
              render: (r) => (
                <div className="space-y-0.5">
                  <span className="font-mono text-xs font-bold text-[#5542F6]">
                    {r.bookingCode}
                  </span>
                  <p className="text-[11px] text-slate-400">
                    {r.createdAt
                      ? new Date(r.createdAt).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : ""}
                  </p>
                </div>
              ),
            },
            {
              label: "আবেদনকারী",
              render: (r) => (
                <div className="flex items-start gap-2.5 min-w-[190px]">
                  {r.photoUrl ? (
                    <img
                      src={r.photoUrl}
                      alt={r.fullName}
                      className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0 mt-0.5"
                    />
                  ) : (
                    <div className="h-9 w-9 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {r.fullName.slice(0, 1)}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-slate-900 text-sm">{r.fullName}</p>
                      {r.source && r.source !== "website" && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 text-[10px] font-semibold text-indigo-700">
                          <Globe className="h-2.5 w-2.5" />
                          {r.source === "partner" ? "পার্টনার" : "সাবডোমেন"}
                        </span>
                      )}
                    </div>
                    {r.fatherName && (
                      <p className="text-xs text-slate-500">পিতা: {r.fatherName}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => copyText(r.phone, `phone-${r.id}`)}
                      className="inline-flex items-center gap-1 text-xs font-mono text-slate-600 hover:text-[#5542F6]"
                    >
                      <Phone className="h-3 w-3" />
                      {r.phone}
                      {copiedKey === `phone-${r.id}` ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 opacity-50" />
                      )}
                    </button>
                    {(r.idType || r.idNumber) && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <IdCard className="h-3 w-3 text-slate-400" />
                        {r.idType === "nid"
                          ? "NID"
                          : r.idType === "student_id"
                            ? "Student ID"
                            : "ID"}
                        {r.idNumber ? `: ${r.idNumber}` : ""}
                      </p>
                    )}
                  </div>
                </div>
              ),
            },
            {
              label: "প্রতিষ্ঠান ও ফর্ম",
              render: (r) => (
                <div className="space-y-1 max-w-[230px]">
                  {r.institution && (
                    <p className="text-xs text-slate-700 flex items-start gap-1">
                      <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{r.institution}</span>
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 truncate" title={r.formTitle}>
                    {r.formTitle}
                  </p>
                </div>
              ),
            },
            {
              label: "পেমেন্ট (বিকাশ / TrxID)",
              render: (r) => (
                <div className="space-y-0.5 text-xs">
                  <p className="font-bold text-slate-800">
                    {r.feeAmount > 0 ? `৳${r.feeAmount}` : "ফ্রি"}
                  </p>
                  {r.senderNumber && (
                    <p className="font-mono text-[11px] text-slate-600">
                      From: {r.senderNumber}
                    </p>
                  )}
                  {r.transactionId && (
                    <button
                      type="button"
                      onClick={() => copyText(r.transactionId!, `trx-${r.id}`)}
                      className="inline-flex items-center gap-1 rounded bg-pink-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-pink-700 hover:bg-pink-100"
                    >
                      Trx: {r.transactionId}
                      {copiedKey === `trx-${r.id}` ? (
                        <Check className="h-2.5 w-2.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 opacity-60" />
                      )}
                    </button>
                  )}
                </div>
              ),
            },
            {
              label: "সোর্স ও সিঙ্ক",
              render: (r) => {
                const src = r.source ?? "website";
                const srcBadge =
                  src === "partner"
                    ? {
                        label: "পার্টনার সাইট",
                        cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
                      }
                    : src === "subdomain"
                      ? {
                          label: "সাবডোমেন",
                          cls: "bg-sky-50 text-sky-700 border-sky-200",
                        }
                      : {
                          label: "আমাদের সাইট",
                          cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                        };

                return (
                  <div className="space-y-1 min-w-[115px]">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                        srcBadge.cls
                      )}
                    >
                      <Globe className="h-2.5 w-2.5 shrink-0" />
                      {srcBadge.label}
                    </span>
                    <div className="text-[10.5px] font-medium">
                      {r.webhookStatus === "sent" ? (
                        <span className="text-emerald-600">✓ পার্টনারে সিঙ্কড</span>
                      ) : r.webhookStatus === "failed" ? (
                        <span className="text-rose-600">✕ সিঙ্ক ব্যর্থ</span>
                      ) : r.webhookStatus === "skipped_inbound" ? (
                        <span className="text-indigo-600">← পার্টনার আগত</span>
                      ) : (
                        <span className="text-slate-400">সিঙ্ক করা হয়নি</span>
                      )}
                    </div>
                  </div>
                );
              },
            },
            {
              label: "স্ট্যাটাস",
              render: (r) => {
                const badge =
                  STATUS_BADGE[(r.status as BookingStatus) ?? "pending"] ?? STATUS_BADGE.pending;
                return (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      badge.className
                    )}
                  >
                    {badge.label}
                  </span>
                );
              },
            },
            {
              label: "অ্যাকশন",
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  {r.status !== "confirmed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: r.id,
                          status: "confirmed",
                          adminNotes: r.adminNotes,
                        })
                      }
                      title="নিবন্ধন কনফার্ম করুন"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      কনফার্ম
                    </Button>
                  )}
                  {r.status === "pending" && (
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-7 w-7 text-rose-600 border-rose-200 hover:bg-rose-50"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: r.id,
                          status: "cancelled",
                          adminNotes: r.adminNotes,
                        })
                      }
                      title="বাতিল করুন"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() => openDetails(r)}
                    title="বিস্তারিত দেখুন"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-7 w-7 text-rose-600 border-rose-200 hover:bg-rose-50"
                    disabled={deleteMutation.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          `আপনি কি নিশ্চিত "${r.fullName}" (${r.bookingCode}) এর নিবন্ধনটি স্থায়ীভাবে মুছে ফেলতে চান?`
                        )
                      ) {
                        deleteMutation.mutate(r.id);
                      }
                    }}
                    title="মুছে ফেলুন"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Details & Status Edit Dialog */}
      <Dialog open={Boolean(activeRow)} onOpenChange={(o) => !o && setActiveRow(null)}>
        <DialogContent className="max-w-lg">
          {activeRow && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span>নিবন্ধনের বিস্তারিত</span>
                  <span className="font-mono text-xs rounded-md bg-[#5542F6]/10 text-[#5542F6] px-2 py-0.5">
                    {activeRow.bookingCode}
                  </span>
                </DialogTitle>
                <DialogDescription>{activeRow.formTitle}</DialogDescription>
              </DialogHeader>

              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                <div className="flex justify-between gap-4 px-3.5 py-2.5">
                  <dt className="text-slate-500">নাম</dt>
                  <dd className="font-semibold text-slate-900">{activeRow.fullName}</dd>
                </div>
                {activeRow.fatherName && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">পিতার নাম</dt>
                    <dd className="font-medium text-slate-800">{activeRow.fatherName}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 px-3.5 py-2.5">
                  <dt className="text-slate-500">মোবাইল</dt>
                  <dd className="font-mono font-semibold text-slate-900">{activeRow.phone}</dd>
                </div>
                {activeRow.institution && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">বর্তমান প্রতিষ্ঠান</dt>
                    <dd className="text-right text-slate-800">{activeRow.institution}</dd>
                  </div>
                )}
                {activeRow.previousInstitution && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">পূর্বের মাদরাসা</dt>
                    <dd className="text-right text-slate-800">
                      {activeRow.previousInstitution}
                    </dd>
                  </div>
                )}
                {activeRow.category && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">ক্যাটাগরি</dt>
                    <dd className="text-right text-xs text-slate-700 max-w-[260px]">
                      {activeRow.category}
                    </dd>
                  </div>
                )}
                {activeRow.email && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">ইমেইল</dt>
                    <dd className="text-slate-800">{activeRow.email}</dd>
                  </div>
                )}
                {activeRow.address && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">ঠিকানা</dt>
                    <dd className="text-right text-slate-800">{activeRow.address}</dd>
                  </div>
                )}
                {(activeRow.idType || activeRow.idNumber) && (
                  <div className="flex justify-between gap-4 px-3.5 py-2.5">
                    <dt className="text-slate-500">পরিচয়পত্র</dt>
                    <dd className="text-right font-mono text-xs text-slate-800">
                      {activeRow.idType === "nid"
                        ? "ভোটার আইডি (NID)"
                        : activeRow.idType === "student_id"
                          ? "স্টুডেন্ট আইডি"
                          : "আইডি"}
                      {activeRow.idNumber ? ` — ${activeRow.idNumber}` : ""}
                    </dd>
                  </div>
                )}
                {(activeRow.photoUrl || activeRow.idCardUrl) && (
                  <div className="px-3.5 py-3 flex flex-wrap gap-3">
                    {activeRow.photoUrl && (
                      <a
                        href={activeRow.photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group space-y-1 text-center"
                      >
                        <img
                          src={activeRow.photoUrl}
                          alt="Applicant photo"
                          className="h-20 w-20 rounded-xl object-cover border border-slate-200 group-hover:opacity-90"
                        />
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#5542F6]">
                          ছবি <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      </a>
                    )}
                    {activeRow.idCardUrl && (
                      <a
                        href={activeRow.idCardUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group space-y-1 text-center"
                      >
                        <img
                          src={activeRow.idCardUrl}
                          alt="ID Card"
                          className="h-20 w-32 rounded-xl object-cover border border-slate-200 group-hover:opacity-90"
                        />
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#5542F6]">
                          আইডি কার্ড <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      </a>
                    )}
                  </div>
                )}
                <div className="flex justify-between gap-4 px-3.5 py-2.5 bg-indigo-50/40 text-xs">
                  <dt className="text-slate-500">সোর্স ও পার্টনার সিঙ্ক</dt>
                  <dd className="text-right space-y-1">
                    <div>
                      সোর্স:{" "}
                      <strong>
                        {activeRow.source === "partner"
                          ? "পার্টনার সাইট"
                          : activeRow.source === "subdomain"
                            ? "সাবডোমেন"
                            : "মূল ওয়েবসাইট"}
                      </strong>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span>
                        Webhook:{" "}
                        <strong>
                          {activeRow.webhookStatus === "sent"
                            ? "পাঠানো হয়েছে"
                            : activeRow.webhookStatus === "failed"
                              ? "ব্যর্থ"
                              : activeRow.webhookStatus === "skipped_inbound"
                                ? "পার্টনার আগত"
                                : "সেট করা নেই"}
                        </strong>
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-[11px]"
                        disabled={resendMutation.isPending}
                        onClick={() => resendMutation.mutate(activeRow.id)}
                      >
                        <Send className="mr-1 h-3 w-3" />
                        সিঙ্ক করুন
                      </Button>
                    </div>
                    {activeRow.webhookError && (
                      <p className="text-[10px] text-rose-600">{activeRow.webhookError}</p>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 px-3.5 py-2.5 bg-pink-50/40">
                  <dt className="text-slate-500">পেমেন্ট</dt>
                  <dd className="text-right font-mono text-xs">
                    <span className="font-bold text-slate-900">৳{activeRow.feeAmount}</span>
                    {activeRow.senderNumber && <div>From: {activeRow.senderNumber}</div>}
                    {activeRow.transactionId && (
                      <div className="text-pink-700 font-bold">
                        TrxID: {activeRow.transactionId}
                      </div>
                    )}
                  </dd>
                </div>
                {activeRow.notes && (
                  <div className="px-3.5 py-2.5">
                    <dt className="text-xs text-slate-500 mb-1">আবেদনকারীর মন্তব্য</dt>
                    <dd className="text-xs text-slate-700">{activeRow.notes}</dd>
                  </div>
                )}
              </dl>

              <div className="space-y-3 pt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">স্ট্যাটাস পরিবর্তন করুন</Label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as BookingStatus)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="pending">পেন্ডিং (Pending)</option>
                    <option value="confirmed">কনফার্মড (Confirmed)</option>
                    <option value="cancelled">বাতিল (Cancelled)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">এডমিন নোট (অভ্যন্তরীণ)</Label>
                  <Textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="যেমন: বিকাশ ভেরিফাইড, সিট নাম্বার ১২..."
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm("আপনি কি এই নিবন্ধনটি স্থায়ীভাবে মুছে ফেলতে চান?")) {
                      deleteMutation.mutate(activeRow.id);
                    }
                  }}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  মুছে ফেলুন
                </Button>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setActiveRow(null)}>
                    বন্ধ করুন
                  </Button>
                  <Button
                    type="button"
                    disabled={updateMutation.isPending}
                    className="bg-[#5542F6] hover:bg-[#4735e0] text-white"
                    onClick={() =>
                      updateMutation.mutate({
                        id: activeRow.id,
                        status: editStatus,
                        adminNotes: editNotes,
                      })
                    }
                  >
                    {updateMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    সংরক্ষণ করুন
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
