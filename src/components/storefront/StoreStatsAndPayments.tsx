import { useEffect, useRef, useState } from "react";
import { Clock, CreditCard, Headphones, Lock, PackageCheck, ShieldCheck, Smartphone, Wallet, Zap } from "lucide-react";

interface StoreStatsAndPaymentsProps {
  totalPackages: number;
  gamesCount: number;
}

function useCountUp(target: number, active: boolean, durationMs = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (target <= 0) {
      setValue(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, durationMs]);
  return value;
}

const PAYMENT_METHODS = [
  { name: "فودافون كاش", badge: "Vodafone Cash", color: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300", icon: Smartphone },
  { name: "إنستا باي", badge: "InstaPay", color: "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300", icon: Zap },
  { name: "أورانج كاش", badge: "Orange Cash", color: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300", icon: Smartphone },
  { name: "اتصالات كاش", badge: "e& Cash", color: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", icon: Smartphone },
  { name: "تحويل بنكي", badge: "Bank Transfer", color: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300", icon: CreditCard },
  { name: "محفظة التاجر", badge: "USD Wallet", color: "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300", icon: Wallet },
];

export function StoreStatsBar({ totalPackages, gamesCount }: StoreStatsAndPaymentsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const displayPkgs = useCountUp(totalPackages > 0 ? totalPackages : 120, visible, 950);
  const displaySpeed = useCountUp(15, visible, 750);
  const displaySuccess = useCountUp(99, visible, 900);

  const stats = [
    {
      icon: PackageCheck,
      value: `+${displayPkgs}`,
      label: "باقة وخدمة متاحة",
      sub: `${gamesCount} ألعاب + 6 خدمات رقمية`,
      accent: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
      icon: Clock,
      value: `~${displaySpeed}ث`,
      label: "متوسط سرعة الشحن",
      sub: "تسليم آلي فوري بالمعرف",
      accent: "text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    },
    {
      icon: ShieldCheck,
      value: `${displaySuccess}.9%`,
      label: "نسبة نجاح وأمان",
      sub: "شحن رسمي بدون باسورد",
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      icon: Headphones,
      value: "24/7",
      label: "دعم فني مباشر",
      sub: "خدمة عملاء وتجار على واتساب",
      accent: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
  ];

  return (
    <div ref={ref} className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
      {stats.map((s) => {
        const Icon = s.icon;
        return (
          <div
            key={s.label}
            className="meto-glow-card group rounded-2xl border border-border bg-card p-3 sm:p-4 flex items-center gap-3 hover:-translate-y-0.5"
          >
            <div className={`h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-xl border flex items-center justify-center ${s.accent}`}>
              <Icon className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
            </div>
            <div className="min-w-0">
              <div className="text-lg sm:text-2xl font-black font-mono text-foreground leading-none">{s.value}</div>
              <div className="text-[11px] sm:text-xs font-bold text-foreground mt-1 truncate">{s.label}</div>
              <div className="text-[10px] text-muted-foreground truncate hidden sm:block">{s.sub}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PaymentMethodsStrip() {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3.5 shadow-[var(--shadow-card)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-foreground">طرق الدفع المعتمدة والآمنة</h3>
            <p className="text-[11px] text-muted-foreground">
              ادفع بالطريقة الأنسب لك في مصر والوطن العربي وتأكيد فوري لطلبك
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> معاملات موثوقة 100%
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
        {PAYMENT_METHODS.map((pm) => {
          const Icon = pm.icon;
          return (
            <div
              key={pm.badge}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-transform duration-200 hover:-translate-y-0.5 ${pm.color}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{pm.name}</div>
                <div className="text-[10px] opacity-80 font-mono truncate">{pm.badge}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
