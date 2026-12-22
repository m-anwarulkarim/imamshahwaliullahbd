import { useLanguage, type LocalizedText } from "@/lib/i18n";

interface Leader {
  name: LocalizedText;
  role: LocalizedText;
  image: string;
  position: string;
}

const leaders: Leader[] = [
  {
    name: {
      bn: "শায়খ মাওলানা মুহাম্মাদ সালমান",
      en: "Shaykh Mawlana Muhammad Salman",
      ar: "الشيخ مولانا محمد سلمان",
    },
    role: {
      bn: "উপদেষ্টা পরিষদের চেয়ারম্যান",
      en: "Chairman, Advisory Council",
      ar: "رئيس المجلس الاستشاري",
    },
    image: "/leadership/muhammad-salman.jpg",
    position: "50% 18%",
  },
  {
    name: {
      bn: "মাওলানা আব্দুর রাযযাক নদভী",
      en: "Mawlana Abdur Razzaq Nadwi",
      ar: "مولانا عبد الرزاق الندوي",
    },
    role: {
      bn: "অভিভাবক পরিষদের চেয়ারম্যান",
      en: "Chairman, Guardians Council",
      ar: "رئيس مجلس الرعاية",
    },
    image: "/leadership/abdur-razzaq-nadwi.jpg",
    position: "50% 24%",
  },
  {
    name: {
      bn: "শায়খ ড. শহীদুল ইসলাম ফারুকী",
      en: "Shaykh Dr. Shahidul Islam Faruqi",
      ar: "الشيخ الدكتور شهيد الإسلام الفاروقي",
    },
    role: { bn: "পরিচালক", en: "Director", ar: "المدير" },
    image: "/leadership/shahidul-islam-faruqi.jpg",
    position: "50% 25%",
  },
];

export function LeadershipMessages() {
  const { t } = useLanguage();

  return (
    <section
      aria-labelledby="leadership-heading"
      className="relative overflow-hidden bg-cream/30 py-16 sm:py-20"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="container relative mx-auto px-6">
        <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
            {t({ bn: "নেতৃত্ব", en: "Leadership", ar: "القيادة" })}
          </p>
          <h2
            id="leadership-heading"
            className="mt-3 text-3xl font-bold leading-snug text-primary sm:text-4xl"
          >
            {t({
              bn: "আমাদের নেতৃত্ব ও দিকনির্দেশনা",
              en: "Our Leadership and Guidance",
              ar: "قيادتنا وتوجيهاتنا",
            })}
          </h2>
          <div aria-hidden="true" className="mx-auto mt-5 h-1 w-16 rounded-full bg-accent" />
        </div>

        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          {leaders.map((leader) => (
            <article
              key={leader.image}
              className="relative flex flex-col items-center overflow-hidden rounded-3xl border border-primary/10 bg-background/90 px-6 pb-8 pt-9 text-center shadow-[0_12px_40px_-20px_rgba(0,65,45,0.25)] sm:px-8 sm:pb-10"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-accent to-transparent"
              />
              <div className="rounded-full border border-accent/40 bg-accent/5 p-2">
                <img
                  src={leader.image}
                  alt={t(leader.name)}
                  width={192}
                  height={192}
                  loading="lazy"
                  decoding="async"
                  style={{ objectPosition: leader.position }}
                  className="h-44 w-44 rounded-full object-cover sm:h-48 sm:w-48"
                />
              </div>
              <p className="mt-7 text-sm font-semibold leading-relaxed text-primary/70">
                {t(leader.role)}
              </p>
              <h3 className="mt-3 text-xl font-bold leading-relaxed text-primary sm:text-2xl">
                {t(leader.name)}
              </h3>
              <div aria-hidden="true" className="mt-6 h-0.5 w-10 rounded-full bg-accent/70" />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
