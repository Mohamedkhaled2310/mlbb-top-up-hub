import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Flame, Plus, Sparkles } from "lucide-react";
import type { TopUpPackage } from "../../types/store";
import { formatDecimals3 } from "../../lib/pricing";

interface HotDealsSectionProps {
  packages: TopUpPackage[];
  getDisplayPrice: (pkg: TopUpPackage) => number;
  onAdd: (pkg: TopUpPackage) => void;
}

export function HotDealsSection({ packages, getDisplayPrice, onAdd }: HotDealsSectionProps) {
  const featuredDeals = useMemo(() => {
    const active = packages.filter((p) => p.active && getDisplayPrice(p) > 0);
    if (!active.length) return [];

    const picked: TopUpPackage[] = [];
    const seen = new Set<string>();
    const addIfFound = (pred: (p: TopUpPackage) => boolean) => {
      const found = active.find((p) => !seen.has(p.id) && pred(p));
      if (found) {
        seen.add(found.id);
        picked.push(found);
      }
    };

    // 1. MLBB Weekly Pass (Global)
    addIfFound((p) => p.gameId === "mlbb" && p.offerId.includes("mobile_legends_global:weekly_pass"));
    addIfFound((p) => p.gameId === "mlbb" && p.category === "weekly_pass");
    // 2. MLBB popular mid-tier diamonds (e.g. 257 / 86 / 172)
    addIfFound((p) => p.gameId === "mlbb" && (p.diamonds === 257 || p.diamonds + (p.bonusDiamonds || 0) === 257));
    addIfFound((p) => p.gameId === "mlbb" && (p.diamonds === 86 || p.diamonds + (p.bonusDiamonds || 0) === 86));
    // 3. PUBG Mobile 325 / 660 / 60 UC
    addIfFound((p) => p.gameId === "pubg" && p.diamonds >= 300 && p.diamonds <= 700);
    addIfFound((p) => p.gameId === "pubg" && p.diamonds >= 60);
    // 4. Free Fire MENA diamonds / membership
    addIfFound((p) => p.gameId === "freefire" && (p.regions?.includes("mena") ?? true) && p.diamonds >= 100);
    // 5. Honor of Kings tokens
    addIfFound((p) => p.gameId === "hok" && p.diamonds >= 80);

    // Fill up to 6 deals if needed
    for (const p of active) {
      if (picked.length >= 6) break;
      if (!seen.has(p.id) && p.diamonds >= 50) {
        seen.add(p.id);
        picked.push(p);
      }
    }
    return picked.slice(0, 6);
  }, [packages, getDisplayPrice]);

  if (featuredDeals.length === 0) return null;

  return (
    <section aria-labelledby="hot-deals-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-rose-600 dark:text-rose-400 mb-1.5">
            <Flame className="h-3.5 w-3.5 fill-current" /> عروض اليوم الساخنة
          </div>
          <h2 id="hot-deals-heading" className="text-lg sm:text-2xl font-black text-foreground tracking-tight">
            الأكثر مبيعاً بين اللاعبين
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            أشهر الباقات المطلوبة يومياً بأسعارها الحية — أضف للسلة واشحن في ثوانٍ
          </p>
        </div>
        <Link
          to="/games/$gameId"
          params={{ gameId: "mlbb" }}
          className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-border bg-card hover:border-primary/50 hover:text-primary px-3 py-1.5 text-xs font-bold text-foreground transition-colors shrink-0"
        >
          تصفح كل الباقات
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
        {featuredDeals.map((pkg, idx) => {
          const price = getDisplayPrice(pkg);
          return (
            <div
              key={pkg.id}
              style={{ animationDelay: `${idx * 55}ms` }}
              className="animate-meto-card meto-glow-card meto-shine group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card hover:-translate-y-1 hover:border-primary/50"
            >
              <div className="p-2.5 sm:p-3 flex flex-col flex-1">
                <div className="flex-1 text-center space-y-1">
                  <Link
                    to="/games/$gameId"
                    params={{ gameId: pkg.gameId || "mlbb" }}
                    className="block"
                  >
                    <h3 className="text-xs sm:text-[13px] font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2 min-h-[2.2rem] leading-snug">
                      {pkg.name}
                    </h3>
                  </Link>
                  {pkg.bonusDiamonds ? (
                    <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-500 shrink-0" />
                      <span className="truncate">
                        {pkg.diamonds} + {pkg.bonusDiamonds} بونص
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="mt-2.5 pt-2 border-t border-border/70 flex items-center justify-between gap-1.5">
                  <div className="font-mono font-black text-xs sm:text-sm text-primary leading-none">
                    {formatDecimals3(price)}
                    <span className="ms-0.5 text-[9px] sm:text-[10px] font-sans font-semibold text-muted-foreground">ج.م</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAdd(pkg)}
                    aria-label={`أضف ${pkg.name} للسلة`}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-2 sm:px-2.5 py-1.5 text-[10px] sm:text-[11px] font-bold active:scale-95 transition-all shadow-sm shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>شحن</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
