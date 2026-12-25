import { Link } from "@tanstack/react-router";
import { ArrowLeft, Gift, KeyRound, Send, Wallet, Wrench, Gamepad2 } from "lucide-react";
import serviceGiftcardImg from "../assets/icons/service-giftcard.webp";
import mlbbWeeklyPassImg from "../assets/icons/mlbb-weekly-pass.webp";
import hokTokensImg from "../assets/icons/hok-tokens.webp";
import genericGemsImg from "../assets/icons/generic-gems.webp";
import mlbbBundleImg from "../assets/icons/mlbb-bundle.webp";
import pubgUcCrateImg from "../assets/icons/pubg-uc-crate.webp";

export interface DigitalServiceMeta {
  id: "gift-cards" | "game-keys" | "steam-topup" | "steam-gifts" | "telegram" | "manual";
  title: string;
  subtitle: string;
  badge: string;
  gradient: string;
  coverImage: string;
  icon: typeof Gift;
}

export const DIGITAL_SERVICES: DigitalServiceMeta[] = [
  {
    id: "telegram",
    title: "تليجرام ستارز وبريميوم",
    subtitle: "شحن نجوم Telegram Stars واشتراكات Premium باليوزرنيم مباشرة",
    badge: "تسليم فوري",
    gradient: "linear-gradient(125deg, #0ea5e9 0%, #2563eb 55%, #1e3a8a 100%)",
    coverImage: mlbbWeeklyPassImg,
    icon: Send,
  },
  {
    id: "gift-cards",
    title: "بطاقات الهدايا (Gift Cards)",
    subtitle: "بطاقات PlayStation و Xbox و Google Play و Apple و Steam وغيرها",
    badge: "أكواد فورية",
    gradient: "linear-gradient(125deg, #ec4899 0%, #be185d 55%, #500724 100%)",
    coverImage: serviceGiftcardImg,
    icon: Gift,
  },
  {
    id: "steam-topup",
    title: "شحن محفظة ستيم المباشر",
    subtitle: "شحن رصيد Steam مباشرة باسم الحساب مع فحص تلقائي وأسعار لحظية",
    badge: "USD / RUB / UAH / KZT",
    gradient: "linear-gradient(125deg, #334155 0%, #1e293b 55%, #0f172a 100%)",
    coverImage: hokTokensImg,
    icon: Wallet,
  },
  {
    id: "game-keys",
    title: "مفاتيح الألعاب (Game Keys)",
    subtitle: "أكواد تفعيل أصلية لألعاب Steam و Xbox ومنصات PC بأسعار جملة",
    badge: "أكواد أصلية",
    gradient: "linear-gradient(125deg, #f59e0b 0%, #d97706 55%, #78350f 100%)",
    coverImage: genericGemsImg,
    icon: KeyRound,
  },
  {
    id: "steam-gifts",
    title: "هدايا ألعاب ستيم (Steam Gifts)",
    subtitle: "إرسال ألعاب Steam كاملة كهدية مباشرة لحسابك عبر رابط الدعوة",
    badge: "كتالوج ضخم",
    gradient: "linear-gradient(125deg, #6366f1 0%, #4338ca 55%, #1e1b4b 100%)",
    coverImage: mlbbBundleImg,
    icon: Gamepad2,
  },
  {
    id: "manual",
    title: "الخدمات الخاصة واليدوية",
    subtitle: "خدمات شحن واشتراكات مخصصة بتنفيذ مباشر ودعم شات للطلب",
    badge: "دعم مباشر",
    gradient: "linear-gradient(125deg, #10b981 0%, #047857 55%, #064e3b 100%)",
    coverImage: pubgUcCrateImg,
    icon: Wrench,
  },
];

export function ServicesHubSection() {
  return (
    <section id="services-section" className="space-y-4 scroll-mt-20" aria-labelledby="services-heading">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="services-heading" className="text-lg sm:text-2xl font-black text-foreground tracking-tight">
            الخدمات الرقمية والبطاقات
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            تليجرام، بطاقات هدايا، مفاتيح ألعاب، ستيم، وخدمات رقمية فورية
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {DIGITAL_SERVICES.map((svc, idx) => {
          const Icon = svc.icon;
          return (
            <Link
              key={svc.id}
              to="/services/$serviceId"
              params={{ serviceId: svc.id }}
              style={{ animationDelay: `${idx * 55}ms` }}
              className="animate-meto-card group relative overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 hover:shadow-[var(--shadow-card)] active:scale-[0.985] flex flex-col"
            >
              {/* Visual banner with 3D artwork + brand gradient */}
              <div
                className="relative px-4 py-4 text-white flex items-center justify-between gap-3 overflow-hidden"
                style={{ background: svc.gradient }}
              >
                <div aria-hidden className="absolute inset-0 meto-hero-swirl opacity-75" />
                <div className="relative z-10 flex-1 min-w-0 space-y-1.5 text-right">
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/25 backdrop-blur-md border border-white/25 px-2 py-0.5 text-[10px] font-bold text-white/95">
                    <Icon className="h-3 w-3" />
                    {svc.badge}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug line-clamp-1">
                    {svc.title}
                  </h3>
                </div>

                {/* 3D Expressive Image Card */}
                <div className="relative z-10 h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 overflow-hidden rounded-2xl border-2 border-white/35 bg-black/25 shadow-xl shadow-black/35 transition-transform duration-300 group-hover:scale-105">
                  <img
                    src={svc.coverImage}
                    alt={svc.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-2 flex-1">
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{svc.subtitle}</p>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-primary shrink-0 group-hover:-translate-x-1 transition-transform">
                  دخول
                  <ArrowLeft className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
