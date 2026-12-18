import * as React from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  Building2,
  Crown,
  HeartHandshake,
  Image as ImageIcon,
  Phone,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { useLanguage, type LocalizedText } from "@/lib/i18n";

interface MembershipTier {
  id: string;
  icon: typeof Crown;
  title: LocalizedText;
  amount: LocalizedText;
  cadence: LocalizedText;
  description: LocalizedText;
  featured?: boolean;
  badge?: LocalizedText;
  accentClasses: string;
  iconBgClasses: string;
}

const MEMBERSHIP_TIERS: MembershipTier[] = [
  {
    id: "guardian",
    icon: Crown,
    title: {
      bn: "অভিভাবক সদস্য",
      en: "Guardian Member",
      ar: "العضو الراعي",
    },
    amount: {
      bn: "৫০,০০০ টাকা",
      en: "BDT 50,000",
      ar: "٥٠,٠٠٠ تاكا",
    },
    cadence: {
      bn: "এককালীন",
      en: "One-time contribution",
      ar: "لمرة واحدة",
    },
    description: {
      bn: "প্রতিষ্ঠানের অভিভাবকত্ব গ্রহণ এবং পরামর্শ, অভিজ্ঞতা ও দিকনির্দেশনার মাধ্যমে সার্বিক উন্নয়নে অবদান রাখার প্রত্যয়ে যিনি যুক্ত হবেন।",
      en: "For patrons who take guardianship of the institute and contribute to its overall development through counsel, experience, and guidance.",
      ar: "لمن يتولى رعاية المعهد ويسهم في تطويره الشامل عبر المشورة والخبرة والتوجيه.",
    },
    accentClasses: "border-amber-700/25 hover:border-amber-600/60",
    iconBgClasses: "bg-amber-900/10 text-amber-900",
  },
  {
    id: "founding",
    icon: Award,
    title: {
      bn: "প্রতিষ্ঠাতা সদস্য",
      en: "Founding Member",
      ar: "العضو المؤسس",
    },
    amount: {
      bn: "২৫,০০০ টাকা",
      en: "BDT 25,000",
      ar: "٢٥,٠٠٠ تاكا",
    },
    cadence: {
      bn: "এককালীন",
      en: "One-time contribution",
      ar: "لمرة واحدة",
    },
    description: {
      bn: "প্রতিষ্ঠানের প্রাতিষ্ঠানিক ভিত্তি গঠন, পরিকল্পনা ও বিকাশের প্রাথমিক অভিযাত্রায় যিনি অংশীদার হবেন।",
      en: "For partners joining the foundational journey of building the institutional base, planning, and early growth.",
      ar: "لمن يشارك في المرحلة التأسيسية لبناء القاعدة المؤسسية والتخطيط والنمو.",
    },
    featured: true,
    badge: {
      bn: "বিশেষ আহ্বান",
      en: "Special Call",
      ar: "دعوة خاصة",
    },
    accentClasses:
      "border-[#5e1f10]/40 ring-2 ring-[#d4a442]/45 shadow-xl shadow-[#5e1f10]/10",
    iconBgClasses: "bg-[#5e1f10] text-[#ffd84d]",
  },
  {
    id: "lifetime",
    icon: HeartHandshake,
    title: {
      bn: "আজীবন সদস্য",
      en: "Lifetime Member",
      ar: "عضو مدى الحياة",
    },
    amount: {
      bn: "১০,০০০ টাকা",
      en: "BDT 10,000",
      ar: "١٠,٠٠٠ تاكا",
    },
    cadence: {
      bn: "এককালীন",
      en: "One-time contribution",
      ar: "لمرة واحدة",
    },
    description: {
      bn: "প্রতিষ্ঠানের শিক্ষা, গবেষণা ও কল্যাণমূলক কার্যক্রমের সঙ্গে আজীবন সম্পৃক্ত থাকার প্রত্যয়ে যিনি যুক্ত হবেন।",
      en: "For individuals committed to a lifelong association with the institute's education, research, and welfare initiatives.",
      ar: "لمن يرتبط مدى الحياة ببرامج المعهد التعليمية والبحثية والخيرية.",
    },
    accentClasses: "border-emerald-800/20 hover:border-emerald-700/50",
    iconBgClasses: "bg-emerald-900/10 text-emerald-900",
  },
  {
    id: "land-donor",
    icon: Building2,
    title: {
      bn: "জমিদাতা সদস্য",
      en: "Land Donor Member",
      ar: "عضو متبرع بالأرض",
    },
    amount: {
      bn: "৫,০০০ টাকা",
      en: "BDT 5,000",
      ar: "٥,٠٠٠ تاكا",
    },
    cadence: {
      bn: "প্রতি বর্গফুট জমির মূল্য হিসেবে অনুদান",
      en: "Per sq. ft. land contribution",
      ar: "لكل قدم مربع من الأرض",
    },
    description: {
      bn: "প্রতিষ্ঠানের নিজস্ব স্থায়ী ক্যাম্পাস নির্মাণে ভূমি সংগ্রহ ও উন্নয়নের উদ্যোগে যিনি অবদান রাখবেন।",
      en: "For supporters contributing to land acquisition and development for the institute's own permanent campus.",
      ar: "لمن يسهم في شراء الأرض وتطويرها لبناء الحرم الدائم للمعهد.",
    },
    accentClasses: "border-stone-400/40 hover:border-amber-700/50",
    iconBgClasses: "bg-stone-800/10 text-stone-800",
  },
];

export function MembershipCallout() {
  const { t } = useLanguage();
  const [posterOpen, setPosterOpen] = React.useState(false);

  React.useEffect(() => {
    if (!posterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPosterOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [posterOpen]);

  return (
    <section
      id="membership-invitation"
      className="relative overflow-hidden border-y border-amber-900/15 bg-gradient-to-b from-[#fbf7ee] via-[#f5ecdc] to-[#fbf7ee] py-16 md:py-24"
    >
      {/* Subtle decorative radial glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-amber-300/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-0 h-72 w-96 rounded-full bg-emerald-900/10 blur-3xl"
      />

      <div className="container relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
        {/* Top Header & Intro */}
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#5e1f10]/20 bg-[#5e1f10]/10 px-4 py-1.5 text-xs font-bold tracking-wide text-[#5e1f10] sm:text-sm">
            <Sparkles className="h-4 w-4 text-amber-700" />
            <span>
              {t({
                bn: "সদস্যপদ আহ্বান • ইমাম শাহ ওয়ালিউল্লাহ রহ. রিসার্চ ইনস্টিটিউট",
                en: "Membership Invitation • Imam Shah Waliullah (Rah.) Research Institute",
                ar: "دعوة للعضوية • معهد الإمام شاه ولي الله الدهلوي للدراسات والبحوث",
              })}
            </span>
          </div>

          <h2 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-[#143c2b] sm:text-4xl md:text-5xl">
            {t({
              bn: "একটি দ্বীনি ও ইলমি অভিযাত্রায় আপনিও হোন অংশীদার",
              en: "Become a Partner in a Sacred & Scholarly Journey",
              ar: "كن شريكًا في مسيرة دينية وعلمية مباركة",
            })}
          </h2>

          <p className="mt-5 text-base leading-relaxed text-stone-700 sm:text-lg">
            {t({
              bn: "অষ্টাদশ শতাব্দীর উপমহাদেশের মহান সংস্কারক ইমাম শাহ ওয়ালিউল্লাহ দেহলভী রহ.-এর সমৃদ্ধ ইলমি, ফিকরি ও সংস্কারমূলক চিন্তাধারার পুনর্জাগরণ, সমকালীন বুদ্ধিবৃত্তিক চ্যালেঞ্জ মোকাবিলা এবং যোগ্য আলেম, গবেষক ও দাঈ গড়ে তোলার প্রত্যয়ে প্রতিষ্ঠিত হয়েছে ‘ইমাম শাহ ওয়ালিউল্লাহ রহ. রিসার্চ ইনস্টিটিউট’।",
              en: "Established to revive the rich scholarly, intellectual, and reformist legacy of the great 18th-century reformer Imam Shah Waliullah Dehlawi (Rah.), address contemporary ideological challenges, and nurture capable scholars, researchers, and callers to Islam.",
              ar: "تأسس المعهد لإحياء التراث العلمي والفكري والإصلاحي للإمام شاه ولي الله الدهلوي رحمه الله، ومواجهة التحديات الفكرية المعاصرة، وإعداد العلماء والباحثين والدعاة.",
            })}
          </p>

          {/* Key Leadership Highlight Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold text-stone-800 sm:text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-800/20 bg-white/80 px-3.5 py-1.5 shadow-sm">
              <UserCheck className="h-4 w-4 text-[#143c2b]" />
              {t({
                bn: "শুভসূচনা: শায়খ খলীলুর রহমান সাজ্জাদ নোমানী (হাফিযাহুল্লাহ)",
                en: "Inaugurated by: Shaykh Khalilur Rahman Sajjad Nomani (Hafizahullah)",
                ar: "الافتتاح: الشيخ خليل الرحمن سجاد النعماني (حفظه الله)",
              })}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-800/20 bg-white/80 px-3.5 py-1.5 shadow-sm">
              <Crown className="h-4 w-4 text-amber-700" />
              {t({
                bn: "চেয়ারম্যান: শায়খ মাওলানা মুহাম্মাদ সালমান (হাফিযাহুল্লাহ)",
                en: "Chairman: Shaykh Mawlana Muhammad Salman (Hafizahullah)",
                ar: "رئيس المعهد: الشيخ مولانا محمد سلمان (حفظه الله)",
              })}
            </span>
          </div>

          <p className="mx-auto mt-4 max-w-3xl text-sm leading-relaxed text-stone-600 sm:text-base">
            {t({
              bn: "প্রতিষ্ঠানের প্রাতিষ্ঠানিক ভিত্তি সুদৃঢ় করা, উচ্চতর শিক্ষা, গবেষণা ও প্রকাশনা কার্যক্রম সম্প্রসারণ এবং একটি স্থায়ী ক্যাম্পাস গড়ে তোলার লক্ষ্যে সম্মানিত আলেম, শিক্ষাবিদ, গবেষক, শুভানুধ্যায়ী ও জ্ঞানানুরাগীদের সদস্য হওয়ার আহ্বান জানানো হচ্ছে।",
              en: "To strengthen the institutional foundation, expand higher education, research and publications, and establish a permanent campus, we warmly invite respected scholars, educators, researchers, and well-wishers to become members.",
              ar: "ندعو العلماء والمربين والباحثين والمحبين للانضمام لعضوية المعهد لتعزيز بنيته المؤسسية وتوسيع برامج التعليم والبحث والنشر وبناء حرمه الدائم.",
            })}
          </p>
        </div>

        {/* 4 Prominent Floating Membership Cards */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {MEMBERSHIP_TIERS.map((tier) => {
            const Icon = tier.icon;
            return (
              <div
                key={tier.id}
                className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-3.5 shadow-md transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl sm:rounded-3xl sm:p-6 ${tier.accentClasses}`}
              >
                {tier.badge && (
                  <div className="absolute -top-3 right-2.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#5e1f10] to-[#7c2d12] px-2.5 py-0.5 text-[10px] font-bold text-[#ffd84d] shadow-md sm:-top-3.5 sm:right-5 sm:px-3.5 sm:py-1 sm:text-xs">
                    <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span>{t(tier.badge)}</span>
                  </div>
                )}

                <div>
                  {/* Icon + Title */}
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl ${tier.iconBgClasses}`}
                    >
                      <Icon className="h-4 w-4 sm:h-6 sm:w-6" />
                    </div>
                    <h3 className="text-[15px] font-extrabold leading-snug text-stone-900 sm:text-xl">
                      {t(tier.title)}
                    </h3>
                  </div>

                  {/* Highlighted Amount Box */}
                  <div
                    className={`mt-3 rounded-xl px-2.5 py-2.5 sm:mt-5 sm:rounded-2xl sm:px-4 sm:py-3.5 ${
                      tier.featured
                        ? "bg-gradient-to-br from-[#5e1f10] to-[#3f140a] text-white"
                        : "border border-amber-900/10 bg-[#faf5ea] text-stone-900"
                    }`}
                  >
                    <div
                      className={`text-base font-black leading-tight tracking-tight sm:text-2xl lg:text-[1.65rem] ${
                        tier.featured ? "text-[#ffd84d]" : "text-[#143c2b]"
                      }`}
                    >
                      {t(tier.amount)}
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-semibold leading-snug sm:text-xs ${
                        tier.featured ? "text-amber-100/90" : "text-stone-600"
                      }`}
                    >
                      {t(tier.cadence)}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="mt-2.5 text-xs leading-relaxed text-stone-600 sm:mt-4 sm:text-sm">
                    {t(tier.description)}
                  </p>
                </div>

                {/* Card Action */}
                <div className="mt-4 pt-1 sm:mt-6 sm:pt-2">
                  <Link
                    to="/membership"
                    className={`inline-flex w-full items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold transition-all sm:gap-2 sm:px-4 sm:py-3 sm:text-sm ${
                      tier.featured
                        ? "bg-[#143c2b] text-white shadow-md hover:bg-[#0f2e21]"
                        : "border border-[#143c2b]/20 bg-[#143c2b]/5 text-[#143c2b] hover:bg-[#143c2b] hover:text-white"
                    }`}
                  >
                    <span className="truncate">
                      {t({
                        bn: "সদস্য হোন",
                        en: "Apply Now",
                        ar: "قدّم للعضوية",
                      })}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-1 sm:h-4 sm:w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Highlight Row: Special Callout + Direct Contact */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Special Callout (বিশেষ আহ্বান) */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#5e1f10] via-[#4a180c] to-[#2e0e07] p-7 text-white shadow-xl sm:p-9 lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#ffd84d]/10 blur-2xl"
            />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#ffd84d]/30 bg-[#ffd84d]/10 px-3.5 py-1 text-xs font-bold text-[#ffd84d]">
                <Award className="h-4 w-4" />
                <span>
                  {t({
                    bn: "বিশেষ আহ্বান",
                    en: "Special Appeal",
                    ar: "نداء خاص",
                  })}
                </span>
              </div>

              <h3 className="mt-4 text-2xl font-extrabold text-[#ffd84d] sm:text-3xl">
                {t({
                  bn: "আপনিও হোন প্রতিষ্ঠাতা সদস্য!",
                  en: "Become a Founding Member Today!",
                  ar: "كن عضوًا مؤسسًا اليوم!",
                })}
              </h3>

              <p className="mt-2 text-base font-bold text-amber-100">
                {t({
                  bn: "এককালীন সর্বনিম্ন অনুদান ২৫,০০০ টাকা",
                  en: "Minimum one-time contribution: BDT 25,000",
                  ar: "الحد الأدنى للتبرع لمرة واحدة: ٢٥,٠٠٠ تاكا",
                })}
              </p>

              <p className="mt-4 text-sm leading-relaxed text-amber-50/90 sm:text-base">
                {t({
                  bn: "একটি প্রতিষ্ঠানের সূচনালগ্নে পাশে দাঁড়ানো মানে শুধু আর্থিক সহযোগিতা নয়; বরং একটি স্বপ্ন, একটি আদর্শ ও একটি প্রাতিষ্ঠানিক অভিযাত্রার ভিত্তি নির্মাণে অংশ নেওয়া। আপনার অংশগ্রহণে সমৃদ্ধ হোক এ উদ্যোগ। আপনার সহযোগিতায় এগিয়ে যাক এ অভিযাত্রা।",
                  en: "Standing beside an institution at its inception is not merely financial support; it is participating in building the foundation of a dream, an ideal, and a lasting scholarly journey. May your participation enrich this noble initiative.",
                  ar: "إن الوقوف بجانب مؤسسة في بدايتها ليس مجرد دعم مالي، بل هو مشاركة في بناء حلم ومبدأ ومسيرة علمية راسخة.",
                })}
              </p>
            </div>
          </div>

          {/* Direct Contact & Actions */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#143c2b]/15 bg-white p-7 shadow-lg sm:p-9 lg:col-span-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#143c2b]">
                {t({
                  bn: "যোগাযোগ ও সদস্যপদ গ্রহণ",
                  en: "Contact & Membership Enrollment",
                  ar: "للتواصل والانضمام للعضوية",
                })}
              </div>

              <h3 className="mt-2 text-xl font-extrabold text-[#5e1f10] sm:text-2xl">
                {t({
                  bn: "ড. মাওলানা শহীদুল ইসলাম ফারুকী",
                  en: "Dr. Mawlana Shahidul Islam Faruqi",
                  ar: "د. مولانا شهيد الإسلام فاروقي",
                })}
              </h3>
              <p className="mt-1 text-sm font-semibold text-stone-600">
                {t({
                  bn: "নির্বাহী পরিচালক, ইমাম শাহ ওয়ালিউল্লাহ রহ. রিসার্চ ইনস্টিটিউট",
                  en: "Executive Director, Imam Shah Waliullah (Rah.) Research Institute",
                  ar: "المدير التنفيذي، معهد الإمام شاه ولي الله رحمه الله للدراسات والبحوث",
                })}
              </p>

              {/* Clickable Phone Numbers */}
              <div className="mt-5 flex flex-wrap gap-2.5">
                <a
                  href="tel:+8801974392665"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#143c2b]/20 bg-[#143c2b]/5 px-4 py-2.5 text-sm font-extrabold text-[#143c2b] transition-colors hover:bg-[#143c2b] hover:text-white"
                >
                  <Phone className="h-4 w-4" />
                  <span>{t({ bn: "০১৯৭৪৩৯২৬৬৫", en: "01974-392665", ar: "01974-392665" })}</span>
                </a>
                <a
                  href="tel:+8801774392665"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#143c2b]/20 bg-[#143c2b]/5 px-4 py-2.5 text-sm font-extrabold text-[#143c2b] transition-colors hover:bg-[#143c2b] hover:text-white"
                >
                  <Phone className="h-4 w-4" />
                  <span>{t({ bn: "০১৭৭৪৩৯২৬৬৫", en: "01774-392665", ar: "01774-392665" })}</span>
                </a>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/membership"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#143c2b] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[#0f2e21]"
              >
                <span>
                  {t({
                    bn: "অনলাইনে আবেদন করুন",
                    en: "Apply Online",
                    ar: "قدّم عبر الإنترنت",
                  })}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 text-sm font-bold text-stone-700 transition-colors hover:bg-stone-100"
              >
                <ImageIcon className="h-4 w-4" />
                <span>
                  {t({
                    bn: "মূল পোস্টার দেখুন",
                    en: "View Poster",
                    ar: "عرض الملصق",
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Resolution Poster Modal */}
      {posterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPosterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Membership Invitation Poster"
        >
          <div
            className="relative max-h-[92vh] max-w-3xl overflow-auto rounded-2xl bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPosterOpen(false)}
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white shadow-lg transition-transform hover:scale-105"
              aria-label="Close poster"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src="/images/membership-invitation-poster.jpg"
              alt={t({
                bn: "ইমাম শাহ ওয়ালিউল্লাহ রহ. রিসার্চ ইনস্টিটিউট সদস্যপদ আহ্বান",
                en: "Imam Shah Waliullah Research Institute Membership Invitation",
                ar: "دعوة عضوية معهد الإمام شاه ولي الله للدراسات والبحوث",
              })}
              className="h-auto w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
