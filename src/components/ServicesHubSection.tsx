import { Link } from "@tanstack/react-router";
import { ArrowLeft, Gift, KeyRound, Send, Wallet, Wrench, Gamepad2, Zap } from "lucide-react";
import telegramArt from "../assets/art/service-telegram.webp";
import steamTopupArt from "../assets/art/service-steam-topup.webp";
import steamGiftsArt from "../assets/art/service-steam-gifts.webp";
import gameKeysArt from "../assets/art/service-gamekeys.webp";
import giftCardsArt from "../assets/art/service-giftcards.webp";
import manualArt from "../assets/art/service-manual.webp";

export interface DigitalServiceMeta {
  id: "gift-cards" | "game-keys" | "steam-topup" | "steam-gifts" | "telegram" | "manual";
  title: string;
  bannerTitle: string;
  publisher: string;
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
    bannerTitle: "Telegram Stars",
    publisher: "Telegram",
    subtitle: "شحن نجوم Stars واشتراكات Premium باليوزرنيم",
    badge: "تسليم فوري",
    gradient: "linear-gradient(125deg, #0ea5e9 0%, #2563eb 55%, #1e3a8a 100%)",
    coverImage: telegramArt,
    icon: Send,
  },
  {
    id: "gift-cards",
    title: "بطاقات الهدايا (Gift Cards)",
    bannerTitle: "Gift Cards",
    publisher: "PSN • Xbox • Apple",
    subtitle: "بطاقات PlayStation و Xbox و Google Play و Apple",
    badge: "أكواد فورية",
    gradient: "linear-gradient(125deg, #ec4899 0%, #be185d 55%, #500724 100%)",
    coverImage: giftCardsArt,
    icon: Gift,
  },
  {
    id: "steam-topup",
    title: "شحن محفظة ستيم المباشر",
    bannerTitle: "Steam Wallet",
    publisher: "Valve Steam",
    subtitle: "شحن رصيد Steam مباشرة باسم الحساب بأفضل سعر",
    badge: "شحن مباشر",
    gradient: "linear-gradient(125deg, #1d4ed8 0%, #172554 55%, #090d1a 100%)",
    coverImage: steamTopupArt,
    icon: Wallet,
  },
  {
    id: "game-keys",
    title: "مفاتيح الألعاب (Game Keys)",
    bannerTitle: "Game Keys",
    publisher: "PC & Console",
    subtitle: "أكواد تفعيل أصلية لألعاب Steam و Xbox و PC",
    badge: "أكواد أصلية",
    gradient: "linear-gradient(125deg, #f59e0b 0%, #d97706 55%, #78350f 100%)",
    coverImage: gameKeysArt,
    icon: KeyRound,
  },
  {
    id: "steam-gifts",
    title: "هدايا ألعاب ستيم (Steam Gifts)",
    bannerTitle: "Steam Gifts",
    publisher: "Valve Steam",
    subtitle: "إرسال ألعاب Steam كاملة كهدية مباشرة لحسابك",
    badge: "كتالوج ضخم",
    gradient: "linear-gradient(125deg, #6366f1 0%, #4338ca 55%, #1e1b4b 100%)",
    coverImage: steamGiftsArt,
    icon: Gamepad2,
  },
  {
    id: "manual",
    title: "الخدمات الخاصة واليدوية",
    bannerTitle: "VIP Services",
    publisher: "Direct Support",
    subtitle: "خدمات شحن واشتراكات مخصصة بتنفيذ مباشر",
    badge: "دعم مباشر",
    gradient: "linear-gradient(125deg, #10b981 0%, #047857 55%, #064e3b 100%)",
    coverImage: manualArt,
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
            اختر القسم لعرض الباقات والبطاقات المتاحة بتسليم فوري
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {DIGITAL_SERVICES.map((svc, idx) => (
          <Link
            key={svc.id}
            to="/services/$serviceId"
            params={{ serviceId: svc.id }}
            style={{ animationDelay: `${idx * 60}ms` }}
            className="animate-meto-card meto-glow-card meto-shine group relative flex flex-col overflow-hidden rounded-2xl bg-card border border-border cursor-pointer transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.985] text-right hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[var(--shadow-card)]"
          >
            {/* Banner: exact same style as GamesSection cards */}
            <div className="relative aspect-[16/11] w-full overflow-hidden" style={{ background: svc.gradient }}>
              <img
                src={svc.coverImage}
                alt={svc.title}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.06]"
              />
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-white">
                <Zap className="h-2.5 w-2.5 fill-current" />
                <span className="truncate max-w-[90px] sm:max-w-none">{svc.badge}</span>
              </span>

              <div className="absolute bottom-2 right-2.5 left-2.5 sm:bottom-3 sm:right-3 text-right" dir="ltr">
                <span className="block text-[8px] sm:text-[10px] font-semibold uppercase tracking-widest text-white/80">
                  {svc.publisher}
                </span>
                <span className="block -skew-x-6 font-black italic text-white text-[15px] sm:text-xl leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
                  {svc.bannerTitle}
                </span>
              </div>
            </div>

            {/* Info strip: identical to GamesSection cards */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div className="min-w-0">
                <h3 className="text-[11px] sm:text-sm font-bold text-foreground line-clamp-1">{svc.title}</h3>
                <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1">{svc.subtitle}</p>
              </div>
              <div className="flex flex-col items-end gap-0.5 shrink-0">
                <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] font-bold text-primary transition-transform group-hover:-translate-x-0.5">
                  عرض الباقات
                  <ArrowLeft className="h-3 w-3" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
