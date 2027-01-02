import { CreditCard, Globe2, Headphones, Landmark, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

type FooterProps = {
  className?: string;
};

const GAME_LINKS = [
  { href: "/games/mlbb", label: "Mobile Legends (MLBB)", dot: "bg-primary" },
  { href: "/games/pubg", label: "PUBG Mobile (UC)", dot: "bg-primary" },
  { href: "/games/freefire", label: "Free Fire Diamonds", dot: "bg-primary" },
  { href: "/games/hok", label: "Honor of Kings (HOK)", dot: "bg-primary" },
];

const SERVICE_LINKS = [
  { href: "/services/telegram", label: "نجوم وبريميوم تليجرام" },
  { href: "/services/gift-cards", label: "بطاقات الهدايا (Gift Cards)" },
  { href: "/services/steam-topup", label: "شحن محفظة ستيم المباشر" },
  { href: "/services/game-keys", label: "مفاتيح الألعاب (Game Keys)" },
  { href: "/services/steam-gifts", label: "هدايا ألعاب ستيم" },
  { href: "/services/manual", label: "الخدمات الخاصة واليدوية" },
];

const OFFICIAL_PAYMENT_PATHS = {
  vodafone:
    "M12 0A12 12 0 0 0 0 12A12 12 0 0 0 12 24A12 12 0 0 0 24 12A12 12 0 0 0 12 0M16.25 1.12C16.57 1.12 16.9 1.15 17.11 1.22C14.94 1.67 13.21 3.69 13.22 6C13.22 6.05 13.22 6.11 13.23 6.17C16.87 7.06 18.5 9.25 18.5 12.28C18.54 15.31 16.14 18.64 12.09 18.65C8.82 18.66 5.41 15.86 5.39 11.37C5.38 8.4 7 5.54 9.04 3.85C11.04 2.19 13.77 1.13 16.25 1.12Z",
  orange: "M0 0h24v24H0V0Zm3.43 20.572h17.143v-3.429H3.43v3.429Z",
  binance:
    "M16.624 13.9202l2.7175 2.7154-7.353 7.353-7.353-7.352 2.7175-2.7164 4.6355 4.6595 4.6356-4.6595zm4.6366-4.6366L24 12l-2.7154 2.7164L18.5682 12l2.6924-2.7164zm-9.272.001l2.7163 2.6914-2.7164 2.7174v-.001L9.2721 12l2.7164-2.7154zm-9.2722-.001L5.4088 12l-2.6914 2.6924L0 12l2.7164-2.7164zM11.9885.0115l7.353 7.329-2.7174 2.7154-4.6356-4.6356-4.6355 4.6595-2.7174-2.7154 7.353-7.353z",
};

export function PaymentLogos() {
  const pill =
    "inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-2.5 border border-slate-200 shadow-xs shrink-0 transition-all hover:border-slate-300 hover:shadow-sm select-none";
  return (
    <div className="flex flex-wrap items-center gap-2" dir="ltr">
      {/* Vodafone Cash */}
      <span title="Vodafone Cash" aria-label="Vodafone Cash" className={pill}>
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden>
          <path d={OFFICIAL_PAYMENT_PATHS.vodafone} fill="#E60000" />
        </svg>
        <span className="leading-none flex flex-col">
          <span className="text-[10px] font-extrabold text-[#E60000] tracking-tight">vodafone</span>
          <span className="text-[8px] font-bold text-slate-600 uppercase tracking-wider">Cash</span>
        </span>
      </span>

      {/* InstaPay */}
      <span title="InstaPay" aria-label="InstaPay" className={pill}>
        <svg viewBox="0 0 28 24" className="h-5 w-6 shrink-0" aria-hidden>
          <defs>
            <linearGradient id="instapay-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5B21B6" />
              <stop offset="60%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          </defs>
          <rect x="0" y="1" width="28" height="22" rx="6" fill="url(#instapay-grad)" />
          <path d="M9.5 6.5h2.2v11H9.5zM13.6 6.5h3.5c2.2 0 3.6 1.3 3.6 3.2 0 1.9-1.4 3.2-3.6 3.2h-1.3v4.6h-2.2V6.5zm2.2 4.6h1.2c.9 0 1.5-.5 1.5-1.4s-.6-1.4-1.5-1.4h-1.2v2.8z" fill="#FFFFFF" />
        </svg>
        <span className="text-[11px] font-black tracking-tight">
          <span className="text-[#5B21B6]">Insta</span>
          <span className="text-[#F97316]">Pay</span>
        </span>
      </span>

      {/* Orange Cash */}
      <span title="Orange Cash" aria-label="Orange Cash" className={pill}>
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 rounded-[3px]" aria-hidden>
          <path d={OFFICIAL_PAYMENT_PATHS.orange} fill="#FF7900" />
          <rect x="3.43" y="17.14" width="17.14" height="3.43" fill="#FFFFFF" />
        </svg>
        <span className="leading-none flex flex-col">
          <span className="text-[10px] font-extrabold text-[#111827] tracking-tight">orange</span>
          <span className="text-[8px] font-bold text-[#FF7900] uppercase tracking-wider">Cash</span>
        </span>
      </span>

      {/* e& Cash (Etisalat) */}
      <span title="e& Cash" aria-label="e& Cash" className={pill}>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] bg-[#E00800] text-white font-black text-[11px] leading-none tracking-tighter">
          e&amp;
        </span>
        <span className="leading-none flex flex-col">
          <span className="text-[10px] font-extrabold text-[#E00800] tracking-tight">e&amp; money</span>
          <span className="text-[8px] font-bold text-slate-600 uppercase tracking-wider">Cash</span>
        </span>
      </span>

      {/* Binance Pay */}
      <span
        title="Binance Pay"
        aria-label="Binance Pay"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#181A20] px-2.5 border border-[#2B3139] shadow-xs shrink-0 transition-all hover:shadow-sm select-none"
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" aria-hidden>
          <path d={OFFICIAL_PAYMENT_PATHS.binance} fill="#F0B90B" />
        </svg>
        <span className="leading-none flex flex-col">
          <span className="text-[10px] font-extrabold text-[#F0B90B] tracking-wide">BINANCE</span>
          <span className="text-[8px] font-bold text-white/85 uppercase tracking-widest">Pay</span>
        </span>
      </span>

      {/* Bank Transfer */}
      <span title="Bank Transfer" aria-label="Bank Transfer" className={pill}>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] bg-[#004c92] text-white shrink-0">
          <Landmark className="h-3.5 w-3.5" aria-hidden />
        </span>
        <span className="text-[10px] font-extrabold text-[#004c92] tracking-tight">Bank Transfer</span>
      </span>

      {/* Merchant Wallet */}
      <span title="Merchant Wallet" aria-label="Merchant Wallet" className={pill}>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] bg-primary text-primary-foreground shrink-0">
          <Wallet className="h-3.5 w-3.5" aria-hidden />
        </span>
        <span className="text-[10px] font-extrabold text-slate-800 tracking-tight">Wallet</span>
      </span>
    </div>
  );
}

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
              <BrandLogo
                variant="auto"
                alt="METO STORE"
                className="h-11 w-11 rounded-xl ring-1 ring-border shadow-sm shrink-0"
              />
              <div>
                <h2 className="font-black text-foreground text-base sm:text-lg tracking-wide">METO STORE</h2>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              منصة شحن الألعاب والبطاقات الرقمية.
            </p>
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
                className="text-primary hover:underline font-bold inline-flex items-center gap-1.5"
              >
                <span>بوابة التجار وأسعار الجملة</span>
              </a>
            </div>
          </div>

          {/* Digital Services */}
          <div className="space-y-3 col-span-1">
            <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-primary" />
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
              <Headphones className="w-4 h-4 text-primary" />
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
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary hover:bg-primary/90 px-3 py-2 text-xs font-bold text-primary-foreground transition-colors shadow-sm"
              >
                <span>واتساب: 01070459339</span>
              </a>
            </div>
          </div>
        </div>

        {/* Payment logos strip */}
        <div className="mt-7 pt-5 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
            <CreditCard className="h-3.5 w-3.5 text-primary" />
            <span>طرق الدفع:</span>
          </div>
          <PaymentLogos />
        </div>

        {/* Bottom Copyright Strip */}
        <div className="mt-5 pt-4 border-t border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] sm:text-xs text-muted-foreground">
          <span>© {year} METO STORE — جميع الحقوق محفوظة</span>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" />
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
