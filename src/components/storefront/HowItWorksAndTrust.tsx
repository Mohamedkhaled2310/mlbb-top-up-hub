import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronDown,
  Crown,
  Gamepad2,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  Zap,
} from "lucide-react";

const STEPS = [
  {
    num: "01",
    icon: Gamepad2,
    title: "اختر لعبتك وباقتك",
    desc: "تصفح الألعاب والخدمات الرقمية واختر الباقة والسيرفر المناسب لحسابك بأفضل سعر حي.",
    color: "from-rose-500 to-orange-500",
  },
  {
    num: "02",
    icon: UserCheck,
    title: "أدخل الـ ID وتحقّق تلقائياً",
    desc: "اكتب معرف حسابك (Player ID) وهنظهرلك اسم اللاعب فوراً عشان تتأكد 100% قبل الدفع.",
    color: "from-cyan-500 to-blue-600",
  },
  {
    num: "03",
    icon: Zap,
    title: "ادفع واستلم خلال ثوانٍ",
    desc: "أكّد الطلب عبر واتساب أو محفظة التاجر وهيوصلك الشحن أو الكود مباشرة لحسابك.",
    color: "from-emerald-500 to-teal-600",
  },
];

const REVIEWS = [
  {
    name: "أحمد طارق",
    tag: "Mobile Legends",
    text: "أسرع شحن ويكلي باس جربته، الاسم ظهر أوتوماتيك والشحن وصل في أقل من دقيقة والأسعار ممتازة جداً.",
    rating: 5,
  },
  {
    name: "يوسف محمود",
    tag: "PUBG Mobile • UC",
    text: "بشحن شدات ببجي منهم باستمرار، مفيش طلبات باسورد ولا تأخير، والتعامل على واتساب محترم جداً.",
    rating: 5,
  },
  {
    name: "كريم سمير",
    tag: "تاجر معتمد",
    text: "بوابة التجار فرّقت معايا جداً — أسعار الجملة واضحة والشحن الآلي شغال 24 ساعة من غير انتظار.",
    rating: 5,
  },
];

const FAQS = [
  {
    q: "هل أحتاج لإعطاء كلمة سر حسابي (Password) للشحن؟",
    a: "إطلاقاً! جميع عمليات شحن الألعاب في METO STORE تتم بشكل رسمي وآمن 100% باستخدام معرف اللاعب (Player ID / Zone ID) فقط، ولا نطلب أي كلمات سر أو صلاحيات دخول لحسابك.",
  },
  {
    q: "كم يستغرق وصول الشحن بعد تأكيد الدفع؟",
    a: "معظم الطلبات تصل خلال 10 إلى 30 ثانية عبر نظام الربط الآلي المباشر، وفي أوقات الذروة لا تتجاوز بضع دقائق مع متابعة فورية من فريق الدعم.",
  },
  {
    q: "ما هي طرق الدفع المتاحة للزبائن والتجار؟",
    a: "متاح الدفع عبر فودافون كاش، إنستا باي (InstaPay)، أورانج كاش، اتصالات كاش، والتحويل البنكي. كما يمتلك التجار المسجلون محفظة داخلية للشحن الآلي الفوري بضغطة زر.",
  },
  {
    q: "ماذا لو لم أعرف سيرفر أو منطقة حسابي (Region)؟",
    a: "عند إدخال الـ Player ID في صفحة اللعبة، يقوم النظام تلقائياً بالتحقق من اسم اللاعب ومنطقة الحساب ويختارلك الباقات المتوافقة مع سيرفرك لتجنب أي خطأ.",
  },
  {
    q: "كيف أنضم كـ تاجر (Reseller) وأحصل على أسعار الجملة؟",
    a: "يمكنك التواصل معنا مباشرة عبر واتساب لتفعيل حساب تاجر خاص بك، وستحصل على لوحة تحكم متكاملة بأسعار الجملة، شحن آلي فوري، متابعة الأرباح، ودعم عملات متعددة.",
  },
];

export function HowItWorksSection() {
  return (
    <section aria-labelledby="how-it-works-heading" className="space-y-4">
      <div className="text-center max-w-2xl mx-auto space-y-1">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-0.5 text-[11px] font-bold text-primary">
          <Sparkles className="h-3.5 w-3.5" /> خطوات بسيطة وسريعة
        </span>
        <h2 id="how-it-works-heading" className="text-lg sm:text-2xl font-black text-foreground tracking-tight">
          إزاي تشحن في 3 خطوات بس؟
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground">
          تجربة شحن سلسة ومؤمّنة بالكامل من أول اختيار الباقة لحد وصولها جوه اللعبة
        </p>
      </div>

      <div className="relative grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
        {/* Connector line on desktop */}
        <div
          aria-hidden
          className="hidden md:block absolute top-12 right-[18%] left-[18%] h-0.5 bg-gradient-to-l from-rose-500/40 via-cyan-500/40 to-emerald-500/40 pointer-events-none"
        />
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              style={{ animationDelay: `${idx * 80}ms` }}
              className="animate-meto-card meto-glow-card relative rounded-2xl border border-border bg-card p-5 text-center md:text-right flex flex-col items-center md:items-start gap-3 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between w-full">
                <div
                  className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${step.color} text-white flex items-center justify-center shadow-lg`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <span className="text-3xl font-black font-mono text-muted-foreground/25 select-none">{step.num}</span>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-extrabold text-foreground">{step.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function MerchantCtaBanner() {
  return (
    <section
      className="meto-shine meto-shine-auto relative overflow-hidden rounded-3xl border border-emerald-500/35 p-5 sm:p-8 text-white shadow-xl"
      style={{
        background:
          "radial-gradient(110% 140% at 100% 0%, rgba(16, 185, 129, 0.32) 0%, transparent 55%), radial-gradient(90% 120% at 0% 100%, rgba(6, 182, 212, 0.24) 0%, transparent 60%), linear-gradient(125deg, #064e3b 0%, #022c22 48%, #0f172a 100%)",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-20 -left-20 h-60 w-60 rounded-full bg-[#10b981]/25 blur-3xl animate-meto-orb"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-[#06b6d4]/20 blur-3xl animate-meto-orb"
        style={{ animationDelay: "3s" }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6">
        <div className="space-y-3 text-center lg:text-right max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-extrabold text-[#a7f3d0] backdrop-blur-sm">
            <Crown className="h-3.5 w-3.5 text-[#6ee7b7]" /> برنامج التجار والموزعين المعتمدين
          </div>
          <h2 className="text-xl sm:text-3xl font-black tracking-tight text-white">
            عندك متجر أو صفحة شحن ألعاب؟ <span className="text-[#6ee7b7]">اشتغل بأسعار الجملة!</span>
          </h2>
          <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
            افتح حساب تاجر في <span dir="ltr" className="font-bold text-white">METO STORE</span> واستفد من تنفيذ آلي فوري
            على مدار الساعة، أسعار جملة تنافسية، محفظة ذكية، ودعم لجميع الألعاب والبطاقات الرقمية.
          </p>
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-1 text-[11px] text-white/95">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 border border-white/15 px-2.5 py-1">
              <TrendingUp className="h-3.5 w-3.5 text-[#6ee7b7]" /> هوامش ربح ممتازة
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 border border-white/15 px-2.5 py-1">
              <Zap className="h-3.5 w-3.5 text-[#fcd34d]" /> تنفيذ آلي 24/7
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 border border-white/15 px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#67e8f9]" /> استرداد تلقائي للطلبات الفاشلة
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 w-full sm:w-auto">
          <Link
            to="/merchant"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#34d399] hover:bg-[#6ee7b7] px-5 py-3 text-xs sm:text-sm font-black text-[#022c22] shadow-lg shadow-black/25 transition-all hover:-translate-y-0.5"
          >
            <span>دخول بوابة التاجر</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <a
            href="https://wa.me/201070459339?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%AA%D9%81%D8%B9%D9%8A%D9%84%20%D8%AD%D8%B3%D8%A7%D8%A8%20%D8%AA%D8%A7%D8%AC%D8%B1%20%D9%81%D9%8A%20METO%20STORE"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/15 hover:bg-white/25 px-5 py-3 text-xs sm:text-sm font-bold text-white backdrop-blur transition-colors"
          >
            <MessageCircle className="h-4 w-4 text-[#6ee7b7]" />
            <span>اطلب حساب تاجر</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section className="max-w-3xl mx-auto space-y-3.5" aria-labelledby="faq-heading">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-700 dark:text-cyan-300 mb-1">
          <HelpCircle className="h-3 w-3" /> كل ما تريد معرفته
        </span>
        <h2 id="faq-heading" className="text-lg sm:text-xl font-black text-foreground">
          الأسئلة الشائعة
        </h2>
      </div>

      <div className="space-y-2.5">
        {FAQS.map((item, idx) => {
          const isOpen = openFaq === idx;
          return (
            <div
              key={item.q}
              className={`rounded-2xl border bg-card transition-all duration-200 ${
                isOpen ? "border-primary/40 shadow-[var(--shadow-card)]" : "border-border hover:border-primary/25"
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenFaq(isOpen ? null : idx)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-right"
              >
                <span className="text-xs sm:text-sm font-bold text-foreground">{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-primary transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-4 text-xs sm:text-[13px] text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ReviewsAndFaqSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Reviews */}
      <section className="lg:col-span-5 space-y-3.5" aria-labelledby="reviews-heading">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300 mb-1">
            <Star className="h-3 w-3 fill-current" /> ثقة اللاعبين والتجار
          </span>
          <h2 id="reviews-heading" className="text-lg sm:text-xl font-black text-foreground">
            آراء عملائنا في METO STORE
          </h2>
        </div>

        <div className="space-y-3">
          {REVIEWS.map((r, idx) => (
            <div
              key={r.name}
              style={{ animationDelay: `${idx * 70}ms` }}
              className="animate-meto-card meto-glow-card rounded-2xl border border-border bg-card p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-rose-500 to-orange-500 text-white font-black text-sm flex items-center justify-center shadow-sm">
                    {r.name.charAt(0)}
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1">
                      <span>{r.name}</span>
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />
                    </div>
                    <div className="text-[10px] font-semibold text-muted-foreground">{r.tag}</div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">"{r.text}"</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section className="lg:col-span-7 space-y-3.5" aria-labelledby="faq-heading">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-700 dark:text-cyan-300 mb-1">
            <HelpCircle className="h-3 w-3" /> كل ما تريد معرفته
          </span>
          <h2 id="faq-heading" className="text-lg sm:text-xl font-black text-foreground">
            الأسئلة الشائعة
          </h2>
        </div>

        <div className="space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className={`rounded-2xl border bg-card transition-all duration-200 ${
                  isOpen ? "border-primary/40 shadow-[var(--shadow-card)]" : "border-border hover:border-primary/25"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-right"
                >
                  <span className="text-xs sm:text-sm font-bold text-foreground">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-primary transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs sm:text-[13px] text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
