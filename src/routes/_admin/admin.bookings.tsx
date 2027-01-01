import { useEffect, useRef, useState } from "react";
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
  Globe,
  FileSpreadsheet,
  FileText,
  FileJson,
  Upload,
  Download,
  Search,
  MessageSquareText,
  UserCheck,
  X,
  ExternalLink,
} from "lucide-react";
import { adminHead } from "@/lib/admin-ui";
import { RecordList } from "@/components/admin/RecordList";
import {
  adminListBookingForms,
  adminListBookingSubmissions,
  adminUpdateBookingAttendance,
  adminUpdateBookingSubmission,
  adminDeleteBookingSubmission,
  adminImportBookingSubmissions,
  type AdminBookingSubmissionRow,
  type BookingStatus,
  adminGetBookingSmsSettings,
  adminSaveBookingSmsSettings,
  adminGetBookingSmsBalance,
  adminListBookingSmsLogs,
  adminRefreshHaqPlusBulkResults,
  adminSendBookingSms,
  adminPreviewBookingBulkSms,
  adminSendBookingBulkSms,
} from "@/lib/bookings";
import {
  downloadBookingsCsv,
  downloadBookingsExcel,
  downloadBookingsWord,
  BOOKING_EXPORT_FIELDS,
  ATTENDANCE_EXPORT_FIELDS,
  DEFAULT_BOOKING_EXPORT_FIELDS,
  downloadBookingsJson,
  downloadImportTemplateCsv,
  mapBookingToExportRow,
  parseImportedBookingsFile,
  type ParsedImportRow,
  type ExportBookingRecord,
} from "@/lib/bookings/export-import";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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

function getSourceBadge(source: string | null | undefined) {
  const src = source ?? "website";
  if (src === "partner") {
    return { label: "পার্টনার সাইট", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  }
  if (src === "subdomain") {
    return { label: "সাবডোমেন", cls: "bg-sky-50 text-sky-700 border-sky-200" };
  }
  return { label: "আমাদের সাইট", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
}

function getSmsLogStatus(status: string) {
  if (status === "queued") return { label: "পাঠানোর অপেক্ষায়", cls: "bg-sky-50 text-sky-700" };
  if (status === "refunded") return { label: "পাঠানো হয়নি · ইউনিট ফেরত", cls: "bg-rose-50 text-rose-700" };
  if (status === "unknown_refunded") return { label: "ফল অনিশ্চিত · ইউনিট ফেরত", cls: "bg-amber-50 text-amber-700" };
  if (status === "success") return { label: "পাঠানো হয়েছে", cls: "bg-emerald-50 text-emerald-700" };
  if (status === "accepted") return { label: "গেটওয়ে গ্রহণ করেছে", cls: "bg-emerald-50 text-emerald-700" };
  if (status === "partial_unknown") return { label: "আংশিক ফলাফল", cls: "bg-amber-50 text-amber-700" };
  if (status === "uncertain") return { label: "ফল অনিশ্চিত", cls: "bg-amber-50 text-amber-700" };
  return { label: "ব্যর্থ", cls: "bg-rose-50 text-rose-700" };
}

function AdminBookingsPage() {
  const { formId: initialFormId } = Route.useSearch();
  const qc = useQueryClient();

  const listSubmissionsFn = useServerFn(adminListBookingSubmissions);
  const listFormsFn = useServerFn(adminListBookingForms);
  const updateFn = useServerFn(adminUpdateBookingSubmission);
  const attendanceFn = useServerFn(adminUpdateBookingAttendance);
  const deleteFn = useServerFn(adminDeleteBookingSubmission);
  const importFn = useServerFn(adminImportBookingSubmissions);
  const smsSettingsFn = useServerFn(adminGetBookingSmsSettings);
  const saveSmsFn = useServerFn(adminSaveBookingSmsSettings);
  const smsBalanceFn = useServerFn(adminGetBookingSmsBalance);
  const smsLogsFn = useServerFn(adminListBookingSmsLogs);
  const refreshHaqPlusResultsFn = useServerFn(adminRefreshHaqPlusBulkResults);
  const sendSmsFn = useServerFn(adminSendBookingSms);
  const previewBulkSmsFn = useServerFn(adminPreviewBookingBulkSms);
  const sendBulkSmsFn = useServerFn(adminSendBookingBulkSms);

  const [selectedFormId, setSelectedFormId] = useState<string>(initialFormId ?? "all");
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus | "attended">("pending");
  const [sourceFilter, setSourceFilter] = useState<"all" | "website" | "partner" | "subdomain">(
    "all",
  );
  const [mobileSearch, setMobileSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [smsOpen, setSmsOpen] = useState(false);
  const [bulkSmsOpen, setBulkSmsOpen] = useState(false);
  const [bulkFormId, setBulkFormId] = useState(initialFormId ?? "all");
  const [bulkStatus, setBulkStatus] = useState<"all" | "pending" | "confirmed" | "cancelled">("confirmed");
  const [bulkSource, setBulkSource] = useState<"all" | "website" | "partner" | "subdomain">("all");
  const [bulkMessage, setBulkMessage] = useState("");
  const [bulkConfirmed, setBulkConfirmed] = useState(false);
  const [bulkSending, setBulkSending] = useState(false);
  const [excludePriorBulk, setExcludePriorBulk] = useState(true);
  const [bulkCutoff, setBulkCutoff] = useState(() => Math.floor(Date.now() / 1000));
  const [bulkProgress, setBulkProgress] = useState<{ completed: number; total: number } | null>(null);

  useEffect(() => {
    if (!previewImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewImage(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewImage]);
  const [smsConfig, setSmsConfig] = useState({
    enabled: false,
    hasToken: false,
    token: "",
    provider: "pingoline" as "pingoline" | "haqplus",
    hasHaqplusKey: false,
    haqplusKey: "",
    onPending: false,
    onConfirmed: true,
    onCancelled: false,
    pendingTemplate: "আপনার বুকিং {booking_code} গ্রহণ করা হয়েছে। এটি পেন্ডিং আছে।",
    confirmedTemplate: "অভিনন্দন {name}, আপনার নিবন্ধন নিশ্চিত হয়েছে। এন্ট্রি আইডি: {entry_id}।",
    cancelledTemplate: "দুঃখিত {name}, আপনার বুকিং {booking_code} বাতিল করা হয়েছে।",
  });
  const [manualPhone, setManualPhone] = useState("");
  const [manualBookingId, setManualBookingId] = useState("");
  const [manualMessage, setManualMessage] = useState("");
  const [smsBalance, setSmsBalance] = useState<{
    balance: number | null;
    currency: string;
    rate: number | null;
    gatewayActive: boolean | null;
  } | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [smsSaving, setSmsSaving] = useState(false);
  const [manualSending, setManualSending] = useState(false);
  const [smsLogs, setSmsLogs] = useState<
    Array<{
      phone: string;
      event: string;
      status: string;
      providerResponse: string | null;
      createdAt: Date | number;
    }>
  >([]);

  // Import Dialog state
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<"excel" | "word">("excel");
  const [exportFields, setExportFields] = useState<(keyof ExportBookingRecord)[]>(DEFAULT_BOOKING_EXPORT_FIELDS);
  const [exportBusy, setExportBusy] = useState(false);
  const [importFormId, setImportFormId] = useState("");
  const [importFileName, setImportFileName] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [parsingFile, setParsingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const submissionsQ = useQuery({
    queryKey: ["admin", "booking-submissions"],
    queryFn: () => listSubmissionsFn(),
    refetchInterval: 30_000,
  });

  const formsQ = useQuery({
    queryKey: ["admin", "booking-forms"],
    queryFn: () => listFormsFn(),
  });

  const bulkAudienceQ = useQuery({
    queryKey: ["admin", "bulk-sms-audience", bulkFormId, bulkStatus, bulkSource, excludePriorBulk, bulkCutoff],
    queryFn: () => previewBulkSmsFn({ data: { formId: bulkFormId, status: bulkStatus, source: bulkSource, excludeBulkBefore: excludePriorBulk ? bulkCutoff : 0 } }),
    enabled: bulkSmsOpen,
    refetchOnWindowFocus: false,
  });

  async function handleSendBulkSms() {
    const audience = bulkAudienceQ.data;
    if (!audience || bulkSending) return;
    if (!bulkMessage.trim()) {
      toast.error("প্রথমে SMS বার্তার ঘরে পাঠানোর লেখাটি লিখুন।");
      document.getElementById("bulk-sms-message")?.focus();
      return;
    }
    if (!bulkConfirmed) {
      toast.error("প্রাপক ও বার্তা যাচাই করে নিচের ঘরে টিক দিন।");
      return;
    }
    setBulkSending(true);
    try {
      const settings = await smsSettingsFn();
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([settings.provider, audience.fingerprint, bulkMessage])));
      const campaignKey = `booking-sms-campaign:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
      let campaignId = sessionStorage.getItem(campaignKey);
      if (!campaignId) {
        campaignId = crypto.randomUUID();
        sessionStorage.setItem(campaignKey, campaignId);
      }
      const total = settings.provider === "haqplus" ? Math.ceil(audience.recipientCount / 100) : 1;
      let completed = 0;
      setBulkProgress({ completed, total });
      for (let batchIndex = 0; batchIndex < total; batchIndex++) {
        const result = await sendBulkSmsFn({ data: {
          formId: bulkFormId,
          status: bulkStatus,
          source: bulkSource,
          message: bulkMessage,
          fingerprint: audience.fingerprint,
          excludeBulkBefore: excludePriorBulk ? bulkCutoff : 0,
          campaignId,
          batchIndex,
        } });
        if (result.failed || result.uncertain || result.unprocessed || result.loggingWarning || ("batchStatus" in result && result.batchStatus !== "queued")) {
          throw new Error(`${completed}টি দল জমা হয়েছে। ${result.errorMessage ?? "পাঠানো থেমেছে। SMS লগ যাচাই করুন।"}`);
        }
        completed++;
        setBulkProgress({ completed, total });
      }
      setBulkConfirmed(false);
      setBulkSmsOpen(false);
      void smsLogsFn().then(setSmsLogs).catch(() => {});
      toast.success(`${audience.recipientCount} জনের SMS ${total}টি দলে সেবার সারিতে জমা হয়েছে। পরে ফলাফল যাচাই করুন।`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "বাল্ক SMS পাঠানো যায়নি।");
      void bulkAudienceQ.refetch();
    } finally {
      setBulkSending(false);
    }
  }

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; status: BookingStatus; adminNotes?: string | null }) =>
      updateFn({ data: payload }),
    onSuccess: (res, vars) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      if (vars.status === "confirmed" && res.confirmedSerial) {
        toast.success(`নিবন্ধন কনফার্ম হয়েছে! এন্ট্রি আইডি: ${res.confirmedSerial}`);
      } else {
        toast.success("বুকিং স্ট্যাটাস আপডেট হয়েছে!");
      }
    },
    onError: () => toast.error("আপডেট করা যায়নি"),
  });

  const attendanceMutation = useMutation({
    mutationFn: (payload: { id: string; attended: boolean }) =>
      attendanceFn({ data: payload }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      toast.success(
        res.attended ? "উপস্থিত (Check-in) চিহ্নিত হয়েছে!" : "উপস্থিতি বাতিল (Undo) করা হয়েছে।",
      );
    },
    onError: () => toast.error("উপস্থিতি আপডেট করা যায়নি"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success("বুকিং মুছে ফেলা হয়েছে");
    },
    onError: () => toast.error("মুছে ফেলা যায়নি"),
  });

  const importMutation = useMutation({
    mutationFn: (payload: { formId: string; rows: ParsedImportRow[] }) =>
      importFn({ data: payload }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-submissions"] });
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success(
        `${res.imported}টি নিবন্ধন সফলভাবে ইমপোর্ট হয়েছে!${res.skipped > 0 ? ` (${res.skipped}টি বাদ গেছে)` : ""}`,
      );
      setImportOpen(false);
      setParsedRows([]);
      setImportFileName("");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "ইমপোর্ট করা যায়নি"),
  });

  const allRows = submissionsQ.data ?? [];
  const filteredRows = allRows.filter((row) => {
    if (selectedFormId !== "all" && row.formId !== selectedFormId) return false;
    if (statusFilter === "attended") {
      if (!row.attended) return false;
    } else if (statusFilter !== "all" && row.status !== statusFilter) {
      return false;
    }
    if (sourceFilter !== "all" && (row.source ?? "website") !== sourceFilter) return false;
    return true;
  });

  async function handleSelectedExport() {
    if (!filteredRows.length || !exportFields.length || exportBusy) return;
    setExportBusy(true);
    try {
      const fields = BOOKING_EXPORT_FIELDS.filter((field) => exportFields.includes(field));
      if (exportFormat === "excel") {
        await downloadBookingsExcel(filteredRows, "seminar-registrations.xlsx", fields);
      } else {
        await downloadBookingsWord(filteredRows, "seminar-registrations.docx", fields);
      }
      setExportOpen(false);
      toast.success(`${filteredRows.length}টি নিবন্ধনের ফাইল ডাউনলোড হচ্ছে।`);
    } catch {
      toast.error("ফাইল তৈরি করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setExportBusy(false);
    }
  }

  const mobileFilteredRows = filteredRows.filter((r) => {
    const q = mobileSearch.trim().toLowerCase();
    if (!q) return true;
    const hay =
      `${r.confirmedSerial ?? ""} ${r.bookingCode} ${r.fullName} ${r.fatherName ?? ""} ${r.phone} ${r.institution ?? ""} ${r.previousInstitution ?? ""} ${r.address ?? ""} ${r.formTitle} ${r.source ?? ""}`.toLowerCase();
    return hay.includes(q);
  });

  const pendingCount = allRows.filter(
    (r) => (selectedFormId === "all" || r.formId === selectedFormId) && r.status === "pending",
  ).length;
  const confirmedCount = allRows.filter(
    (r) => (selectedFormId === "all" || r.formId === selectedFormId) && r.status === "confirmed",
  ).length;
  const attendedCount = allRows.filter(
    (r) => (selectedFormId === "all" || r.formId === selectedFormId) && Boolean(r.attended),
  ).length;
  const confirmedRevenue = allRows
    .filter(
      (r) => (selectedFormId === "all" || r.formId === selectedFormId) && r.status === "confirmed",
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

  const handleOpenImport = () => {
    const defaultForm = selectedFormId !== "all" ? selectedFormId : (formsQ.data?.[0]?.id ?? "");
    setImportFormId(defaultForm);
    setParsedRows([]);
    setImportFileName("");
    setImportOpen(true);
  };

  const openSmsSettings = async () => {
    setSmsOpen(true);
    try {
      const [settings, logs] = await Promise.all([smsSettingsFn(), smsLogsFn()]);
      setSmsConfig({ ...settings, token: "", haqplusKey: "" });
      setSmsLogs(logs);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "SMS settings load হয়নি");
    }
  };
  const saveSmsSettings = async () => {
    setSmsSaving(true);
    try {
      await saveSmsFn({ data: { ...smsConfig } });
      setSmsConfig((s) => ({ ...s, hasToken: s.hasToken || Boolean(s.token), hasHaqplusKey: s.hasHaqplusKey || Boolean(s.haqplusKey), token: "", haqplusKey: "" }));
      toast.success("SMS settings সংরক্ষিত");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Settings save হয়নি");
    } finally {
      setSmsSaving(false);
    }
  };

  const handleImportFilePick = async (file: File | undefined) => {
    if (!file) return;
    setParsingFile(true);
    try {
      const rows = await parseImportedBookingsFile(file);
      if (rows.length === 0) {
        toast.error("ফাইলে কোনো বৈধ নিবন্ধন ডাটা পাওয়া যায়নি (নাম ও মোবাইল আবশ্যক)।");
        setParsedRows([]);
        setImportFileName("");
      } else {
        setParsedRows(rows);
        setImportFileName(file.name);
        toast.success(`${rows.length}টি রেকর্ড পড়া হয়েছে — ইমপোর্ট করার জন্য প্রস্তুত।`);
      }
    } catch {
      toast.error("ফাইল পড়া যায়নি। সঠিক Excel (.xls), CSV বা JSON ফাইল দিন।");
    } finally {
      setParsingFile(false);
    }
  };

  const filterBar = (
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

      <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
        {(["pending", "confirmed", "attended", "cancelled", "all"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={cn(
              "px-2.5 py-1 rounded-md font-medium transition-colors",
              statusFilter === st
                ? st === "attended"
                  ? "bg-teal-600 text-white shadow-2xs"
                  : "bg-white text-[#5542F6] shadow-2xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            {st === "all"
              ? "সকল"
              : st === "pending"
                ? "পেন্ডিং"
                : st === "confirmed"
                  ? "কনফার্মড"
                  : st === "cancelled"
                    ? "বাতিল"
                    : `উপস্থিত (${attendedCount})`}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Bar & Export/Import Actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">বুকিং ও নিবন্ধন ইনবক্স</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            নিবন্ধন যাচাই, বিস্তারিত দেখা, Excel/CSV/JSON এক্সপোর্ট ও ইমপোর্ট করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={filteredRows.length === 0}
            onClick={() => { setExportFormat("excel"); setExportOpen(true); }}
            className="rounded-xl text-emerald-700 border-emerald-200 hover:bg-emerald-50 text-xs font-semibold"
          >
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
            Excel (.xlsx)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={filteredRows.length === 0}
            onClick={() => { setExportFormat("word"); setExportOpen(true); }}
            className="rounded-xl text-blue-700 border-blue-200 hover:bg-blue-50 text-xs font-semibold"
          >
            <FileText className="mr-1.5 h-3.5 w-3.5" />
            Word (.docx)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={filteredRows.length === 0}
            onClick={() => {
              setExportFormat("excel");
              setExportFields([...ATTENDANCE_EXPORT_FIELDS]);
              setExportOpen(true);
            }}
            className="rounded-xl text-xs font-semibold"
          >
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> উপস্থিতি তালিকা
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={filteredRows.length === 0}
            onClick={() => downloadBookingsCsv(filteredRows, "seminar-registrations.csv")}
            className="rounded-xl text-xs font-semibold"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            CSV
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={filteredRows.length === 0}
            onClick={() => downloadBookingsJson(filteredRows, "seminar-registrations.json")}
            className="rounded-xl text-xs font-semibold"
          >
            <FileJson className="mr-1.5 h-3.5 w-3.5" />
            JSON
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleOpenImport}
            className="rounded-xl bg-[#5542F6] hover:bg-[#4634d6] text-white text-xs font-semibold"
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            ইমপোর্ট করুন
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={openSmsSettings}>
            <MessageSquareText className="mr-1.5 h-4 w-4" /> SMS সেটিংস
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setBulkFormId(selectedFormId);
              setBulkCutoff(Math.floor(Date.now() / 1000));
              setExcludePriorBulk(true);
              void smsSettingsFn().then((settings) => setSmsConfig({ ...settings, token: "", haqplusKey: "" })).catch(() => {});
              setBulkStatus("confirmed");
              setBulkSource("all");
              setBulkConfirmed(false);
              setBulkSmsOpen(true);
            }}
          >
            <MessageSquareText className="mr-1.5 h-4 w-4" /> একসঙ্গে SMS
          </Button>
          <Button asChild size="sm" variant="outline" className="rounded-xl text-xs font-semibold">
            <Link to="/admin/forms">
              <ClipboardList className="mr-1.5 h-3.5 w-3.5" />
              ফর্ম ম্যানেজার
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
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
        <div className="rounded-2xl border border-teal-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-teal-700">উপস্থিত (Check-in)</p>
            <p className="text-2xl font-bold text-teal-600 mt-1">{attendedCount}</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-teal-50 flex items-center justify-center text-teal-600">
            <UserCheck className="h-5 w-5" />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">মোট নিবন্ধন / ফি</p>
            <p className="text-2xl font-bold text-[#5542F6] mt-1">
              {filteredRows.length}
              {confirmedRevenue > 0 ? ` · ৳${confirmedRevenue}` : ""}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-[#5542F6]/10 flex items-center justify-center text-[#5542F6]">
            <Banknote className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Mobile Responsive Card View (< md) */}
      <div className="md:hidden space-y-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              value={mobileSearch}
              onChange={(e) => setMobileSearch(e.target.value)}
              placeholder="সিরিয়াল, নাম বা মোবাইল দিয়ে খুঁজুন..."
              className="pl-9 rounded-xl h-10 text-sm"
            />
          </div>
          {filterBar}
        </div>

        {submissionsQ.isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#5542F6]" />
          </div>
        ) : mobileFilteredRows.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            কোনো নিবন্ধন পাওয়া যায়নি।
          </div>
        ) : (
          <div className="space-y-3">
            {mobileFilteredRows.map((r) => {
              const badge =
                STATUS_BADGE[(r.status as BookingStatus) ?? "pending"] ?? STATUS_BADGE.pending;
              const srcBadge = getSourceBadge(r.source);
              return (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {r.photoUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImage({
                              url: r.photoUrl!,
                              title: `${r.fullName} — সেলফি ছবি`,
                            })
                          }
                          className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#5542F6]"
                          title="বড় করে দেখুন"
                        >
                          <img
                            src={r.photoUrl}
                            alt={r.fullName}
                            className="h-11 w-11 rounded-full object-cover border border-slate-200 hover:opacity-90 transition-opacity"
                          />
                        </button>
                      ) : (
                        <div className="h-11 w-11 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-bold shrink-0">
                          {r.fullName.slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {r.confirmedSerial ? (
                            <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                              ID: {r.confirmedSerial}
                            </span>
                          ) : (
                            <span className="font-mono text-xs font-bold text-slate-400">
                              #{r.bookingCode}
                            </span>
                          )}
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              badge.className,
                            )}
                          >
                            {badge.label}
                          </span>
                          {r.attended && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                              <UserCheck className="h-2.5 w-2.5" />
                              উপস্থিত
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900 text-sm truncate mt-0.5">
                          {r.fullName}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0",
                        srcBadge.cls,
                      )}
                    >
                      <Globe className="h-2.5 w-2.5" />
                      {srcBadge.label}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-slate-600 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`tel:${r.phone}`}
                        className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800"
                      >
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {r.phone}
                      </a>
                      <span className="text-[11px] text-slate-400">
                        {r.createdAt
                          ? new Date(r.createdAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                            })
                          : ""}
                      </span>
                    </div>
                    {r.institution && (
                      <p className="flex items-start gap-1.5 text-slate-600">
                        <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{r.institution}</span>
                      </p>
                    )}
                    {r.address && (
                      <p className="text-[11px] text-slate-500 line-clamp-1">{r.address}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      asChild
                      size="sm"
                      className="flex-1 h-9 rounded-xl bg-[#5542F6] hover:bg-[#4634d6] text-white text-xs font-semibold"
                    >
                      <Link to="/admin/bookings/$submissionId" params={{ submissionId: r.id }}>
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        বিস্তারিত দেখুন
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant={r.attended ? "default" : "outline"}
                      className={cn(
                        "h-9 w-9 rounded-xl shrink-0",
                        r.attended
                          ? "bg-teal-600 text-white hover:bg-teal-700"
                          : "text-teal-700 border-teal-200 hover:bg-teal-50",
                      )}
                      disabled={attendanceMutation.isPending}
                      onClick={() =>
                        attendanceMutation.mutate({ id: r.id, attended: !r.attended })
                      }
                      title={r.attended ? "উপস্থিতি বাতিল করুন" : "উপস্থিত মার্ক করুন"}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                    </Button>
                    {r.status !== "confirmed" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl text-emerald-700 border-emerald-200 hover:bg-emerald-50 text-xs"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({
                            id: r.id,
                            status: "confirmed",
                            adminNotes: r.adminNotes,
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-9 w-9 rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50 shrink-0"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`"${r.fullName}" (#${r.bookingCode}) মুছে ফেলবেন?`)) {
                          deleteMutation.mutate(r.id);
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Table View (>= md) */}
      <div className="hidden md:block rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs overflow-hidden">
        <RecordList<AdminBookingSubmissionRow>
          title="নিবন্ধন তালিকা"
          rows={filteredRows}
          loading={submissionsQ.isLoading}
          error={submissionsQ.error}
          retry={() => submissionsQ.refetch()}
          searchText={(r) =>
            `${r.confirmedSerial ?? ""} ${r.bookingCode} ${r.fullName} ${r.fatherName ?? ""} ${r.phone} ${r.institution ?? ""} ${r.previousInstitution ?? ""} ${r.address ?? ""} ${r.idNumber ?? ""} ${r.transactionId ?? ""} ${r.senderNumber ?? ""} ${r.formTitle} ${r.source ?? ""}`
          }
          extra={filterBar}
          exportRow={(r) => mapBookingToExportRow(r) as unknown as Record<string, unknown>}
          columns={[
            {
              label: "এন্ট্রি আইডি ও তারিখ",
              render: (r) => (
                <div className="space-y-1">
                  {r.confirmedSerial ? (
                    <Link
                      to="/admin/bookings/$submissionId"
                      params={{ submissionId: r.id }}
                      className="inline-flex items-center rounded-lg bg-emerald-600 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white hover:bg-emerald-700"
                    >
                      ID: {r.confirmedSerial}
                    </Link>
                  ) : (
                    <Link
                      to="/admin/bookings/$submissionId"
                      params={{ submissionId: r.id }}
                      className="inline-flex items-center rounded-md border border-dashed border-slate-300 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-500 hover:text-[#5542F6]"
                      title="কনফার্ম করলে ৪ সংখ্যার আইডি তৈরি হবে"
                    >
                      অপেক্ষমাণ (#{r.bookingCode})
                    </Link>
                  )}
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
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({
                          url: r.photoUrl!,
                          title: `${r.fullName} — সেলফি ছবি`,
                        })
                      }
                      className="shrink-0 mt-0.5 rounded-full focus:outline-none focus:ring-2 focus:ring-[#5542F6]"
                      title="বড় করে দেখুন"
                    >
                      <img
                        src={r.photoUrl}
                        alt={r.fullName}
                        className="h-9 w-9 rounded-full object-cover border border-slate-200 hover:scale-105 transition-transform"
                      />
                    </button>
                  ) : (
                    <div className="h-9 w-9 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {r.fullName.slice(0, 1)}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    <Link
                      to="/admin/bookings/$submissionId"
                      params={{ submissionId: r.id }}
                      className="font-semibold text-slate-900 text-sm hover:text-[#5542F6] hover:underline"
                    >
                      {r.fullName}
                    </Link>
                    {r.fatherName && <p className="text-xs text-slate-500">পিতা: {r.fatherName}</p>}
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
              label: "প্রতিষ্ঠান ও ঠিকানা",
              render: (r) => (
                <div className="space-y-1 max-w-[230px]">
                  {r.institution && (
                    <p className="text-xs text-slate-700 flex items-start gap-1">
                      <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{r.institution}</span>
                    </p>
                  )}
                  {r.address && (
                    <p className="text-[11px] text-slate-500 truncate" title={r.address}>
                      {r.address}
                    </p>
                  )}
                </div>
              ),
            },
            {
              label: "সোর্স ও সিঙ্ক",
              render: (r) => {
                const srcBadge = getSourceBadge(r.source);
                return (
                  <div className="space-y-1 min-w-[115px]">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                        srcBadge.cls,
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
                  <div className="flex flex-col items-start gap-1">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        badge.className,
                      )}
                    >
                      {badge.label}
                    </span>
                    {r.attended && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10.5px] font-semibold text-teal-700">
                        <UserCheck className="h-3 w-3" />
                        উপস্থিত
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              label: "অ্যাকশন",
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs font-semibold text-[#5542F6] border-[#5542F6]/25 hover:bg-[#5542F6]/10"
                  >
                    <Link to="/admin/bookings/$submissionId" params={{ submissionId: r.id }}>
                      <Eye className="h-3.5 w-3.5 mr-1" />
                      ভিউ
                    </Link>
                  </Button>
                  <Button
                    size="icon"
                    variant={r.attended ? "default" : "outline"}
                    className={cn(
                      "h-7 w-7",
                      r.attended
                        ? "bg-teal-600 text-white hover:bg-teal-700"
                        : "text-teal-700 border-teal-200 hover:bg-teal-50",
                    )}
                    disabled={attendanceMutation.isPending}
                    onClick={() =>
                      attendanceMutation.mutate({ id: r.id, attended: !r.attended })
                    }
                    title={r.attended ? "উপস্থিতি বাতিল করুন" : "উপস্থিত মার্ক করুন"}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                  </Button>
                  {r.status !== "confirmed" && (
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-7 w-7 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: r.id,
                          status: "confirmed",
                          adminNotes: r.adminNotes,
                        })
                      }
                      title="কনফার্ম করুন"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {r.status === "pending" && (
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-7 w-7 text-amber-600 border-amber-200 hover:bg-amber-50"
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
                    className="h-7 w-7 text-rose-600 border-rose-200 hover:bg-rose-50"
                    disabled={deleteMutation.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          `"${r.fullName}" (#${r.bookingCode}) স্থায়ীভাবে মুছে ফেলবেন?`,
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

      <Dialog open={exportOpen} onOpenChange={(open) => { if (!exportBusy) setExportOpen(open); }}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-[calc(100vw-3rem)]">
          <DialogHeader className="border-b border-slate-200 px-5 py-4 pr-12 sm:px-6">
            <DialogTitle className="text-lg">নিবন্ধন এক্সপোর্ট করুন</DialogTitle>
            <DialogDescription>
              বর্তমান ফিল্টারে {filteredRows.length}টি নিবন্ধন আছে। ফাইলে কোন তথ্য থাকবে বেছে নিন।
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto px-5 py-4 sm:px-6">
            <div className="mb-4 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant={exportFormat === "excel" ? "default" : "outline"} onClick={() => setExportFormat("excel")}>Excel (.xlsx)</Button>
              <Button type="button" size="sm" variant={exportFormat === "word" ? "default" : "outline"} onClick={() => setExportFormat("word")}>Word (.docx)</Button>
            </div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-800">তথ্য নির্বাচন ({exportFields.length})</p>
              <div className="flex flex-wrap justify-end gap-3 text-xs font-medium text-[#5542F6]">
                <button type="button" onClick={() => setExportFields([...BOOKING_EXPORT_FIELDS])}>সব নির্বাচন</button>
                <button type="button" onClick={() => setExportFields([...DEFAULT_BOOKING_EXPORT_FIELDS])}>শুধু আইডি, নাম, মোবাইল</button>
                <button type="button" onClick={() => setExportFields([...ATTENDANCE_EXPORT_FIELDS])}>উপস্থিতি তালিকা</button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BOOKING_EXPORT_FIELDS.map((field) => (
                <label key={field} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={exportFields.includes(field)}
                    onChange={(event) => setExportFields((current) => event.target.checked ? [...current, field] : current.filter((item) => item !== field))}
                    className="h-4 w-4 accent-[#5542F6]"
                  />
                  <span>{field === "এন্ট্রি আইডি (৪ সংখ্যার)" ? "এন্ট্রি আইডি (NTID)" : field}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 sm:px-6">
            <p className="text-xs text-slate-500">{exportFields.length === 0 ? "অন্তত একটি তথ্য নির্বাচন করুন।" : `${exportFields.length}টি তথ্য ফাইলে থাকবে।`}</p>
            <Button type="button" disabled={exportBusy || exportFields.length === 0 || filteredRows.length === 0} onClick={() => void handleSelectedExport()}>
              {exportBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              ডাউনলোড করুন
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkSmsOpen} onOpenChange={(open) => { if (!bulkSending) setBulkSmsOpen(open); }}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-[calc(100vw-3rem)]">
          <DialogHeader className="border-b border-slate-200 px-5 py-4 pr-12 sm:px-6">
            <DialogTitle>একসঙ্গে SMS পাঠান</DialogTitle>
            <DialogDescription>একই বার্তা নির্বাচিত প্রাপকদের কাছে যাবে। পাঠানোর আগে সংখ্যা যাচাই করুন।</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant={bulkStatus === "confirmed" && bulkSource === "all" ? "default" : "outline"} onClick={() => { setBulkStatus("confirmed"); setBulkSource("all"); setBulkConfirmed(false); }}>
                কনফার্মড সবাই
              </Button>
              <Button type="button" size="sm" variant={bulkStatus === "all" && bulkSource === "website" ? "default" : "outline"} onClick={() => { setBulkStatus("all"); setBulkSource("website"); setBulkConfirmed(false); }}>
                আমাদের সাইটে নিবন্ধিত সবাই
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="bulk-sms-form">ফর্ম</Label>
                <select id="bulk-sms-form" value={bulkFormId} onChange={(event) => { setBulkFormId(event.target.value); setBulkConfirmed(false); }} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm">
                  <option value="all">সব ফর্ম</option>
                  {(formsQ.data ?? []).map((form) => <option key={form.id} value={form.id}>{form.title}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulk-sms-status">স্ট্যাটাস</Label>
                <select id="bulk-sms-status" value={bulkStatus} onChange={(event) => { setBulkStatus(event.target.value as typeof bulkStatus); setBulkConfirmed(false); }} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                  <option value="confirmed">কনফার্মড</option>
                  <option value="pending">পেন্ডিং</option>
                  <option value="cancelled">বাতিল</option>
                  <option value="all">সব স্ট্যাটাস</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bulk-sms-source">সোর্স</Label>
                <select id="bulk-sms-source" value={bulkSource} onChange={(event) => { setBulkSource(event.target.value as typeof bulkSource); setBulkConfirmed(false); }} className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                  <option value="all">সব সোর্স</option>
                  <option value="website">আমাদের সাইট</option>
                  <option value="partner">পার্টনার সাইট</option>
                  <option value="subdomain">সাবডোমেন</option>
                </select>
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm" aria-live="polite">
              <label className="mb-3 flex items-start gap-2"><input type="checkbox" checked={excludePriorBulk} disabled={bulkSending} onChange={(event) => { setExcludePriorBulk(event.target.checked); setBulkConfirmed(false); }} />আগে bulk SMS জমা হয়েছে বা ফল অনিশ্চিত—এমন নম্বর বাদ দিন</label>
              {bulkAudienceQ.isFetching ? (
                <p className="text-emerald-900">প্রাপকের সংখ্যা দেখা হচ্ছে…</p>
              ) : bulkAudienceQ.error ? (
                <p className="text-rose-700">প্রাপকের সংখ্যা পাওয়া যায়নি। আবার চেষ্টা করুন।</p>
              ) : bulkAudienceQ.data ? (
                <>
                  <p className="font-semibold text-emerald-950">{bulkAudienceQ.data.recipientCount}টি আলাদা বৈধ মোবাইল নম্বর</p>
                  <p className="mt-1 font-medium text-emerald-900">আগের SMS-এর {bulkAudienceQ.data.previouslySubmitted}টি নম্বর বাদ দেওয়া হয়েছে।</p>
                  <p className="mt-1 text-xs text-emerald-900/80">{bulkAudienceQ.data.totalBookings}টি নিবন্ধন · একই নম্বর {bulkAudienceQ.data.duplicatePhones} বার বাদ · অবৈধ নম্বর {bulkAudienceQ.data.invalidPhones}টি বাদ</p>
                  {bulkAudienceQ.data.recipientCount > (smsConfig.provider === "haqplus" ? 10000 : 1000) && <p className="mt-2 text-xs text-rose-700">এক প্রচারে সর্বোচ্চ {smsConfig.provider === "haqplus" ? "১০,০০০" : "১০০০"} জন। ফিল্টার দিয়ে তালিকা ছোট করুন।</p>}
                  {smsConfig.provider === "haqplus" && bulkAudienceQ.data.recipientCount > 0 && <p className="mt-2 text-xs text-emerald-900">১০০ জন করে {Math.ceil(bulkAudienceQ.data.recipientCount / 100)}টি দলে পাঠানো হবে।</p>}
                </>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bulk-sms-message">SMS বার্তা</Label>
              <Textarea id="bulk-sms-message" value={bulkMessage} onChange={(event) => { setBulkMessage(event.target.value); setBulkConfirmed(false); }} maxLength={1000} className="min-h-28" placeholder="সব প্রাপকের জন্য একই বার্তা লিখুন" />
              {!bulkMessage.trim() && <p className="text-xs font-medium text-amber-700">এই ঘরে নিজের SMS বার্তাটি লিখতে হবে। উপরের লেখাটি শুধু উদাহরণ।</p>}
              <p className="text-xs text-slate-500">{bulkMessage.length}/1000 অক্ষর। এখানে {"{name}"} বা {"{entry_id}"} ব্যবহার করবেন না; একই লেখা সবার কাছে যাবে।</p>
            </div>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              <input type="checkbox" checked={bulkConfirmed} onChange={(event) => setBulkConfirmed(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-700" />
              <span>আমি প্রাপক সংখ্যা ও বার্তা যাচাই করেছি। SMS পাঠালে নির্বাচিত সেবার খরচ হতে পারে। HaqPlus-এ ১০০ জন করে একাধিক দলে পাঠানো হবে; ফল পরে যাচাই করুন।</span>
            </label>
            {bulkSending && bulkProgress && <p className="text-sm font-medium text-emerald-800" aria-live="polite">{bulkProgress.total} দলের মধ্যে {bulkProgress.completed}টি জমা হয়েছে। এই পেজটি খোলা রাখুন।</p>}
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6">
            <Button type="button" variant="outline" disabled={bulkSending} onClick={() => setBulkSmsOpen(false)}>বাতিল</Button>
            <Button type="button" disabled={bulkSending || bulkAudienceQ.isFetching || !bulkAudienceQ.data || bulkAudienceQ.data.recipientCount < 1 || bulkAudienceQ.data.recipientCount > (smsConfig.provider === "haqplus" ? 10000 : 1000)} onClick={() => void handleSendBulkSms()}>
              {bulkSending ? "দলে দলে পাঠানো হচ্ছে…" : `${bulkAudienceQ.data?.recipientCount ?? 0} জনকে পাঠান`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={smsOpen} onOpenChange={setSmsOpen}>
        <DialogContent className="flex max-h-[min(92dvh,900px)] w-[calc(100vw-1.5rem)] max-w-2xl min-w-0 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-[calc(100vw-3rem)]">
          <DialogHeader>
            <div className="border-b border-slate-200 bg-white px-5 py-4 pr-12 sm:px-6">
              <DialogTitle className="flex items-center gap-2 text-lg text-slate-900">
                <MessageSquareText className="h-5 w-5 text-emerald-700" /> বুকিং SMS সেটিংস
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm">
                কখন SMS যাবে, বার্তার লেখা এবং ম্যানুয়াল পাঠানো এখান থেকে নিয়ন্ত্রণ করুন।
              </DialogDescription>
            </div>
          </DialogHeader>
          <div className="min-w-0 space-y-5 overflow-x-hidden overflow-y-auto bg-slate-50 px-4 py-5 text-sm sm:px-6">
            <section className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">SMS সেবা সংযোগ</h3>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-medium",
                    (smsConfig.provider === "haqplus" ? smsConfig.hasHaqplusKey : smsConfig.hasToken)
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700",
                  )}
                >
                  {(smsConfig.provider === "haqplus" ? smsConfig.hasHaqplusKey : smsConfig.hasToken) ? "API key সংরক্ষিত" : "API key প্রয়োজন"}
                </span>
              </div>
              <Label htmlFor="booking-sms-provider">SMS সেবা</Label>
              <select id="booking-sms-provider" className="h-10 w-full rounded-md border border-slate-200 bg-white px-3" value={smsConfig.provider} onChange={(e) => { setSmsConfig({ ...smsConfig, provider: e.target.value as "pingoline" | "haqplus" }); setSmsBalance(null); }}>
                <option value="pingoline">PingoLine</option>
                <option value="haqplus">HaqPlus</option>
              </select>
              {smsConfig.provider === "haqplus" ? (
                <>
                  <Label htmlFor="booking-sms-haqplus-key">HaqPlus API key</Label>
                  <Input id="booking-sms-haqplus-key" type="password" autoComplete="new-password" placeholder={smsConfig.hasHaqplusKey ? "নতুন key দিলে আগেরটি বদলাবে" : "HaqPlus API key দিন"} value={smsConfig.haqplusKey} onChange={(e) => setSmsConfig({ ...smsConfig, haqplusKey: e.target.value })} />
                  <p className="text-xs text-slate-500">সার্ভারে এনক্রিপ্ট করে রাখা হয়। SMS পাঠাতে HaqPlus-এর /partner/sms API ব্যবহার হবে।</p>
                </>
              ) : (
                <>
              <Label htmlFor="booking-sms-token">API token</Label>
              <Input
                id="booking-sms-token"
                type="password"
                autoComplete="new-password"
                placeholder={
                  smsConfig.hasToken
                    ? "নতুন token দিয়ে আগেরটি পরিবর্তন করুন"
                    : "PingoLine API token দিন"
                }
                value={smsConfig.token}
                onChange={(e) => setSmsConfig({ ...smsConfig, token: e.target.value })}
              />
              <p className="text-xs text-slate-500">সংরক্ষিত token এখানে দেখানো হয় না।</p>
                </>
              )}
            </section>
            <section className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <h3 className="font-semibold text-slate-900">স্বয়ংক্রিয় SMS</h3>
                <p className="mt-1 text-xs text-slate-500">
                  SMS চালু করে যে অবস্থাগুলোতে বার্তা পাঠাতে চান সেগুলো বেছে নিন।
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 p-3 font-medium text-slate-800">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-emerald-700"
                  checked={smsConfig.enabled}
                  onChange={(e) => setSmsConfig({ ...smsConfig, enabled: e.target.checked })}
                />
                স্বয়ংক্রিয় SMS চালু
              </label>
              <div className="grid gap-2 sm:grid-cols-3">
                {(["onPending", "onConfirmed", "onCancelled"] as const).map((key) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-slate-700"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-emerald-700"
                      checked={smsConfig[key]}
                      onChange={(e) => setSmsConfig({ ...smsConfig, [key]: e.target.checked })}
                    />
                    {key === "onPending"
                      ? "পেন্ডিং হলে"
                      : key === "onConfirmed"
                        ? "কনফার্ম হলে"
                        : "বাতিল হলে"}
                  </label>
                ))}
              </div>
              {(["pendingTemplate", "confirmedTemplate", "cancelledTemplate"] as const).map(
                (key) => (
                  <div key={key} className="space-y-2">
                    <Label htmlFor={key} className="font-medium text-slate-800">
                      {key === "pendingTemplate"
                        ? "পেন্ডিং SMS বার্তা"
                        : key === "confirmedTemplate"
                          ? "কনফার্ম SMS বার্তা"
                          : "বাতিল SMS বার্তা"}
                    </Label>
                    <Textarea
                      id={key}
                      className="min-h-20 w-full min-w-0 resize-y"
                      maxLength={1000}
                      value={smsConfig[key]}
                      onChange={(e) => setSmsConfig({ ...smsConfig, [key]: e.target.value })}
                    />
                    {key === "confirmedTemplate" && (
                      <p className="text-xs text-slate-500">
                        এখানে {"{entry_id}"} দিলে কনফার্ম হওয়ার পর চার সংখ্যার এন্ট্রি আইডি যাবে।
                      </p>
                    )}
                  </div>
                ),
              )}
              <p className="text-xs text-slate-500">
                ব্যবহারযোগ্য তথ্য: <code>{"{name}"}</code> নাম, <code>{"{booking_code}"}</code>{" "}
                বুকিং কোড, <code>{"{entry_id}"}</code> এন্ট্রি আইডি।
              </p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={smsSaving} onClick={saveSmsSettings}>
                  {smsSaving ? "সংরক্ষণ হচ্ছে…" : "সেটিংস সংরক্ষণ"}
                </Button>
                <Button
                  variant="outline"
                  disabled={balanceLoading}
                  onClick={async () => {
                    setBalanceLoading(true);
                    try {
                      setSmsBalance(await smsBalanceFn());
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Balance পাওয়া যায়নি");
                    } finally {
                      setBalanceLoading(false);
                    }
                  }}
                >
                  {balanceLoading ? "দেখা হচ্ছে…" : "SMS ব্যালান্স দেখুন"}
                </Button>
              </div>
              {smsBalance && (
                <div
                  className="grid gap-3 rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm sm:grid-cols-3"
                  aria-live="polite"
                >
                  <div>
                    <p className="text-xs text-slate-600">{smsConfig.provider === "haqplus" ? "অবশিষ্ট SMS ইউনিট" : "বর্তমান ব্যালান্স"}</p>
                    <p className="font-semibold text-emerald-900">
                      {smsBalance.balance === null
                        ? "তথ্য নেই"
                        : `${smsBalance.balance.toFixed(2)} ${smsBalance.currency}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">{smsConfig.provider === "haqplus" ? "প্রতি বার্তার ইউনিট" : "প্রতি SMS খরচ"}</p>
                    <p className="font-semibold text-emerald-900">
                      {smsBalance.rate === null
                        ? "তথ্য নেই"
                        : `${smsBalance.rate.toFixed(2)} ${smsBalance.currency}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">গেটওয়ে</p>
                    <p className="font-semibold text-emerald-900">
                      {smsBalance.gatewayActive === null
                        ? "তথ্য নেই"
                        : smsBalance.gatewayActive
                          ? "সক্রিয়"
                          : "নিষ্ক্রিয়"}
                    </p>
                  </div>
                </div>
              )}
            </section>
            <section className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <h3 className="font-semibold text-slate-900">ম্যানুয়াল SMS</h3>
                <p className="mt-1 text-xs text-slate-500">
                  কোনো নিবন্ধন বেছে নিন অথবা সরাসরি মোবাইল নম্বর লিখুন।
                </p>
              </div>
              <Label htmlFor="manual-sms-booking">প্রাপক</Label>
              <select
                id="manual-sms-booking"
                className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3"
                value={manualBookingId}
                onChange={(e) => {
                  const row = allRows.find((r) => r.id === e.target.value);
                  setManualBookingId(e.target.value);
                  setManualPhone(row?.phone ?? "");
                }}
              >
                <option value="">নতুন মোবাইল নম্বর</option>
                {allRows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fullName} · {r.bookingCode} · {r.phone}
                  </option>
                ))}
              </select>
              <Input
                aria-label="মোবাইল নম্বর"
                placeholder="মোবাইল নম্বর"
                value={manualPhone}
                onChange={(e) => {
                  setManualBookingId("");
                  setManualPhone(e.target.value);
                }}
              />
              <Textarea
                aria-label="SMS বার্তা"
                maxLength={1000}
                className="min-h-24"
                placeholder="বার্তা"
                value={manualMessage}
                onChange={(e) => setManualMessage(e.target.value)}
              />
              <Button
                disabled={manualSending || !manualPhone.trim() || !manualMessage.trim()}
                onClick={async () => {
                  setManualSending(true);
                  try {
                    await sendSmsFn({
                      data: {
                        phone: manualPhone,
                        message: manualMessage,
                        ...(manualBookingId ? { bookingId: manualBookingId } : {}),
                      },
                    });
                    toast.success("SMS পাঠানো হয়েছে");
                    setManualMessage("");
                    setSmsLogs(await smsLogsFn());
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "SMS যায়নি");
                  } finally {
                    setManualSending(false);
                  }
                }}
              >
                {manualSending ? "পাঠানো হচ্ছে…" : "SMS পাঠান"}
              </Button>
            </section>
            <section className="min-w-0 space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">সাম্প্রতিক SMS</h3>
                {smsLogs.some((log) => log.status === "queued") && <Button type="button" size="sm" variant="outline" onClick={async () => {
                  try { const result = await refreshHaqPlusResultsFn(); setSmsLogs(await smsLogsFn()); toast.success(`${result.updated}টি SMS-এর ফল আপডেট হয়েছে।`); }
                  catch (error) { toast.error(error instanceof Error ? error.message : "ফল দেখা যায়নি"); }
                }}>HaqPlus ফলাফল দেখুন</Button>}
              </div>
              <div className="max-h-40 overflow-y-auto text-xs">
                {smsLogs.length === 0 && <p className="text-slate-500">এখনো কোনো SMS লগ নেই।</p>}
                {smsLogs.map((log, i) => (
                  <div
                    key={i}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-1 border-b py-2 last:border-0"
                  >
                    <span className="min-w-0 break-all text-slate-700">
                      {log.phone} · {log.event} · {new Date(log.createdAt).toLocaleString("bn-BD")}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium",
                        getSmsLogStatus(log.status).cls,
                      )}
                    >
                      {getSmsLogStatus(log.status).label}
                    </span>
                    {(log.status === "failed" || log.status === "uncertain" || log.status === "partial_unknown") && log.providerResponse && (
                      <p className="w-full break-words text-rose-700">{log.providerResponse}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-lg w-[95vw] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">নিবন্ধন ডাটা ইমপোর্ট করুন</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Excel (<code>.xls</code>), <code>.csv</code> অথবা <code>.json</code> ফাইল আপলোড করে
              একসাথে একাধিক নিবন্ধন যুক্ত করুন।
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="import-form-select" className="text-xs font-semibold text-slate-700">
                কোন ফর্মে ইমপোর্ট করবেন?
              </Label>
              <select
                id="import-form-select"
                value={importFormId}
                onChange={(e) => setImportFormId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800"
              >
                {(formsQ.data ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-slate-700">
                  ফাইল নির্বাচন করুন (.xls / .csv / .json)
                </Label>
                <button
                  type="button"
                  onClick={downloadImportTemplateCsv}
                  className="text-xs font-semibold text-[#5542F6] hover:underline"
                >
                  স্যাম্পল CSV ডাউনলোড
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,.xls,text/csv,application/json,application/vnd.ms-excel"
                className="hidden"
                onChange={(e) => {
                  handleImportFilePick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center hover:border-[#5542F6] hover:bg-[#5542F6]/[0.03] transition-colors"
              >
                {parsingFile ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#5542F6]" />
                ) : (
                  <Upload className="h-6 w-6 text-slate-400" />
                )}
                <span className="text-xs sm:text-sm font-semibold text-slate-700">
                  {importFileName || "ফাইল সিলেক্ট করতে ক্লিক করুন"}
                </span>
                <span className="text-[11px] text-slate-400">
                  সাপোর্টেড: Excel (.xls), CSV (.csv), JSON (.json) — সর্বোচ্চ ৫০০ সারি
                </span>
              </button>
            </div>

            {parsedRows.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900 space-y-1">
                <p className="font-bold">
                  মোট {parsedRows.length}টি বৈধ রেকর্ড ইমপোর্টের জন্য প্রস্তুত!
                </p>
                <p className="text-emerald-800/85 truncate">
                  উদাহরণ: {parsedRows[0].fullName} ({parsedRows[0].phone})
                  {parsedRows.length > 1 ? ` এবং আরও ${parsedRows.length - 1} জন` : ""}
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setImportOpen(false)}
              >
                বাতিল
              </Button>
              <Button
                type="button"
                disabled={!importFormId || parsedRows.length === 0 || importMutation.isPending}
                onClick={() => importMutation.mutate({ formId: importFormId, rows: parsedRows })}
                className="rounded-xl bg-[#5542F6] hover:bg-[#4634d6] text-white font-bold"
              >
                {importMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ইমপোর্ট হচ্ছে...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    ইমপোর্ট নিশ্চিত করুন ({parsedRows.length})
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* In-Page Image Preview Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-xs"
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
