import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  ChevronLeft,
  Gamepad2,
  Globe,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShoppingCart,
  UserCheck,
  X,
} from "lucide-react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import CheckoutModal from "../../components/CheckoutModal";
import { ScrollReveal } from "../../components/ScrollReveal";
import { OfflineIndicator } from "../../components/OfflineIndicator";
import { PackageCardSkeleton } from "../../components/PackageCardSkeleton";
import { GameTipsSection } from "../../components/storefront/PageSwitchersAndGuides";
import genericGems from "../../assets/icons/generic-gems.webp";
import { findCachedPlayer, saveRecentAccount } from "../../lib/recent-players";
import { useStore } from "../../lib/store/useStore";
import { calcMerchantUnitPriceEgp, formatDecimals3, round3 } from "../../lib/pricing";
import { filterPackagesForServer, getServerLabel, normalizeRegion } from "../../lib/regions";
import { getGameById, resolveGameItem } from "../../lib/games";
import type { TopUpPackage } from "../../types/store";
import {
  getStoreGamePackagesApi,
  getStoreGameRegionsApi,
  validatePlayerApi,
} from "../../lib/api-client";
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
    topupGames,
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

  const [gameMeta, setGameMeta] = useState<any | null>(null);
  const [regionsData, setRegionsData] = useState<Array<[string, number]>>([]);
  const [regionPackages, setRegionPackages] = useState<TopUpPackage[]>([]);
  const [totalGamePackages, setTotalGamePackages] = useState(0);
  const [loadingRegions, setLoadingRegions] = useState(true);
  const [loadingPkgs, setLoadingPkgs] = useState(false);
  const regionPkgCacheRef = useRef<Map<string, TopUpPackage[]>>(new Map());

  const activeGame = useMemo(() => {
    const mergedTopup = gameMeta ? [...topupGames.filter((g) => g.id !== gameMeta.id), gameMeta] : topupGames;
    return resolveGameItem(gameId, packages, mergedTopup);
  }, [gameId, packages, topupGames, gameMeta]);

  const selectedGameId = activeGame?.id || (gameId || "mlbb").toLowerCase();
  const [cartBump, setCartBump] = useState(false);
  const [selectedPkgRegion, setSelectedPkgRegion] = useState(activeGame?.defaultRegion || "global");
  const [regionPicked, setRegionPicked] = useState(false);
  const [region, setRegion] = useState(player.region || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [detectingRegion, setDetectingRegion] = useState(false);
  const [detectedPlayer, setDetectedPlayer] = useState<string | null>(null);
  const [rawDetectedRegion, setRawDetectedRegion] = useState<string | null>(null);
  const [isFallbackValidation, setIsFallbackValidation] = useState(false);
  const [regionError, setRegionError] = useState<string | null>(null);
  const [regionLocked, setRegionLocked] = useState(false);
  const [needsManualRegion, setNeedsManualRegion] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Reset filters & scroll to top whenever gameId changes
  useEffect(() => {
    window.scrollTo(0, 0);
    setSearchQuery("");
    setRegionPicked(false);
    setRegionsData([]);
    setRegionPackages([]);
    setTotalGamePackages(0);
    setGameMeta(null);
    setSelectedPkgRegion(activeGame?.defaultRegion || "global");
  }, [gameId]);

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

  // Step 1: Load ONLY this game's regions (< 1 KB). For 1-region games, server sends packages inline!
  const loadGameRegions = useCallback(async () => {
    const cleanId = (gameId || "").trim().toLowerCase();
    if (!cleanId) return;
    setLoadingRegions(true);
    try {
      const data = await getStoreGameRegionsApi(cleanId);
      if (!data?.success) return;
      if (data.settings) setSettings(data.settings);
      if (data.game) setGameMeta(data.game);
      if (typeof data.totalPackages === "number") setTotalGamePackages(data.totalPackages);
      const list: Array<[string, number]> = Array.isArray(data.regions)
        ? data.regions.map((r: any) => [String(r.region), Number(r.count || 0)])
        : [];
      setRegionsData(list);

      // Single-region game: packages came inline in the same tiny response — render immediately!
      if (list.length === 1 && Array.isArray(data.packages)) {
        const singleReg = list[0]![0];
        regionPkgCacheRef.current.set(`${cleanId}:${singleReg}`, data.packages);
        setSelectedPkgRegion(singleReg);
        setRegionPackages(data.packages);
        setRegionPicked(true);
      } else if (list.length === 0 && Array.isArray(data.packages)) {
        setRegionPackages(data.packages);
      }
    } catch {
      // Ignore transient network hiccup
    } finally {
      setLoadingRegions(false);
    }
  }, [gameId, setSettings]);

  // Step 2: Load ONLY the selected region's packages (~3-20 KB), with instant 0ms memory cache!
  const loadRegionPackages = useCallback(
    async (reg: string, force = false) => {
      const cleanId = (gameId || "").trim().toLowerCase();
      const cleanReg = (reg || "global").trim().toLowerCase();
      if (!cleanId) return;
      const cacheKey = `${cleanId}:${cleanReg}`;
      if (!force && regionPkgCacheRef.current.has(cacheKey)) {
        setRegionPackages(regionPkgCacheRef.current.get(cacheKey)!);
        setLoadingPkgs(false);
        return;
      }
      setLoadingPkgs(true);
      setRegionPackages([]);
      try {
        const data = await getStoreGamePackagesApi(cleanId, cleanReg);
        if (data?.success && Array.isArray(data.packages)) {
          regionPkgCacheRef.current.set(cacheKey, data.packages);
          setRegionPackages(data.packages);
        }
        if (data?.settings) setSettings(data.settings);
      } catch {
        // Ignore transient network hiccup
      } finally {
        setLoadingPkgs(false);
      }
    },
    [gameId, setSettings],
  );

  useEffect(() => {
    void loadGameRegions();
  }, [loadGameRegions]);

  // Fetch packages only when a region is actually picked (or auto-picked for single-region games)
  useEffect(() => {
    if (!regionPicked) return;
    if (regionsData.length <= 1 && regionPackages.length > 0) return;
    void loadRegionPackages(selectedPkgRegion);
  }, [regionPicked, selectedPkgRegion, regionsData.length, loadRegionPackages]);

  useEffect(() => {
    setRegionLocked(false);
    setDetectedPlayer(null);
    setRawDetectedRegion(null);
    setIsFallbackValidation(false);
    setRegionError(null);
    setRegion("");
    setNeedsManualRegion(false);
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
            if (!regionPicked) {
              setSelectedPkgRegion(accRegion);
            }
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
        if (!regionPicked) {
          setSelectedPkgRegion(cached.region);
        }
        setRegionLocked(true);
        setNeedsManualRegion(false);
      }
      return;
    }

    const t = setTimeout(() => {
      detectRegion(true);
    }, 700);
    return () => clearTimeout(t);
  }, [player.id, player.zoneId, selectedGameId, activeGame?.needsZone]);

  const availableRegions = regionsData;

  const effectivePkgRegion = useMemo(() => {
    if (!availableRegions.length) return "all";
    if (availableRegions.some(([r]) => r === selectedPkgRegion)) return selectedPkgRegion;
    return availableRegions[0]![0];
  }, [availableRegions, selectedPkgRegion]);

  const detectedRegionNorm = normalizeRegion(region || rawDetectedRegion || "");
  const selectedRegionNorm = normalizeRegion(effectivePkgRegion || "");
  const isRegionMismatch = Boolean(
    detectedPlayer &&
      !isFallbackValidation &&
      detectedRegionNorm &&
      selectedRegionNorm &&
      selectedRegionNorm !== "all" &&
      detectedRegionNorm !== selectedRegionNorm,
  );
  const matchingRegionOption = isRegionMismatch
    ? availableRegions.find(([r]) => normalizeRegion(r) === detectedRegionNorm)?.[0]
    : undefined;

  const gamePackages = regionPackages;

  const filteredPackages = useMemo(
    () => filterPackagesForServer(regionPackages, effectivePkgRegion, searchQuery),
    [regionPackages, effectivePkgRegion, searchQuery],
  );

  const merchantMargin = Number(merchant?.margin_percent || 0);
  const getDisplayPrice = (pkg: TopUpPackage): number => {
    if (isMerchant) {
      const base = pkg.merchantBasePriceEgp ?? pkg.retailPriceEgp;
      return calcMerchantUnitPriceEgp(base, merchantMargin, pkg.costUsd, settings.egp_rate);
    }
    return pkg.retailPriceEgp;
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = round3(cart.reduce((s, i) => s + i.qty * getDisplayPrice(i.package), 0));

  const onAdd = (pkg: TopUpPackage) => {
    addToCart(pkg);
    setCartBump(true);
    setTimeout(() => setCartBump(false), 450);
    toast({ title: "أُضيف للسلة ✅", description: pkg.name });
  };

  if (!activeGame) {
    if (loadingRegions || loadingPkgs) {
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
            to={isMerchant ? "/merchant" : "/"}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            {isMerchant ? "العودة لبوابة التاجر" : "العودة إلى الألعاب"}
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
          className="h-full bg-primary transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>
      <Navbar />

      <main
        className={`mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 flex-1 w-full space-y-5 sm:space-y-6 pt-4 sm:pt-6 ${
          cart.length > 0 ? "pb-24 sm:pb-28" : "pb-8 sm:pb-12"
        }`}
      >
        {/* Top bar: Back to games/merchant + breadcrumb */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Link
              to={isMerchant ? "/merchant" : "/"}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-bold text-foreground hover:border-primary/50 hover:text-primary transition-all shadow-sm active:scale-[0.98]"
            >
              <ArrowRight className="h-4 w-4" />
              <span>{isMerchant ? "العودة لبوابة التاجر" : "العودة للألعاب"}</span>
            </Link>
            {availableRegions.length > 1 && regionPicked && (
              <button
                type="button"
                onClick={() => {
                  setRegionPicked(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs sm:text-sm font-bold text-primary hover:bg-primary/15 transition-all active:scale-[0.98]"
              >
                <Globe className="h-4 w-4" />
                <span>تغيير المنطقة</span>
              </button>
            )}
          </div>
          <nav aria-label="مسار التنقل" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link to={isMerchant ? "/merchant" : "/"} className="hover:text-foreground transition-colors">
              {isMerchant ? "بوابة التاجر" : "الألعاب"}
            </Link>
            <ChevronLeft className="h-3.5 w-3.5" />
            {availableRegions.length > 1 && regionPicked ? (
              <>
                <button
                  type="button"
                  onClick={() => setRegionPicked(false)}
                  className="hover:text-foreground transition-colors"
                >
                  {activeGame.bannerTitle}
                </button>
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="font-bold text-foreground">{getServerLabel(effectivePkgRegion, selectedGameId)}</span>
              </>
            ) : (
              <span className="font-bold text-foreground">{activeGame.bannerTitle}</span>
            )}
          </nav>
        </div>

        {loadingRegions && availableRegions.length === 0 ? (
          <section className="space-y-4">
            <PackageCardSkeleton count={4} viewMode="grid" />
          </section>
        ) : availableRegions.length > 1 && !regionPicked ? (
          <section id="region-selector-section" className="space-y-4 animate-meto-card">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-foreground tracking-tight">
                  اختر المنطقة / السيرفر — {activeGame.bannerTitle}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  اختر منطقة حسابك لعرض الباقات المخصصة لها
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {availableRegions.map(([reg, cnt], idx) => {
                const regionLabel = getServerLabel(reg, selectedGameId);
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => {
                      setSelectedPkgRegion(reg);
                      setRegionPicked(true);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    style={{ animationDelay: `${(idx % 12) * 45}ms` }}
                    className="animate-meto-card meto-glow-card meto-shine group relative flex flex-col overflow-hidden rounded-2xl bg-card border border-border cursor-pointer transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[var(--shadow-card)] active:scale-[0.985] text-right"
                  >
                    <div
                      className="relative aspect-[16/11] w-full overflow-hidden"
                      style={{ background: activeGame.bannerGradient }}
                    >
                      <div aria-hidden className="absolute inset-0 meto-hero-swirl opacity-80" />
                      <img
                        src={activeGame.coverImage}
                        alt=""
                        aria-hidden
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          if (e.currentTarget.src !== genericGems) {
                            e.currentTarget.src = genericGems;
                          }
                        }}
                        className="absolute inset-y-0 left-0 h-full w-[68%] object-cover object-[center_20%] transition-transform duration-500 group-hover:scale-[1.06]"
                        style={{
                          WebkitMaskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
                          maskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
                        }}
                      />
                      <div
                        aria-hidden
                        className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 via-black/20 to-transparent"
                      />

                      <div className="absolute bottom-2 right-2.5 left-2.5 sm:bottom-3 sm:right-3 text-right">
                        <span className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white/80 font-mono">
                          {reg.toUpperCase()} • {activeGame.bannerTitle}
                        </span>
                        <span className="block font-black text-white text-sm sm:text-lg leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] line-clamp-1">
                          {regionLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 sm:px-3.5 sm:py-2.5 w-full">
                      <div className="min-w-0">
                        <h3 className="text-[11px] sm:text-sm font-bold text-foreground line-clamp-1">{regionLabel}</h3>
                        <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1">
                          {activeGame.bannerTitle}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-0.5 shrink-0">
                        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-secondary-foreground">
                          {cnt} باقة
                        </span>
                        <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] font-bold text-primary transition-transform group-hover:-translate-x-0.5">
                          عرض الباقات
                          <ArrowLeft className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <>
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
                <span className="inline-flex items-center gap-1 rounded-full bg-black/25 backdrop-blur-md border border-white/20 px-2.5 py-0.5 text-[10px] sm:text-xs font-semibold text-white/95">
                  {activeGame.publisher}
                </span>
                {totalGamePackages > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold text-white font-mono">
                    {totalGamePackages} باقة متاحة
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
                  onError={(e) => {
                    if (e.currentTarget.src !== genericGems) {
                      e.currentTarget.src = genericGems;
                    }
                  }}
                  className="h-full w-full object-cover object-[center_20%]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Account Details & Region Verification */}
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
                <h2 className="text-sm sm:text-lg font-black text-foreground">
                  تفاصيل الحساب والتحقق — {activeGame.bannerTitle}
                </h2>
                <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
                  أدخل معرف حسابك للتحقق من اسم اللاعب والتأكد منه قبل اختيار الباقة.
                </p>
              </div>
            </div>
          </div>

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
              <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-primary">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>جاري الاتصال بسيرفر اللعبة لجلب اسم اللاعب وتفاصيل المنطقة...</span>
              </div>
            )}

            {detectedPlayer && !detectingRegion && (
              <div className="rounded-2xl border border-primary/40 bg-gradient-to-l from-primary/10 via-primary/5 to-card p-3.5 sm:p-4 space-y-3 animate-meto-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground font-black text-base flex items-center justify-center shadow-md shrink-0">
                      {detectedPlayer.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-primary">
                          {isFallbackValidation ? "تم التحقق من صيغة المعرف" : "تم العثور على الحساب بنجاح"}
                        </span>
                        <BadgeCheck className="h-4 w-4 text-primary" />
                      </div>
                      <div className="text-sm sm:text-base font-black text-foreground">{detectedPlayer}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => document.getElementById("packages-section")?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 px-3 py-1.5 text-[11px] sm:text-xs font-extrabold text-primary-foreground transition-colors shadow-sm"
                  >
                    <span>اختر الباقة الآن</span>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-primary/20">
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
                    {isRegionMismatch ? (
                      <div className="text-xs font-bold text-amber-600 flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">منطقة غير متطابقة</span>
                      </div>
                    ) : (
                      <div className="text-xs font-bold text-primary flex items-center gap-1">
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">متاح للطلب</span>
                      </div>
                    )}
                  </div>
                </div>

                {isRegionMismatch && (
                  <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-amber-800">
                    <div className="flex items-start gap-2 text-xs leading-relaxed">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>تنبيه اختلاف المنطقة:</strong> هذا الحساب تابع لمنطقة{" "}
                        <strong>{getServerLabel(detectedRegionNorm, selectedGameId)}</strong>، بينما أنت تتصفح باقات{" "}
                        <strong>{getServerLabel(selectedRegionNorm, selectedGameId)}</strong>. كل منطقة مخصصة لحساباتها فقط وقد لا يتم قبول الطلب.
                      </span>
                    </div>
                    {matchingRegionOption && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPkgRegion(matchingRegionOption);
                          setRegionPicked(true);
                        }}
                        className="shrink-0 inline-flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-[11px] font-bold transition-colors"
                      >
                        الانتقال إلى {getServerLabel(matchingRegionOption, selectedGameId)}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {needsManualRegion && !regionLocked && (
              <div className="rounded-xl border border-primary/35 bg-primary/10 p-3.5 space-y-2">
                <label className="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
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
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-50 px-3.5 py-2.5 text-xs font-bold text-primary-foreground transition-colors"
                  >
                    {detectingRegion ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
                    <span>تأكيد</span>
                  </button>
                </div>
              </div>
            )}

            {regionError && (
              <div className="rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-xs font-semibold text-primary">
                {regionError}
              </div>
            )}
          </div>
        </section>

        {/* Packages Section */}
        <section id="packages-section" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base sm:text-xl font-bold text-foreground">اختر باقة</h2>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن باقة..."
                  className="w-full rounded-xl border border-border bg-card pr-8 pl-8 py-2 text-xs text-foreground focus:border-primary outline-none"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center rounded-xl border border-border bg-card p-1 shrink-0">
                <button
                  onClick={() => setViewMode("grid")}
                  aria-label="عرض شبكة"
                  className={`p-1.5 rounded-lg ${viewMode === "grid" ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  aria-label="عرض قائمة"
                  className={`p-1.5 rounded-lg ${viewMode === "list" ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {loadingPkgs ? (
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
                    <div className="min-w-0">
                      <div className="font-bold text-foreground text-xs sm:text-sm truncate">{p.name}</div>
                      {(p.bonusDiamonds || p.diamonds) ? (
                        <div className="text-[11px] text-slate-400">
                          {p.bonusDiamonds
                            ? `${p.diamonds} + ${p.bonusDiamonds} إضافي`
                            : `${p.diamonds} ${p.currencyName || activeGame.currency}`}
                        </div>
                      ) : null}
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
              {filteredPackages.map((p, idx) => (
                <div
                  key={p.id}
                  style={{ animationDelay: `${Math.min(idx, 11) * 30}ms` }}
                  className="animate-meto-card meto-glow-card meto-shine group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[var(--shadow-card)] active:scale-[0.985]"
                >
                  <div className="p-2.5 sm:p-3 flex flex-col flex-1">
                    <div className="flex-1 text-center">
                      <h3 className="font-bold text-foreground text-xs sm:text-sm line-clamp-2 min-h-[2.25rem] leading-snug">
                        {p.name}
                      </h3>
                      {(p.bonusDiamonds || p.diamonds) ? (
                        <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
                          {p.bonusDiamonds
                            ? `${p.diamonds} + ${p.bonusDiamonds} إضافي`
                            : `${p.diamonds} ${p.currencyName || activeGame.currency}`}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-border/70 flex items-center justify-between gap-2">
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
              ))}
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
          </>
        )}

        <ScrollReveal delayMs={80}>
          <GameTipsSection gameId={selectedGameId} />
        </ScrollReveal>
      </main>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="العودة إلى الأعلى"
          className={`fixed left-4 z-40 h-10 w-10 rounded-full border border-border bg-card/95 backdrop-blur-md text-foreground hover:border-primary hover:text-primary hover:-translate-y-0.5 shadow-xl flex items-center justify-center transition-all duration-300 ${
            cart.length > 0 ? "bottom-20 sm:bottom-24" : "bottom-5"
          }`}
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {cart.length > 0 && (
        <div className="fixed bottom-3 sm:bottom-4 inset-x-3 sm:inset-x-6 z-40 mx-auto max-w-3xl">
          <div
            className={`rounded-2xl border border-primary/40 bg-card/95 backdrop-blur-xl p-3 flex items-center justify-between gap-3 shadow-2xl ${
              cartBump ? "animate-meto-cart-bump" : ""
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl bg-primary/15 flex items-center justify-center">
                <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs sm:text-sm text-foreground truncate">{cartCount} عنصر في السلة</div>
                <div className="text-[11px] sm:text-xs text-muted-foreground">
                  الإجمالي: <span className="text-primary font-bold font-mono">{cartTotal} ج.م</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                className="border-border bg-muted text-foreground hover:bg-secondary hover:text-primary text-xs"
                onClick={clearCart}
              >
                تفريغ
              </Button>
              <Button
                size="sm"
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs sm:text-sm px-3 sm:px-4"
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
        onOrderSuccess={() => loadRegionPackages(effectivePkgRegion, true)}
      />
    </div>
  );
}
