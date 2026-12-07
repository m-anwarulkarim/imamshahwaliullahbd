import { createFileRoute, Link } from "@tanstack/react-router";
import { Calendar, MapPin, ArrowRight, ClipboardList, Banknote, Users } from "lucide-react";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/button";
import { getActiveBookingForms } from "@/lib/bookings";
import { useLanguage } from "@/lib/i18n";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/_public/register/")({
  head: () =>
    seo({
      title: "অনলাইন নিবন্ধন ও বুকিং — Online Registration | ISWDRI",
      description:
        "ইমাম শাহ ওয়ালিউল্লাহ দেহলভী রহ. রিসার্চ ইনস্টিটিউট ও সহযোগী সংগঠনের সেমিনার, প্রশিক্ষণ কর্মশালা ও প্রোগ্রামের অনলাইন নিবন্ধন।",
      path: "/register",
    }),
  loader: () => getActiveBookingForms(),
  component: RegisterIndexPage,
});

function RegisterIndexPage() {
  const { t } = useLanguage();
  const forms = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-background">
      <PageHero
        eyebrow={t({
          en: "Online Registration",
          bn: "অনলাইন নিবন্ধন ও বুকিং",
          ar: "التسجيل عبر الإنترنت",
        })}
        title={t({
          en: "Seminars & Workshops Registration",
          bn: "চলমান সেমিনার ও কর্মশালা নিবন্ধন",
          ar: "التسجيل في الندوات وورش العمل",
        })}
        subtitle={t({
          en: "Select an active program below to view eligibility requirements and complete your registration online.",
          bn: "নিচের চলমান প্রোগ্রাম, সেমিনার বা প্রশিক্ষণ কর্মশালা থেকে আপনার পছন্দের ইভেন্টটি নির্বাচন করে অনলাইনে নিবন্ধন সম্পন্ন করুন।",
          ar: "اختر البرنامج النشط أدناه للاطلاع على شروط التسجيل وإتمام التسجيل عبر الإنترنت.",
        })}
      />

      <section className="container mx-auto max-w-5xl px-6 pb-24">
        {forms.length === 0 ? (
          <div className="rounded-3xl border border-primary/10 bg-card p-12 text-center shadow-sm">
            <ClipboardList className="mx-auto mb-4 h-12 w-12 text-primary/30" />
            <h2 className="text-xl font-bold text-primary">
              {t({
                en: "No Active Registrations",
                bn: "বর্তমানে কোনো চলমান নিবন্ধন নেই",
                ar: "لا توجد تسجيلات نشطة حاليًا",
              })}
            </h2>
            <p className="mt-2 text-muted-foreground">
              {t({
                en: "Please check back later for upcoming seminars and workshops.",
                bn: "আসন্ন সেমিনার ও কর্মশালার নিবন্ধন চালু হলে এখানে দেখতে পাবেন।",
                ar: "يرجى التحقق لاحقًا للندوات وورش العمل القادمة.",
              })}
            </p>
          </div>
        ) : (
          <div className="grid gap-6">
            {forms.map((form) => {
              const seatsFull =
                form.seatLimit != null &&
                form.seatLimit > 0 &&
                form.submissionCount >= form.seatLimit;

              return (
                <article
                  key={form.id}
                  className="group relative overflow-hidden rounded-3xl border border-primary/15 bg-card p-6 md:p-8 shadow-sm transition-all hover:border-primary/30 hover:shadow-xl"
                >
                  <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-3 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                          {seatsFull ? "আসন পূর্ণ" : "নিবন্ধন চলছে"}
                        </span>
                        {form.organizer && (
                          <span className="rounded-full bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
                            {form.organizer}
                          </span>
                        )}
                      </div>

                      {form.theme && (
                        <p className="text-xs md:text-sm italic text-muted-foreground leading-relaxed border-l-2 border-accent pl-3">
                          “{form.theme}”
                        </p>
                      )}

                      <h2 className="text-2xl font-bold text-primary leading-snug">
                        {form.title}
                      </h2>

                      <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-muted-foreground">
                        {form.eventDate && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-accent" />
                            {form.eventDate}
                          </span>
                        )}
                        {form.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-accent" />
                            {form.location}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                          <Banknote className="h-4 w-4 text-accent" />
                          {form.feeAmount > 0 ? `নিবন্ধন ফি: ৳${form.feeAmount}` : "বিনামূল্যে নিবন্ধন"}
                        </span>
                        {form.seatLimit && (
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="h-4 w-4 text-accent" />
                            আসন: {form.submissionCount}/{form.seatLimit}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <Button asChild size="lg" className="w-full md:w-auto rounded-xl">
                        <Link to="/register/$slug" params={{ slug: form.slug }}>
                          নিবন্ধন করুন
                          <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
