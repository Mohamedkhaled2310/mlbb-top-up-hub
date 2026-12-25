import { CreditCard, Globe2, Headphones, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import metoLogo from "../assets/meto-logo.webp";

type FooterProps = {
  className?: string;
};

const GAME_LINKS = [
  { href: "/games/mlbb", label: "Mobile Legends (MLBB)", dot: "bg-orange-400" },
  { href: "/games/pubg", label: "PUBG Mobile (UC)", dot: "bg-blue-400" },
  { href: "/games/freefire", label: "Free Fire Diamonds", dot: "bg-violet-400" },
  { href: "/games/hok", label: "Honor of Kings (HOK)", dot: "bg-rose-400" },
];

const SERVICE_LINKS = [
  { href: "/services/telegram", label: "نجوم وبريميوم تليجرام" },
  { href: "/services/gift-cards", label: "بطاقات الهدايا (Gift Cards)" },
  { href: "/services/steam-topup", label: "شحن محفظة ستيم المباشر" },
  { href: "/services/game-keys", label: "مفاتيح الألعاب (Game Keys)" },
  { href: "/services/steam-gifts", label: "هدايا ألعاب ستيم" },
  { href: "/services/manual", label: "الخدمات الخاصة واليدوية" },
];

const PAYMENT_BADGES = ["Vodafone Cash", "InstaPay", "Orange Cash", "e& Cash", "Bank Transfer", "Merchant Wallet"];

export function Footer({ className = "" }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer
      dir="rtl"
      className={`w-full mt-auto border-t border-border bg-card/70 backdrop-blur-sm text-muted-foreground ${className}`.trim()}
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 lg:pt-12 pb-6 sm:pb-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {/* Brand Column */}
          <div className="space-y-3 col-span-2 lg:col-span-1">
            <div className="flex items-center gap-3">
              <img
                src={metoLogo}
                alt="METO STORE"
                className="h-11 w-11 rounded-xl object-contain bg-white ring-1 ring-border shadow-sm shrink-0"
              />
              <div>
                <h2 className="font-black text-foreground text-base sm:text-lg tracking-wide">METO STORE</h2>
                <p className="text-[11px] text-muted-foreground font-semibold">شحن فوري وآمن • ثقة وسرعة</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              منصة شحن الألعاب والبطاقات الرقمية المعتمدة بالتكامل المباشر مع مزودي الخدمة الرسميين لتسليم فوري على مدار
              الساعة.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Zap className="w-3.5 h-3.5 text-emerald-500" />
              <span>شحن آلي فوري ومشفر 100%</span>
            </div>
          </div>

          {/* Supported Games */}
          <div className="space-y-3 col-span-1">
            <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" />
              <span>الألعاب المدعومة</span>
            </h3>
            <ul className="space-y-2 text-xs">
              {GAME_LINKS.map((g) => (
                <li key={g.href}>
                  <a
                    href={g.href}
                    className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${g.dot}`} />
                    <span>{g.label}</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-border/60 space-y-1.5 text-xs">
              <a
                href="/merchant"
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold inline-flex items-center gap-1.5"
              >
                <span>بوابة التجار وأسعار الجملة</span>
              </a>
            </div>
          </div>

          {/* Digital Services */}
          <div className="space-y-3 col-span-1">
            <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-cyan-500" />
              <span>الخدمات الرقمية</span>
            </h3>
            <ul className="space-y-2 text-xs">
              {SERVICE_LINKS.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    className="text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>{s.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Support & Contact */}
          <div className="space-y-3 col-span-2 lg:col-span-1">
            <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-emerald-500" />
              <span>الدعم الفني وخدمة العملاء</span>
            </h3>
            <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-2.5">
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                متاحون على مدار الساعة لمساعدتك في طلبات الشحن وتفعيل حسابات التجار والرد الفوري.
              </p>
              <a
                href="https://wa.me/201070459339"
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white transition-colors shadow-sm"
              >
                <span>واتساب: 01070459339</span>
              </a>
              <div className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground">
                <Lock className="h-3 w-3 text-emerald-500" />
                <span>بدون طلب كلمة سر الحساب إطلاقاً</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment badges strip */}
        <div className="mt-7 pt-5 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
            <CreditCard className="h-3.5 w-3.5 text-primary" />
            <span>طرق الدفع:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {PAYMENT_BADGES.map((b) => (
              <span
                key={b}
                className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-bold font-mono text-muted-foreground"
              >
                {b}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div className="mt-5 pt-4 border-t border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] sm:text-xs text-muted-foreground">
          <span>© {year} METO STORE — جميع الحقوق محفوظة</span>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>تحديث تلقائي للباقات وأسعار الصرف</span>
            </span>
            <span className="hidden sm:inline opacity-40">•</span>
            <span>MLBB • PUBG • Free Fire • HOK • Digital Services</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
