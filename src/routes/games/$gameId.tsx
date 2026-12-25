import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  Calendar,
  ChevronLeft,
  Clock,
  Gamepad2,
  Gem,
  Globe,
  HelpCircle,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import CheckoutModal from "../../components/CheckoutModal";
import { PlayerIdGuideModal } from "../../components/PlayerIdGuideModal";
import { GamePackageIcon } from "../../components/GamePackageIcon";
import { ScrollReveal } from "../../components/ScrollReveal";
import { OfflineIndicator } from "../../components/OfflineIndicator";
import { PackageCardSkeleton } from "../../components/PackageCardSkeleton";
import { PromoTicker } from "../../components/storefront/PromoTicker";
import { FloatingWhatsAppButton } from "../../components/storefront/FloatingWhatsAppButton";
import {
  GameStepProgress,
  GameTipsSection,
  QuickGameSwitcher,
} from "../../components/storefront/PageSwitchersAndGuides";
import { findCachedPlayer, getRecentAccounts, saveRecentAccount, type SavedPlayerAccount } from "../../lib/recent-players";
import { useStore } from "../../lib/store/useStore";
import { calcMerchantUnitPriceEgp, formatDecimals3, round3 } from "../../lib/pricing";
import { filterPackagesForServer, getExplicitServerRegion, getServerLabel } from "../../lib/regions";
import { buildAllGames, getGameById, resolveGameItem } from "../../lib/games";
import type { PackageCategory, TopUpPackage } from "../../types/store";
import { getStoreApi, validatePlayerApi } from "../../lib/api-client";
import { Button } from "../../components/ui/button";
import { toast } from "../../hooks/use-toast";

export const Route = createFileRoute("/games/$gameId")({
  head: ({ params }) => {
    const game = getGameById(params.gameId);
    return {
      meta: [
        { title: game ? `شحن ${game.bannerTitle} | METO STORE` : "اللعبة غير موجودة | METO STORE" },
        ...(game ? [{ name: "description", content: game.description }] : []),
        { property: "og:image", content: "/og-banner.jpg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:image", content: "/og-banner.jpg" },
      ],
    };
  },
  component: GamePackagesPage,
});

function GamePackagesPage() {
  const { gameId } = Route.useParams();

  const {
    packages,
    setPackages,
    settings,
    setSettings,
    player,
    setPlayer,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    isMerchant,
    merchant,
  } = useStore();

  const activeGame = useMemo(() => resolveGameItem(gameId, packages), [gameId, packages]);
  const allGames = useMemo(() => buildAllGames(packages), [packages]);

  const selectedGameId = activeGame?.id || "mlbb";
  const [cartBump, setCartBump] = useState(false);
  const [selectedPkgRegion, setSelectedPkgRegion] = useState(activeGame?.defaultRegion || "global");
  const [region, setRegion] = useState(player.region || "");
  const [selectedCategory, setSelectedCategory] = useState<PackageCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [loadingPkgs, setLoadingPkgs] = useState(packages.length === 0);
  const [detectingRegion, setDetectingRegion] = useState(false);
  const [detectedPlayer, setDetectedPlayer] = useState<string | null>(null);
  const [rawDetectedRegion, setRawDetectedRegion] = useState<string | null>(null);
  const [isFallbackValidation, setIsFallbackValidation] = useState(false);
  const [regionError, setRegionError] = useState<string | null>(null);
  const [regionLocked, setRegionLocked] = useState(false);
  const [needsManualRegion, setNeedsManualRegion] = useState(false);
  const [recentAccounts, setRecentAccounts] = useState<SavedPlayerAccount[]>([]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Reset filters & scroll to top whenever gameId changes
  useEffect(() => {
    window.scrollTo(0, 0);
    setSelectedCategory("all");
    setSearchQuery("");
    setSelectedPkgRegion(activeGame?.defaultRegion || "global");
  }, [gameId, activeGame?.defaultRegion]);

  // Smooth scroll listener throttled with requestAnimationFrame
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY || 0;
          const docHeight = document.documentElement.scrollHeight - window.innerHeight;
          setShowScrollTop(y > 380);
          setScrollProgress(docHeight > 0 ? Math.min(100, Math.round((y / docHeight) * 100)) : 0);
          ticking = false;
        });
        ticking = true;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const loadStore = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingPkgs(true);
      try {
        const data = await getStoreApi();
        if (data?.packages) setPackages(data.packages);
        if (data?.settings) setSettings(data.settings);
      } catch {
        // Ignore transient network hiccups during background refresh
      } finally {
        if (!silent) setLoadingPkgs(false);
      }
    },
    [setPackages, setSettings],
  );

  // Initial load + automatic periodic & focus refresh
  useEffect(() => {
    const hasPackagesAlready = useStore.getState().packages.length > 0;
    loadStore(hasPackagesAlready);
    const interval = setInterval(() => loadStore(true), 30000);
    const onFocus = () => loadStore(true);
    const onVisibility = () => {
      if (document.visibilityState === "visible") loadStore(true);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadStore]);

  useEffect(() => {
    setRegionLocked(false);
    setDetectedPlayer(null);
    setRawDetectedRegion(null);
    setIsFallbackValidation(false);
    setRegionError(null);
    setRegion("");
    setNeedsManualRegion(false);
    setRecentAccounts(getRecentAccounts(selectedGameId));
  }, [player.id, player.zoneId, selectedGameId]);

  const detectRegion = useCallback(
    async (silent = false) => {
      if (!activeGame) return;
      if (!player.id) {
        if (!silent) toast({ title: "أدخل معرف اللاعب أولاً" });
        return;
      }
      if (activeGame.needsZone && !player.zoneId) {
        if (!silent) toast({ title: "أدخل رقم السيرفر أولاً" });
        return;
      }
      setDetectingRegion(true);
      if (!silent) {
        setRegionError(null);
        setDetectedPlayer(null);
      }
      try {
        const categoryId = cart[0]?.package.fazerCategoryId;
        const res = await validatePlayerApi(
          player.id,
          player.zoneId,
          selectedGameId,
          region || undefined,
          categoryId,
        );
        if (res.valid) {
          const accRegion = res.accountRegion || "";
          const rawReg = typeof (res as any).region === "string" ? String((res as any).region) : null;
          setRawDetectedRegion(rawReg);
          setIsFallbackValidation(Boolean((res as any).fallback));
          if (accRegion) {
            setRegion(accRegion);
            setSelectedPkgRegion(accRegion);
            setRegionLocked(true);
            setNeedsManualRegion(false);
            setRegionError(null);
          } else {
            setRegionLocked(false);
            setNeedsManualRegion(true);
          }
          if (res.username) setDetectedPlayer(res.username);
          setPlayer({ ...player, name: res.username || player.name, region: accRegion || region || player.region });
          saveRecentAccount({
            id: player.id,
            zoneId: player.zoneId,
            name: res.username || undefined,
            region: accRegion || region || undefined,
            gameId: selectedGameId,
          });
          setRecentAccounts(getRecentAccounts(selectedGameId));
          if (!silent) {
            toast({
              title: "تم التحقق من الحساب ✅",
              description: `${res.username || "اللاعب"}${accRegion ? ` • السيرفر: ${getServerLabel(accRegion, selectedGameId)}` : ""}`,
            });
          }
        } else {
          setRegionLocked(false);
          if (res.error && (res.error.includes("منطقة") || res.error.includes("region") || res.error.includes("Region"))) {
            setNeedsManualRegion(true);
          }
          if (!silent) {
            setRegionError(res.error || "تعذر التحقق من الحساب");
            toast({ title: "تعذر التحقق", description: res.error || "تحقق من المعرف والمنطقة" });
          }
        }
      } catch {
        setRegionLocked(false);
        if (!silent) {
          setRegionError("تعذر الاتصال بالخادم");
          toast({ title: "خطأ", description: "تعذر الاتصال بالخادم" });
        }
      } finally {
        setDetectingRegion(false);
      }
    },
    [player, activeGame, selectedGameId, region, cart, setPlayer],
  );

  // Auto-detect player region with local cache check first
  useEffect(() => {
    if (!activeGame) return;
    if (!player.id) return;
    if (activeGame.needsZone && !player.zoneId) return;

    const cached = findCachedPlayer(selectedGameId, player.id, player.zoneId);
    if (cached && cached.name) {
      setDetectedPlayer(cached.name);
      if (cached.region) {
        setRegion(cached.region);
        setSelectedPkgRegion(cached.region);
        setRegionLocked(true);
        setNeedsManualRegion(false);
      }
      return;
    }

    const t = setTimeout(() => {
      detectRegion(true);
    }, 1500);
    return () => clearTimeout(t);
  }, [player.id, player.zoneId, selectedGameId, activeGame?.needsZone]);

  const categories = useMemo(
    () => [
      { id: "all", label: "الكل", icon: Layers },
      {
        id: "diamonds",
        label: selectedGameId === "pubg" ? "شدات UC" : selectedGameId === "hok" ? "توكنز" : "جواهر/عملات",
        icon: Gem,
      },
      { id: "weekly_pass", label: "بطاقات/اشتراكات", icon: Calendar },
      { id: "double_diamonds", label: "مضاعفة x2", icon: Sparkles },
      { id: "bundles", label: "حزم", icon: Package },
    ],
    [selectedGameId],
  );

  const gamePackages = useMemo(
    () =>
      packages.filter(
        (p) =>
          p.active &&
          (p.gameId === selectedGameId || (selectedGameId === "mlbb" && (!p.gameId || p.gameId === "mlbb"))),
      ),
    [packages, selectedGameId],
  );

  const availableRegions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of gamePackages) {
      const explicit = getExplicitServerRegion(p);
      const r =
        explicit || (Array.isArray(p.regions) && p.regions[0]) || (selectedGameId === "freefire" ? "mena" : "global");
      counts.set(r, (counts.get(r) || 0) + 1);
    }
    const order = [
      "global",
      "mena",
      "eu",
      "my",
      "id",
      "br",
      "tr",
      "ph",
      "sg",
      "ru",
      "us",
      "bd",
      "cis",
      "latam",
      "th",
      "tw",
      "vn",
    ];
    return Array.from(counts.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [gamePackages, selectedGameId]);

  const effectivePkgRegion = useMemo(() => {
    if (!availableRegions.length) return "all";
    if (availableRegions.some(([r]) => r === selectedPkgRegion)) return selectedPkgRegion;
    return availableRegions[0]![0];
  }, [availableRegions, selectedPkgRegion]);

  const filteredPackages = useMemo(() => {
    const serverFiltered = filterPackagesForServer(gamePackages, effectivePkgRegion, searchQuery);
    if (selectedCategory === "all") return serverFiltered;
    return serverFiltered.filter((p) => p.category === selectedCategory);
  }, [gamePackages, effectivePkgRegion, searchQuery, selectedCategory]);

  const merchantMargin = Number(merchant?.margin_percent || 0);
  const getDisplayPrice = (pkg: TopUpPackage): number => {
    if (isMerchant) {
      const base = pkg.merchantBasePriceEgp ?? pkg.retailPriceEgp;
      return calcMerchantUnitPriceEgp(base, merchantMargin, pkg.costUsd, settings.egp_rate);
    }
    return pkg.retailPriceEgp;
  };

  /** Cheapest price per unit among plain currency packages on screen */
  const bestValuePackageId = useMemo(() => {
    let bestId: string | null = null;
    let bestRate = Infinity;
    for (const pkg of filteredPackages) {
      const units = (pkg.diamonds || 0) + (pkg.bonusDiamonds || 0);
      if (units < 100 || pkg.category === "weekly_pass") continue;
      const rate = getDisplayPrice(pkg) / units;
      if (rate > 0 && rate < bestRate) {
        bestRate = rate;
        bestId = pkg.id;
      }
    }
    return filteredPackages.length >= 4 ? bestId : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPackages, isMerchant, merchantMargin, settings.egp_rate]);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = round3(cart.reduce((s, i) => s + i.qty * getDisplayPrice(i.package), 0));

  const onAdd = (pkg: TopUpPackage) => {
    addToCart(pkg);
    setCartBump(true);
    setTimeout(() => setCartBump(false), 450);
    toast({ title: "أُضيف للسلة ✅", description: pkg.name });
  };

  if (!activeGame) {
    if (loadingPkgs) {
      return (
        <div className="min-h-screen min-h-dvh bg-background text-foreground flex flex-col font-sans flex-1">
          <Navbar />
          <main className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-5">
            <PackageCardSkeleton count={8} viewMode="grid" />
          </main>
          <Footer />
        </div>
      );
    }
    return (
      <div className="min-h-screen min-h-dvh bg-background text-foreground flex flex-col font-sans flex-1">
        <Navbar />
        <main className="mx-auto max-w-2xl px-4 py-16 flex-1 flex flex-col items-center justify-center text-center space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
            <Gamepad2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-black text-foreground">اللعبة غير موجودة</h1>
          <p className="text-sm text-muted-foreground">
            لم نتمكن من العثور على هذه اللعبة. يمكنك الرجوع لصفحة الألعاب واختيار لعبتك المفضلة.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            العودة إلى الألعاب
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-dvh bg-background meto-grid-bg text-slate-100 flex flex-col font-sans flex-1">
      <OfflineIndicator />
      <div aria-hidden="true" className="fixed top-0 inset-x-0 z-50 h-0.5 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-l from-rose-500 via-fuchsia-500 to-cyan-400 transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
      <Navbar />
      <PromoTicker />

      <main
        className={`mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 flex-1 w-full space-y-5 sm:space-y-6 pt-4 sm:pt-6 ${
          cart.length > 0 ? "pb-24 sm:pb-28" : "pb-8 sm:pb-12"
        }`}
      >
        {/* Top bar: Back to games + breadcrumb */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-bold text-foreground hover:border-primary/50 hover:text-primary transition-all shadow-sm active:scale-[0.98]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للألعاب</span>
          </Link>
          <nav aria-label="مسار التنقل" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground transition-colors">
              الألعاب
            </Link>
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="font-bold text-foreground">{activeGame.bannerTitle}</span>
          </nav>
        </div>

        <QuickGameSwitcher games={allGames} activeGameId={selectedGameId} />

        {/* Dedicated Game Banner — centered portrait showcase + clean info */}
        <section
          className="relative overflow-hidden rounded-3xl text-white shadow-xl animate-meto-enter"
          style={{ background: activeGame.bannerGradient }}
        >
          <div aria-hidden className="absolute inset-0 meto-hero-swirl opacity-80" />
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-l from-black/35 via-black/15 to-black/25"
          />

          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-5 sm:gap-8 px-5 py-6 sm:px-8 sm:py-7">
            {/* Game details */}
            <div className="flex-1 text-center sm:text-right space-y-2.5 max-w-2xl order-2 sm:order-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold text-white">
                  <Zap className="h-3 w-3 fill-current" />
                  {activeGame.statusText}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-black/25 backdrop-blur-md border border-white/20 px-2.5 py-0.5 text-[10px] sm:text-xs font-semibold text-white/95">
                  {activeGame.publisher}
                </span>
                {gamePackages.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold text-white font-mono">
                    {gamePackages.length} باقة متاحة
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight drop-shadow-sm">{activeGame.name}</h1>
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-xl mx-auto sm:mx-0">
                {activeGame.description}
              </p>
            </div>

            {/* Centered, clearly visible character portrait card */}
            <div className="relative shrink-0 order-1 sm:order-2">
              <div
                aria-hidden
                className="absolute -inset-2 rounded-3xl bg-white/20 blur-xl opacity-60 pointer-events-none"
              />
              <div className="relative w-32 h-40 sm:w-40 sm:h-48 md:w-44 md:h-52 overflow-hidden rounded-2xl border-2 border-white/40 bg-black/20 shadow-2xl shadow-black/40">
                <img
                  src={activeGame.coverImage}
                  alt={activeGame.name}
                  className="h-full w-full object-cover object-[center_20%]"
                />
              </div>
            </div>
          </div>
        </section>

        <GameStepProgress
          hasCartItems={cart.length > 0}
          hasPlayerVerified={Boolean(detectedPlayer)}
          hasPlayerId={Boolean(player.id?.trim())}
        />

        {/* Step 1: Account Details & Region Verification BEFORE Packages */}
        <section
          id="player-input-card"
          className="rounded-2xl border border-primary/30 bg-card/95 p-4 sm:p-6 shadow-xl space-y-4 animate-meto-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 flex items-center justify-center rounded-xl bg-primary/15 text-primary font-black text-sm border border-primary/30 shrink-0">
                1
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm sm:text-lg font-black text-foreground">
                    تفاصيل الحساب والتحقق — {activeGame.bannerTitle}
                  </h2>
                  {availableRegions.length > 1 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-600 dark:text-cyan-300">
                      <Globe className="h-3 w-3" /> كشف السيرفر تلقائياً
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
                  {availableRegions.length > 1
                    ? "أدخل بيانات حسابك أولاً لعرض اسم اللاعب ومنطقة السيرفر وفلترة الباقات المتوافقة قبل الشراء."
                    : "أدخل معرف حسابك للتحقق من اسم اللاعب والتأكد منه قبل اختيار الباقة."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-600 dark:text-cyan-300 self-start sm:self-auto transition-colors"
            >
              <HelpCircle className="h-4 w-4" /> {activeGame.guideTitle}
            </button>
          </div>

          {recentAccounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1 shrink-0">
                <Clock className="w-3.5 h-3.5 text-cyan-500" /> حسابات سابقة:
              </span>
              {recentAccounts.slice(0, 4).map((acc) => (
                <button
                  key={`${acc.id}-${acc.zoneId || ""}`}
                  type="button"
                  onClick={() => {
                    const next = { ...player, id: acc.id, zoneId: acc.zoneId || "" };
                    if (acc.name) next.name = acc.name;
                    if (acc.region) next.region = acc.region;
                    setPlayer(next);
                    if (acc.name) setDetectedPlayer(acc.name);
                    if (acc.region) {
                      setRegion(acc.region);
                      setSelectedPkgRegion(acc.region);
                      setRegionLocked(true);
                      setNeedsManualRegion(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/60 hover:bg-muted hover:border-primary/50 px-2.5 py-1 text-[11px] text-foreground transition-all font-mono active:scale-95"
                  title="تعبئة بيانات الحساب تلقائياً"
                >
                  {acc.name ? <span className="font-sans font-bold text-foreground">{acc.name}</span> : null}
                  <span className="text-primary">
                    ({acc.id}
                    {acc.zoneId ? `:${acc.zoneId}` : ""})
                  </span>
                  {acc.region && (
                    <span className="rounded bg-card border border-border px-1 text-[9px] uppercase text-muted-foreground">
                      {acc.region}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void detectRegion(false);
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className={`${activeGame.needsZone ? "sm:col-span-5" : "sm:col-span-8"} space-y-1.5`}>
              <label className="text-xs font-bold text-foreground">{activeGame.idLabel} *</label>
              <input
                value={player.id}
                onChange={(e) => {
                  const val = e.target.value;
                  if (activeGame.needsZone) {
                    const m = val.match(/^\s*(\d{4,15})\s*[\(\-\s:\/]+\s*(\d{2,8})\s*\)?\s*$/);
                    if (m?.[1] && m[2]) {
                      setPlayer({ ...player, id: m[1], zoneId: m[2] });
                      return;
                    }
                  }
                  setPlayer({ ...player, id: val });
                }}
                placeholder={activeGame.idPlaceholder}
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-mono transition-all"
              />
            </div>

            {activeGame.needsZone && (
              <div className="sm:col-span-3 space-y-1.5">
                <label className="text-xs font-bold text-foreground">{activeGame.zoneLabel} *</label>
                <input
                  value={player.zoneId || ""}
                  onChange={(e) => setPlayer({ ...player, zoneId: e.target.value })}
                  placeholder={activeGame.zonePlaceholder}
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-mono transition-all"
                />
              </div>
            )}

            <div className="sm:col-span-4">
              <Button
                type="submit"
                disabled={detectingRegion || !player.id.trim() || (activeGame.needsZone && !player.zoneId?.trim())}
                className="meto-shine w-full h-[46px] rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold text-xs sm:text-sm gap-2 shadow-md shadow-primary/20 active:scale-[0.98]"
              >
                {detectingRegion ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري فحص الحساب...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>تحقق واعرض تفاصيل الحساب</span>
                  </>
                )}
              </Button>
            </div>
          </form>

          {/* Live Account Details Card */}
          <div className="space-y-2.5">
            {detectingRegion && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>جاري الاتصال بسيرفر اللعبة لجلب اسم اللاعب وتفاصيل المنطقة...</span>
              </div>
            )}

            {detectedPlayer && !detectingRegion && (
              <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-l from-emerald-500/10 via-emerald-500/5 to-card p-3.5 sm:p-4 space-y-3 animate-meto-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-xl bg-emerald-500 text-white font-black text-base flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0">
                      {detectedPlayer.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                          {isFallbackValidation ? "تم التحقق من صيغة المعرف" : "تم العثور على الحساب بنجاح"}
                        </span>
                        <BadgeCheck className="h-4 w-4 text-emerald-500" />
                      </div>
                      <div className="text-sm sm:text-base font-black text-foreground">{detectedPlayer}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => document.getElementById("packages-section")?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-[11px] sm:text-xs font-extrabold text-white transition-colors shadow-sm"
                  >
                    <span>اختر الباقة الآن</span>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-emerald-500/20">
                  <div className="rounded-xl bg-card/85 border border-border px-3 py-2">
                    <div className="text-[10px] text-muted-foreground font-semibold">اسم اللاعب</div>
                    <div className="text-xs sm:text-sm font-black text-foreground truncate">{detectedPlayer}</div>
                  </div>
                  <div className="rounded-xl bg-card/85 border border-border px-3 py-2">
                    <div className="text-[10px] text-muted-foreground font-semibold">معرف الحساب</div>
                    <div className="text-xs sm:text-sm font-bold font-mono text-foreground truncate" dir="ltr">
                      {player.id}
                      {activeGame.needsZone && player.zoneId ? ` (${player.zoneId})` : ""}
                    </div>
                  </div>
                  <div className="rounded-xl bg-card/85 border border-border px-3 py-2">
                    <div className="text-[10px] text-muted-foreground font-semibold">السيرفر / المنطقة</div>
                    <div className="text-xs sm:text-sm font-black text-primary flex items-center gap-1 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {getServerLabel(region || effectivePkgRegion, selectedGameId)}
                      </span>
                    </div>
                    {rawDetectedRegion &&
                      rawDetectedRegion.toLowerCase() !== (region || "").toLowerCase() && (
                        <div className="text-[10px] text-muted-foreground font-mono truncate">
                          ({rawDetectedRegion})
                        </div>
                      )}
                  </div>
                  <div className="rounded-xl bg-card/85 border border-border px-3 py-2">
                    <div className="text-[10px] text-muted-foreground font-semibold">حالة الباقات</div>
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">جاهز للشحن الفوري</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!detectedPlayer && !detectingRegion && availableRegions.length > 1 && !regionError && (
              <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 flex items-center gap-2 text-[11px] sm:text-xs text-muted-foreground">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                <span>
                  هذه اللعبة تحتوي على <b className="text-foreground">{availableRegions.length} سيرفرات/مناطق</b> — أدخل
                  معرف حسابك واضغط <b className="text-foreground">«تحقق»</b> لتظهر تفاصيل حسابك وتُعرض لك الباقات
                  المتوافقة مع سيرفرك مباشرة.
                </span>
              </div>
            )}

            {needsManualRegion && !regionLocked && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2">
                <label className="text-xs font-semibold text-amber-700 dark:text-amber-200 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>منطقة الحساب (Region) — لم تَرِد تلقائياً، اخترها من السيرفرات أو اكتبها هنا:</span>
                </label>
                <div className="flex gap-2">
                  <input
                    value={region}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRegion(val);
                      setPlayer({ ...player, region: val });
                      setRegionError(null);
                    }}
                    placeholder="أدخل المنطقة (مثال: Global أو MENA أو ID أو TR)"
                    className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => detectRegion(false)}
                    disabled={detectingRegion || !player.id || (activeGame.needsZone && !player.zoneId)}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 px-3.5 py-2.5 text-xs font-bold text-white transition-colors"
                  >
                    {detectingRegion ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
                    <span>تأكيد</span>
                  </button>
                </div>
              </div>
            )}

            {regionError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {regionError}
              </div>
            )}
          </div>
        </section>

        {/* Step 2: Packages Section (ONLY for this game) */}
        <section id="packages-section" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 flex items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-black text-sm border border-cyan-500/30">
                2
              </div>
              <div>
                <h2 className="text-base sm:text-xl font-bold text-foreground">
                  اختر باقة {activeGame.name}{" "}
                  <span className="text-xs text-rose-400 font-mono">({filteredPackages.length})</span>
                </h2>
                <p className="text-[11px] text-slate-400">
                  {detectedPlayer && region
                    ? `معروض حالياً باقات سيرفر ${getServerLabel(effectivePkgRegion, selectedGameId)} لحساب ${detectedPlayer}`
                    : loadingPkgs
                      ? "جاري تحديث قائمة الباقات..."
                      : settings.packages_synced_at
                        ? `آخر تحديث: ${new Date(settings.packages_synced_at).toLocaleString("ar-EG")}`
                        : "يتم التحديث المباشر تلقائياً"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن باقة..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/90 pr-8 pl-8 py-2 text-xs text-foreground focus:border-rose-400 outline-none"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900/90 p-1 shrink-0">
                <button
                  onClick={() => setViewMode("grid")}
                  aria-label="عرض شبكة"
                  className={`p-1.5 rounded-lg ${viewMode === "grid" ? "bg-rose-500/25 text-rose-300" : "text-slate-400"}`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  aria-label="عرض قائمة"
                  className={`p-1.5 rounded-lg ${viewMode === "list" ? "bg-rose-500/25 text-rose-300" : "text-slate-400"}`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="meto-scroll-fade flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/50"
                      : "border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {availableRegions.length > 0 && (
            <div className="meto-scroll-fade flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <span className="text-[11px] text-muted-foreground shrink-0 pl-1">السيرفر / المنطقة:</span>
              {availableRegions.map(([reg, cnt]) => {
                const active = effectivePkgRegion === reg;
                const isAccountReg = Boolean(detectedPlayer && region && region.toLowerCase() === reg.toLowerCase());
                return (
                  <button
                    key={reg}
                    onClick={() => setSelectedPkgRegion(reg)}
                    className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase transition-all ${
                      active
                        ? "bg-primary text-primary-foreground border border-primary shadow-sm"
                        : isAccountReg
                          ? "border border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
                    }`}
                  >
                    {isAccountReg && <BadgeCheck className="h-3.5 w-3.5 shrink-0" />}
                    <span>{getServerLabel(reg, selectedGameId)}</span>
                    <span className="text-[10px] opacity-75 font-mono">({cnt})</span>
                  </button>
                );
              })}
            </div>
          )}

          {loadingPkgs && filteredPackages.length === 0 ? (
            <PackageCardSkeleton count={8} viewMode={viewMode} />
          ) : viewMode === "list" ? (
            <div className="space-y-2">
              {filteredPackages.map((p, idx) => (
                <div
                  key={p.id}
                  style={{ animationDelay: `${Math.min(idx, 10) * 30}ms` }}
                  className="animate-meto-card flex items-center justify-between gap-2 p-3 rounded-2xl border border-border bg-card hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)] active:scale-[0.99] transition-all duration-200"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GamePackageIcon
                      category={p.category}
                      diamonds={p.diamonds}
                      bonusDiamonds={p.bonusDiamonds ?? 0}
                      gameId={p.gameId || selectedGameId}
                      currencyName={p.currencyName || activeGame.currency}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-foreground text-xs sm:text-sm truncate">{p.name}</span>
                        {p.category === "weekly_pass" && (
                          <span className="rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.2 text-[10px] font-bold shrink-0">
                            بطاقة
                          </span>
                        )}
                        {p.category === "double_diamonds" && (
                          <span className="rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 px-1.5 py-0.2 text-[10px] font-bold shrink-0">
                            2x
                          </span>
                        )}
                        {Boolean(p.raw?.["is_composite"]) && (
                          <span className="rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.2 text-[10px] font-bold shrink-0">
                            مجمعة
                          </span>
                        )}
                        <span className="rounded bg-slate-800/80 text-cyan-300 border border-slate-700/60 px-1.5 py-0.2 text-[10px] font-mono uppercase font-bold shrink-0">
                          {(Array.isArray(p.regions) && p.regions[0]) || (p.gameId === "freefire" ? "mena" : "global")}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {p.bonusDiamonds
                          ? `${p.diamonds} + ${p.bonusDiamonds} إضافي`
                          : p.diamonds
                            ? `${p.diamonds} ${p.currencyName || activeGame.currency}`
                            : "باقة شحن"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-left sm:text-right">
                      <div className="text-xs sm:text-sm font-black text-primary font-mono">
                        {formatDecimals3(getDisplayPrice(p))}{" "}
                        <span className="text-[10px] text-muted-foreground font-sans">ج.م</span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => onAdd(p)}
                      aria-label={`إضافة ${p.name}`}
                      className="h-8 w-8 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
              {filteredPackages.map((p, idx) => {
                const isBest = p.id === bestValuePackageId;
                const isPopularPass = !isBest && p.category === "weekly_pass" && idx < 3;
                const pkgRegion =
                  (Array.isArray(p.regions) && p.regions[0]) || (p.gameId === "freefire" ? "mena" : "global");
                return (
                  <div
                    key={p.id}
                    style={{ animationDelay: `${Math.min(idx, 11) * 30}ms` }}
                    className={`animate-meto-card meto-glow-card meto-shine group relative flex flex-col overflow-hidden rounded-2xl border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-card)] active:scale-[0.985] ${
                      isBest
                        ? "border-primary/60 ring-1 ring-primary/30"
                        : isPopularPass
                          ? "border-amber-500/60 ring-1 ring-amber-500/25"
                          : "border-border hover:border-primary/40"
                    }`}
                  >
                    {isBest && (
                      <div className="w-full bg-primary px-2 py-1 text-center text-[10px] font-extrabold text-primary-foreground">
                        ⭐ أفضل قيمة
                      </div>
                    )}
                    {isPopularPass && (
                      <div className="w-full bg-amber-500 px-2 py-1 text-center text-[10px] font-extrabold text-slate-950">
                        🔥 الأكثر طلباً
                      </div>
                    )}
                    <div className="p-2.5 sm:p-3 flex flex-col flex-1">
                      {/* Clean badge bar above the icon — never overlaps the icon on mobile */}
                      <div className="flex items-center justify-between gap-1 mb-1.5 min-h-[18px]">
                        <div className="flex items-center gap-1 min-w-0">
                          {p.category === "weekly_pass" && (
                            <span className="rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                              بطاقة
                            </span>
                          )}
                          {p.category === "double_diamonds" && (
                            <span className="rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                              2x
                            </span>
                          )}
                          {Boolean(p.raw?.["is_composite"]) && (
                            <span className="rounded-md bg-violet-500/15 text-violet-700 dark:text-violet-300 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                              مجمعة
                            </span>
                          )}
                        </div>
                        <span className="rounded-md bg-muted border border-border px-1.5 py-0.5 text-[9px] font-mono uppercase font-bold text-muted-foreground shrink-0">
                          {pkgRegion}
                        </span>
                      </div>
                      <div className="relative flex items-center justify-center rounded-xl bg-muted/70 py-3 sm:py-4">
                        <GamePackageIcon
                          category={p.category}
                          diamonds={p.diamonds}
                          bonusDiamonds={p.bonusDiamonds ?? 0}
                          gameId={p.gameId || selectedGameId}
                          currencyName={p.currencyName || activeGame.currency}
                          size="lg"
                          className="transition-transform duration-300 group-hover:scale-110"
                        />
                      </div>
                      <div className="mt-2.5 flex-1 text-center">
                        <h3 className="font-bold text-foreground text-xs sm:text-sm line-clamp-2 min-h-[2.25rem] leading-snug">
                          {p.name}
                        </h3>
                        <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
                          {p.bonusDiamonds
                            ? `${p.diamonds} + ${p.bonusDiamonds} إضافي`
                            : p.diamonds
                              ? `${p.diamonds} ${p.currencyName || activeGame.currency}`
                              : "باقة رسمية"}
                        </p>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="font-mono font-black text-sm sm:text-base text-primary leading-none">
                          {formatDecimals3(getDisplayPrice(p))}
                          <span className="ms-1 text-[10px] text-muted-foreground font-sans font-semibold">ج.م</span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => onAdd(p)}
                          aria-label={`إضافة ${p.name}`}
                          className="h-8 w-8 sm:w-auto sm:px-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground active:scale-95 gap-1"
                        >
                          <Plus className="w-4 h-4" />
                          <span className="hidden sm:inline text-xs font-bold">أضف</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!loadingPkgs && filteredPackages.length === 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center text-xs sm:text-sm text-slate-400 space-y-2">
              <p>لا توجد باقات متاحة حالياً للعبة {activeGame.name}.</p>
              <p className="text-[11px] text-slate-500">
                {settings.packages_synced_at
                  ? "قد تكون الباقات تحت التحديث المباشر — جرّب تصنيفاً آخر أو أعد المحاولة بعد لحظات."
                  : "افتح لوحة الإدارة لتحديث قائمة الباقات وتفعيلها."}
              </p>
            </div>
          )}
        </section>

        <ScrollReveal delayMs={80}>
          <GameTipsSection gameId={selectedGameId} />
        </ScrollReveal>
      </main>

      <FloatingWhatsAppButton liftForCart={cart.length > 0} />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="العودة إلى الأعلى"
          className={`fixed left-4 z-40 h-10 w-10 rounded-full border border-slate-700/80 bg-card/90 backdrop-blur-md text-slate-200 hover:border-rose-500/60 hover:text-rose-300 hover:-translate-y-0.5 shadow-xl flex items-center justify-center transition-all duration-300 ${
            cart.length > 0 ? "bottom-20 sm:bottom-24" : "bottom-5"
          }`}
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {cart.length > 0 && (
        <div className="fixed bottom-3 sm:bottom-4 inset-x-3 sm:inset-x-6 z-40 mx-auto max-w-3xl">
          <div
            className={`rounded-2xl border border-rose-500/40 bg-card/95 backdrop-blur-xl p-3 flex items-center justify-between gap-3 shadow-2xl ${
              cartBump ? "animate-meto-cart-bump" : ""
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl bg-rose-500/20 flex items-center justify-center">
                <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-rose-300" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs sm:text-sm truncate">{cartCount} عنصر في السلة</div>
                <div className="text-[11px] sm:text-xs text-slate-300">
                  الإجمالي: <span className="text-rose-300 font-bold font-mono">{cartTotal} ج.م</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                className="border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white text-xs"
                onClick={clearCart}
              >
                تفريغ
              </Button>
              <Button
                size="sm"
                className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm px-3 sm:px-4"
                onClick={() => setCheckoutOpen(true)}
              >
                إتمام الطلب
              </Button>
            </div>
          </div>
        </div>
      )}

      <Footer className={cart.length > 0 ? "pb-20 md:pb-0" : ""} />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        cart={cart}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onClear={clearCart}
        onOrderSuccess={() => loadStore(true)}
      />
      <PlayerIdGuideModal open={guideOpen} onOpenChange={setGuideOpen} gameId={selectedGameId} />
    </div>
  );
}
