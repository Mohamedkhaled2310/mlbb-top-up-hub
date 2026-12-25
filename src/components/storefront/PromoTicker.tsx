import { Link } from "@tanstack/react-router";
import { Flame, Gift, Send, Sparkles, Wallet, Zap, Crown } from "lucide-react";

const TICKER_ITEMS = [
  {
    to: "/games/mlbb",
    icon: Flame,
    badge: "الأكثر طلباً",
    text: "بطاقة Weekly Pass لـ Mobile Legends بأفضل سعر وتسليم فوري",
    accent: "text-orange-500 dark:text-orange-400",
  },
  {
    to: "/games/pubg",
    icon: Zap,
    badge: "شدات رسمية",
    text: "شحن PUBG Mobile UC بالـ Character ID خلال ثوانٍ",
    accent: "text-blue-500 dark:text-blue-400",
  },
  {
    to: "/services/telegram",
    icon: Send,
    badge: "تليجرام",
    text: "نجوم Telegram Stars واشتراكات Premium باليوزرنيم فقط",
    accent: "text-sky-500 dark:text-sky-400",
  },
  {
    to: "/games/freefire",
    icon: Sparkles,
    badge: "سيرفر MENA",
    text: "جواهر Free Fire والعضويات الأسبوعية والشهرية",
    accent: "text-violet-500 dark:text-violet-400",
  },
  {
    to: "/services/steam-topup",
    icon: Wallet,
    badge: "ستيم مباشر",
    text: "شحن محفظة Steam Wallet مباشرة باسم الحساب",
    accent: "text-indigo-500 dark:text-indigo-400",
  },
  {
    to: "/services/gift-cards",
    icon: Gift,
    badge: "أكواد فورية",
    text: "بطاقات PlayStation و Xbox و Apple و Google Play",
    accent: "text-pink-500 dark:text-pink-400",
  },
  {
    to: "/merchant",
    icon: Crown,
    badge: "للتجار",
    text: "انضم لبوابة تجار METO واحصل على أسعار جملة وشحن آلي 24/7",
    accent: "text-emerald-500 dark:text-emerald-400",
  },
];

export function PromoTicker() {
  return (
    <div
      dir="rtl"
      className="meto-marquee-wrap relative w-full overflow-hidden border-b border-border bg-card/85 backdrop-blur-md"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-card to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-card to-transparent"
      />
      <div className="animate-meto-marquee py-2">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center gap-4 px-2">
            {TICKER_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Link
                  key={`${dup}-${idx}`}
                  to={item.to}
                  className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-border/80 bg-muted/60 hover:bg-secondary hover:border-primary/40 px-3 py-1 text-[11px] sm:text-xs transition-colors"
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${item.accent}`} />
                  <span className="font-extrabold text-primary">{item.badge}:</span>
                  <span className="font-medium text-foreground group-hover:text-primary transition-colors">
                    {item.text}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
