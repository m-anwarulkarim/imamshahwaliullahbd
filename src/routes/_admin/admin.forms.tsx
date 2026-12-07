import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Plus,
  Copy,
  Check,
  ExternalLink,
  Pencil,
  Trash2,
  ClipboardList,
  Users,
  Clock,
  CheckCircle2,
  Calendar,
  MapPin,
  Banknote,
  Loader2,
  Eye,
} from "lucide-react";
import { adminHead } from "@/lib/admin-ui";
import {
  adminListBookingForms,
  adminCreateBookingForm,
  adminUpdateBookingForm,
  adminToggleBookingFormActive,
  adminDeleteBookingForm,
  parseEligibility,
  normalizeSlug,
  type AdminBookingFormRow,
} from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_admin/admin/forms")({
  head: () => adminHead("ফর্ম ও বুকিং ম্যানেজার"),
  component: AdminBookingFormsPage,
});

interface FormState {
  id?: string;
  title: string;
  slug: string;
  theme: string;
  organizer: string;
  description: string;
  eventDate: string;
  location: string;
  eligibilityText: string;
  feeAmount: string;
  paymentMethod: string;
  paymentNumber: string;
  paymentInstructions: string;
  requirePaymentProof: boolean;
  showFatherName: boolean;
  showInstitution: boolean;
  showEmail: boolean;
  showAddress: boolean;
  seatLimit: string;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  title: "",
  slug: "",
  theme: "",
  organizer: "পয়ামে ইনসানিয়াত বাংলাদেশ",
  description: "",
  eventDate: "",
  location: "ঢাকা, বাংলাদেশ",
  eligibilityText: "",
  feeAmount: "0",
  paymentMethod: "বিকাশ (bKash)",
  paymentNumber: "01774392665",
  paymentInstructions:
    "উপরের বিকাশ নাম্বারে নির্ধারিত ফি সেন্ড মানি করে আপনার সেন্ডার নাম্বার ও ট্রানজেকশন আইডি (TrxID) নিচের ঘরে প্রদান করুন।",
  requirePaymentProof: true,
  showFatherName: true,
  showInstitution: true,
  showEmail: false,
  showAddress: false,
  seatLimit: "",
  isActive: true,
};

function rowToState(row: AdminBookingFormRow): FormState {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    theme: row.theme ?? "",
    organizer: row.organizer ?? "",
    description: row.description ?? "",
    eventDate: row.eventDate ?? "",
    location: row.location ?? "",
    eligibilityText: parseEligibility(row.eligibilityJson).join("\n"),
    feeAmount: String(row.feeAmount ?? 0),
    paymentMethod: row.paymentMethod ?? "বিকাশ (bKash)",
    paymentNumber: row.paymentNumber ?? "",
    paymentInstructions: row.paymentInstructions ?? "",
    requirePaymentProof: row.requirePaymentProof,
    showFatherName: row.showFatherName,
    showInstitution: row.showInstitution,
    showEmail: row.showEmail,
    showAddress: row.showAddress,
    seatLimit: row.seatLimit != null ? String(row.seatLimit) : "",
    isActive: row.isActive,
  };
}

function AdminBookingFormsPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminListBookingForms);
  const createFn = useServerFn(adminCreateBookingForm);
  const updateFn = useServerFn(adminUpdateBookingForm);
  const toggleFn = useServerFn(adminToggleBookingFormActive);
  const deleteFn = useServerFn(adminDeleteBookingForm);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [formState, setFormState] = useState<FormState>(EMPTY_FORM);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const formsQ = useQuery({
    queryKey: ["admin", "booking-forms"],
    queryFn: () => listFn(),
    refetchInterval: 30_000,
  });

  const forms = formsQ.data ?? [];

  const saveMutation = useMutation({
    mutationFn: async (state: FormState) => {
      const payload = {
        title: state.title,
        slug: normalizeSlug(state.slug),
        theme: state.theme || null,
        organizer: state.organizer || null,
        description: state.description || null,
        eventDate: state.eventDate || null,
        location: state.location || null,
        eligibilityText: state.eligibilityText || null,
        feeAmount: Number(state.feeAmount || 0),
        paymentMethod: state.paymentMethod || null,
        paymentNumber: state.paymentNumber || null,
        paymentInstructions: state.paymentInstructions || null,
        requirePaymentProof: state.requirePaymentProof,
        showFatherName: state.showFatherName,
        showInstitution: state.showInstitution,
        showEmail: state.showEmail,
        showAddress: state.showAddress,
        seatLimit: state.seatLimit.trim() ? Number(state.seatLimit) : null,
        isActive: state.isActive,
      };
      if (state.id) {
        return updateFn({ data: { id: state.id, ...payload } });
      }
      return createFn({ data: payload });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success(formState.id ? "ফর্ম আপডেট হয়েছে!" : "নতুন নিবন্ধন ফর্ম তৈরি হয়েছে!");
      setDialogOpen(false);
      setFormState(EMPTY_FORM);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "সংরক্ষণ করা যায়নি");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleFn({ data: { id, isActive } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success("ফর্মের স্ট্যাটাস পরিবর্তন হয়েছে");
    },
    onError: () => toast.error("স্ট্যাটাস পরিবর্তন করা যায়নি"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "booking-forms"] });
      toast.success("ফর্ম মুছে ফেলা হয়েছে");
    },
    onError: () => toast.error("মুছে ফেলা যায়নি"),
  });

  const copyShareLink = async (form: AdminBookingFormRow) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://imamshahwaliullahbd.com";
    const url = `${origin}/register/${form.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(form.id);
      toast.success("শেয়ার লিংক কপি হয়েছে!");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

  const totalForms = forms.length;
  const activeForms = forms.filter((f) => f.isActive).length;
  const totalSubmissions = forms.reduce((acc, f) => acc + f.totalSubmissions, 0);
  const pendingSubmissions = forms.reduce((acc, f) => acc + f.pendingSubmissions, 0);

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ফর্ম ও বুকিং ম্যানেজার</h1>
          <p className="text-sm text-slate-500 mt-1">
            সেমিনার, কর্মশালা ও ইভেন্টের জন্য নতুন নিবন্ধন ফর্ম তৈরি, লিংক শেয়ার এবং নিয়ন্ত্রণ করুন।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/admin/bookings">
              <Users className="mr-2 h-4 w-4" />
              সকল বুকিং দেখুন ({totalSubmissions})
            </Link>
          </Button>
          <Button
            onClick={() => {
              setFormState(EMPTY_FORM);
              setDialogOpen(true);
            }}
            className="rounded-xl bg-[#5542F6] hover:bg-[#4735e0] text-white shadow-md shadow-[#5542F6]/20"
          >
            <Plus className="mr-2 h-4 w-4" />
            নতুন ফর্ম তৈরি করুন
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">মোট ফর্ম</span>
            <ClipboardList className="h-4 w-4 text-[#5542F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{totalForms}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">সক্রিয় ফর্ম</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{activeForms}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">মোট নিবন্ধন / বুকিং</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{totalSubmissions}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">পেন্ডিং যাচাই</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">{pendingSubmissions}</p>
        </div>
      </div>

      {/* Forms List */}
      {formsQ.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#5542F6]" />
        </div>
      ) : formsQ.error ? (
        <div className="rounded-2xl border border-destructive/20 bg-white p-10 text-center">
          <p className="text-destructive mb-3">ফর্ম তালিকা লোড করা যায়নি।</p>
          <Button variant="outline" onClick={() => formsQ.refetch()}>
            আবার চেষ্টা করুন
          </Button>
        </div>
      ) : forms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-semibold text-slate-700">এখনো কোনো ফর্ম তৈরি করা হয়নি</p>
          <Button
            className="mt-4 bg-[#5542F6] hover:bg-[#4735e0]"
            onClick={() => {
              setFormState(EMPTY_FORM);
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            প্রথম ফর্ম তৈরি করুন
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {forms.map((form) => (
            <div
              key={form.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        form.isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          form.isActive ? "bg-emerald-500" : "bg-slate-400"
                        )}
                      />
                      {form.isActive ? "চালু (Active)" : "বন্ধ (Closed)"}
                    </span>
                    <code className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      /register/{form.slug}
                    </code>
                    {form.organizer && (
                      <span className="text-xs text-slate-500">• {form.organizer}</span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900 leading-snug">{form.title}</h2>

                  {form.theme && (
                    <p className="text-xs text-slate-500 line-clamp-2">{form.theme}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#5542F6]">
                      <Banknote className="h-3.5 w-3.5" />
                      {form.feeAmount > 0
                        ? `৳${form.feeAmount} (${form.paymentNumber || form.paymentMethod || "Paid"})`
                        : "বিনামূল্যে"}
                    </span>
                    {form.eventDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {form.eventDate}
                      </span>
                    )}
                    {form.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {form.location}
                      </span>
                    )}
                  </div>
                </div>

                {/* Submission Counters + Controls */}
                <div className="flex flex-col gap-3 lg:items-end shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-slate-500">মোট</p>
                      <p className="text-sm font-bold text-slate-900">{form.totalSubmissions}</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-amber-700">পেন্ডিং</p>
                      <p className="text-sm font-bold text-amber-700">{form.pendingSubmissions}</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 text-center">
                      <p className="text-[10px] font-medium text-emerald-700">কনফার্মড</p>
                      <p className="text-sm font-bold text-emerald-700">
                        {form.confirmedSubmissions}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 mr-1">
                      <Switch
                        checked={form.isActive}
                        onCheckedChange={(checked) =>
                          toggleMutation.mutate({ id: form.id, isActive: checked })
                        }
                        aria-label="Toggle active"
                      />
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl h-8 text-xs"
                      onClick={() => copyShareLink(form)}
                    >
                      {copiedId === form.id ? (
                        <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      লিংক কপি
                    </Button>

                    <Button asChild size="sm" variant="outline" className="rounded-xl h-8 text-xs">
                      <a
                        href={`/register/${form.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                        প্রিভিউ
                      </a>
                    </Button>

                    <Button
                      asChild
                      size="sm"
                      className="rounded-xl h-8 text-xs bg-[#5542F6] hover:bg-[#4735e0] text-white"
                    >
                      <Link to="/admin/bookings" search={{ formId: form.id }}>
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        বুকিং দেখুন
                      </Link>
                    </Button>

                    <Button
                      size="icon"
                      variant="outline"
                      className="rounded-xl h-8 w-8"
                      onClick={() => {
                        setFormState(rowToState(form));
                        setDialogOpen(true);
                      }}
                      aria-label="Edit form"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      size="icon"
                      variant="outline"
                      className="rounded-xl h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => {
                        if (
                          window.confirm(
                            `আপনি কি নিশ্চিত "${form.title}" ফর্মটি এবং এর অধীনে থাকা সকল বুকিং মুছে ফেলতে চান?`
                          )
                        ) {
                          deleteMutation.mutate(form.id);
                        }
                      }}
                      aria-label="Delete form"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {formState.id ? "নিবন্ধন ফর্ম এডিট করুন" : "নতুন নিবন্ধন / বুকিং ফর্ম তৈরি করুন"}
            </DialogTitle>
            <DialogDescription>
              ফর্মের তথ্য, ফি, পেমেন্ট নাম্বার এবং কোন কোন ফিল্ড দেখাতে চান তা নির্ধারণ করুন।
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate(formState);
            }}
            className="space-y-4 pt-2"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>ফর্ম / প্রোগ্রামের শিরোনাম *</Label>
                <Input
                  required
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  placeholder="যেমন: দিনব্যাপী বুদ্ধিবৃত্তিক সেমিনার ও প্রশিক্ষণ কর্মশালা ২০২৬"
                />
              </div>

              <div className="space-y-1.5">
                <Label>URL স্লাগ (ইংরেজি, স্পেস ছাড়া) *</Label>
                <Input
                  required
                  value={formState.slug}
                  onChange={(e) =>
                    setFormState({ ...formState, slug: e.target.value.toLowerCase() })
                  }
                  placeholder="seminar-2026"
                  className="font-mono"
                />
                <p className="text-[11px] text-slate-400">
                  লিংক হবে: /register/{normalizeSlug(formState.slug || "your-slug")}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label>আয়োজক</Label>
                <Input
                  value={formState.organizer}
                  onChange={(e) => setFormState({ ...formState, organizer: e.target.value })}
                  placeholder="পয়ামে ইনসানিয়াত বাংলাদেশ ও জমিয়াতুল মুছলিহীন"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>মূল প্রতিপাদ্য / শীর্ষক (ঐচ্ছিক)</Label>
                <Textarea
                  rows={2}
                  value={formState.theme}
                  onChange={(e) => setFormState({ ...formState, theme: e.target.value })}
                  placeholder="সেমিনারের মূল প্রতিপাদ্য..."
                />
              </div>

              <div className="space-y-1.5">
                <Label>তারিখ / সময়</Label>
                <Input
                  value={formState.eventDate}
                  onChange={(e) => setFormState({ ...formState, eventDate: e.target.value })}
                  placeholder="যেমন: ১৫ ডিসেম্বর ২০২৬, সকাল ৯টা"
                />
              </div>

              <div className="space-y-1.5">
                <Label>স্থান</Label>
                <Input
                  value={formState.location}
                  onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                  placeholder="যেমন: কাকরাইল অডিটোরিয়াম, ঢাকা"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>যারা নিবন্ধন করতে পারবেন (প্রতি লাইনে একটি করে শর্ত লিখুন)</Label>
                <Textarea
                  rows={4}
                  value={formState.eligibilityText}
                  onChange={(e) =>
                    setFormState({ ...formState, eligibilityText: e.target.value })
                  }
                  placeholder={"কওমি মাদরাসা থেকে দাওরায়ে হাদিস সম্পন্ন...\nবিভিন্ন বিশ্ববিদ্যালয়ের শিক্ষার্থী..."}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)</Label>
                <Textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                />
              </div>
            </div>

            {/* Payment Settings */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                ফি ও পেমেন্ট কনফিগারেশন
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">নিবন্ধন ফি (টাকা)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formState.feeAmount}
                    onChange={(e) => setFormState({ ...formState, feeAmount: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">পেমেন্ট মাধ্যম</Label>
                  <Input
                    value={formState.paymentMethod}
                    onChange={(e) =>
                      setFormState({ ...formState, paymentMethod: e.target.value })
                    }
                    placeholder="বিকাশ (bKash)"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">পেমেন্ট নাম্বার</Label>
                  <Input
                    value={formState.paymentNumber}
                    onChange={(e) =>
                      setFormState({ ...formState, paymentNumber: e.target.value })
                    }
                    placeholder="01774392665"
                    className="font-mono"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">আসন সংখ্যা (খালি রাখলে আনলিমিটেড)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={formState.seatLimit}
                    onChange={(e) => setFormState({ ...formState, seatLimit: e.target.value })}
                    placeholder="আনলিমিটেড"
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white px-3 py-2 mt-5">
                  <Label className="text-xs">পেমেন্ট TrxID / নাম্বার বাধ্যতামূলক</Label>
                  <Switch
                    checked={formState.requirePaymentProof}
                    onCheckedChange={(v) =>
                      setFormState({ ...formState, requirePaymentProof: v })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">পেমেন্ট নির্দেশনা</Label>
                <Textarea
                  rows={2}
                  value={formState.paymentInstructions}
                  onChange={(e) =>
                    setFormState({ ...formState, paymentInstructions: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Field Toggles */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                ফর্মের ফিল্ড সেটিংস
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-xl border bg-white px-3 py-2">
                  <Label className="text-xs">পিতার নাম দেখান</Label>
                  <Switch
                    checked={formState.showFatherName}
                    onCheckedChange={(v) => setFormState({ ...formState, showFatherName: v })}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white px-3 py-2">
                  <Label className="text-xs">অধ্যয়নরত প্রতিষ্ঠান দেখান</Label>
                  <Switch
                    checked={formState.showInstitution}
                    onCheckedChange={(v) => setFormState({ ...formState, showInstitution: v })}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white px-3 py-2">
                  <Label className="text-xs">ইমেইল ফিল্ড দেখান</Label>
                  <Switch
                    checked={formState.showEmail}
                    onCheckedChange={(v) => setFormState({ ...formState, showEmail: v })}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white px-3 py-2">
                  <Label className="text-xs">ঠিকানা ফিল্ড দেখান</Label>
                  <Switch
                    checked={formState.showAddress}
                    onCheckedChange={(v) => setFormState({ ...formState, showAddress: v })}
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white px-3 py-2 sm:col-span-2">
                  <Label className="text-xs font-semibold text-emerald-700">
                    নিবন্ধন চালু রাখুন (Active)
                  </Label>
                  <Switch
                    checked={formState.isActive}
                    onCheckedChange={(v) => setFormState({ ...formState, isActive: v })}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                disabled={saveMutation.isPending}
                className="bg-[#5542F6] hover:bg-[#4735e0] text-white"
              >
                {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {formState.id ? "আপডেট সংরক্ষণ করুন" : "ফর্ম তৈরি করুন"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
