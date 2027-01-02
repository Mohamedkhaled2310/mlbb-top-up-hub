import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowUp,
  ShoppingCart,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import CheckoutModal from "../components/CheckoutModal";
import { GamesSection } from "../components/GamesSection";
import { ScrollReveal } from "../components/ScrollReveal";
import { OfflineIndicator } from "../components/OfflineIndicator";
import { QuickSearchSpotlight } from "../components/storefront/QuickSearchSpotlight";
import { buildAllGames } from "../lib/games";
import {
  loadGamesSummaryCache,
  saveGamesSummaryCache,
  useStore,
} from "../lib/store/useStore";
import { calcMerchantUnitPriceEgp, round3 } from "../lib/pricing";
import type { TopUpPackage } from "../types/store";
import { getStoreGamesApi } from "../lib/api-client";
import { toast } from "../hooks/use-toast";
import { BrandLogo } from "../components/BrandLogo";
import heroMlbb from "../assets/art/mlbb-hero.webp";
import heroPubg from "../assets/art/pubg-hero.webp";
import heroFreefire from "../assets/art/freefire-hero.webp";
import heroHok from "../assets/art/hok-hero.webp";

import { Button } from "../components/ui/button";

/** Fanned character cards shown on the hero banner (desktop). */
const HERO_ART = [
  { src: heroPubg, w: "34%", left: "4%", rotate: -9, z: 1 },
  { src: heroHok, w: "36%", left: "22%", rotate: -3, z: 2 },
  { src: heroFreefire, w: "36%", left: "42%", rotate: 4, z: 3 },
  { src: heroMlbb, w: "38%", left: "58%", rotate: 9, z: 4 },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:image", content: "/og-banner.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:image", content: "/og-banner.jpg" },
    ],
  }),
  component: CustomerStorePage,
});

function CustomerStorePage() {
  const navigate = useNavigate();
  const {
    topupGames,
    setTopupGames,
    settings,
    setSettings,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    isMerchant,
    merchant,
    accessToken,
  } = useStore();

  const isMerchantActive = Boolean(isMerchant && merchant && merchant.is_active !== false);

  useEffect(() => {
    if (accessToken && isMerchantActive) {
      void navigate({ to: "/merchant", replace: true });
    }
  }, [accessToken, isMerchantActive, navigate]);

  const [loadingGames, setLoadingGames] = useState(true);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [cartBump, setCartBump] = useState(false);

  const handleQuickAdd = (pkg: TopUpPackage) => {
    addToCart(pkg);
    setCartBump(true);
    setTimeout(() => setCartBump(false), 450);
    toast({ title: "أُضيف للسلة ✅", description: pkg.name });
  };

  // Smooth scroll listener throttled with requestAnimationFrame for 60fps performance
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

  // Ultra-lightweight homepage load: fetches ALL top-up games metadata ONLY (zero package loading!)
  const loadGamesSummary = useCallback(async () => {
    try {
      const data = await getStoreGamesApi();
      if (!data?.success) return;
      const nextGames = Array.isArray(data.topupGames) ? data.topupGames : [];
      setTopupGames(nextGames);
      if (data.settings) setSettings(data.settings);
      if (nextGames.length > 0) {
        saveGamesSummaryCache({
          topupGames: nextGames,
          ...(data.settings ? { settings: data.settings } : {}),
        });
      }
    } catch {
      // Ignore transient network hiccups during background refresh
    } finally {
      setLoadingGames(false);
    }
  }, [setTopupGames, setSettings]);

  // Hydrate cached games list immediately if available; otherwise keep full loading skeleton until ALL games arrive
  useEffect(() => {
    const cached = loadGamesSummaryCache();
    if (cached && cached.topupGames.length > 0) {
      setTopupGames(cached.topupGames);
      if (cached.settings) setSettings(cached.settings);
      setLoadingGames(false);
    }
    let lastFetchAt = Date.now();
    loadGamesSummary();
    const interval = setInterval(() => {
      lastFetchAt = Date.now();
      loadGamesSummary();
    }, 120_000);
    const maybeRefresh = () => {
      if (Date.now() - lastFetchAt > 45_000) {
        lastFetchAt = Date.now();
        loadGamesSummary();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") maybeRefresh();
    };
    window.addEventListener("focus", maybeRefresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", maybeRefresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadGamesSummary, setTopupGames, setSettings]);

  const handleGameSelect = (gameId: string) => {
    void navigate({ to: "/games/$gameId", params: { gameId } });
  };

  const allGames = useMemo(() => buildAllGames([], topupGames), [topupGames]);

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

  if (accessToken && isMerchantActive) {
    return null;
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

      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4">
        <div className="meto-hero relative overflow-hidden rounded-3xl text-white shadow-[0_24px_60px_-28px_rgba(0,152,224,0.55)] animate-meto-enter">
          <div aria-hidden className="absolute inset-0 meto-hero-swirl" />
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-white/15 blur-3xl animate-meto-orb"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-white/10 blur-3xl animate-meto-orb"
            style={{ animationDelay: "3.5s" }}
          />
          <img
            src={heroMlbb}
            alt=""
            aria-hidden
            className="md:hidden absolute inset-y-0 left-0 h-full w-[55%] object-cover object-top opacity-30"
            style={{
              WebkitMaskImage: "linear-gradient(to right, #000 30%, transparent 100%)",
              maskImage: "linear-gradient(to right, #000 30%, transparent 100%)",
            }}
          />
          <div className="relative grid items-center gap-4 md:grid-cols-[1.15fr_1fr]">
            <div className="relative z-10 px-5 pt-5 pb-5 sm:px-10 sm:py-10 text-right">
              <div className="flex items-center gap-2.5 mb-3 sm:mb-4">
                <BrandLogo
                  variant="hero"
                  alt="METO STORE"
                  className="h-14 w-14 sm:h-16 sm:w-16 drop-shadow-[0_6px_18px_rgba(0,196,248,0.45)]"
                />
              </div>
              <h1 className="text-[26px] leading-[1.25] sm:text-5xl sm:leading-[1.15] font-black tracking-tight">
                اشحن لعبتك في ثوانٍ
                <span className="block text-white/90 text-lg sm:text-3xl font-extrabold mt-1">
                  مع <span dir="ltr">METO STORE</span>
                </span>
              </h1>
              <p className="mt-2 sm:mt-3 max-w-lg text-xs sm:text-base text-white/80">
                اختر لعبتك المفضلة لتصفح باقاتها، أدخل بيانات حسابك، واستلم شحنك خلال ثوانٍ.
              </p>
            </div>

            {/* Character collage */}
            <div aria-hidden className="relative hidden md:block h-full min-h-[320px]">
              {HERO_ART.map((art, i) => (
                <div
                  key={art.src}
                  className="absolute top-1/2"
                  style={{
                    width: art.w,
                    left: art.left,
                    transform: `translateY(-50%) rotate(${art.rotate}deg)`,
                    zIndex: art.z,
                  }}
                >
                  <div
                    className="overflow-hidden rounded-2xl border-2 border-white/40 shadow-2xl shadow-black/30 animate-meto-float"
                    style={{ aspectRatio: "3 / 4", animationDelay: `${i * 0.6}s` }}
                  >
                    <img
                      src={art.src}
                      alt=""
                      className="h-full w-full object-cover object-top"
                      loading={i === 0 ? "eager" : "lazy"}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <QuickSearchSpotlight
          games={allGames}
          packages={[]}
          getDisplayPrice={getDisplayPrice}
          onQuickAdd={handleQuickAdd}
          remoteSearch
        />
      </section>

      <main
        className={`mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 flex-1 w-full space-y-8 sm:space-y-10 py-6 ${
          cart.length > 0 ? "pb-24 sm:pb-28" : "pb-10 sm:pb-14"
        }`}
      >
        {loadingGames ? (
          <section aria-label="جاري تحميل الألعاب" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card animate-pulse"
              >
                <div className="aspect-[16/11] w-full bg-muted" />
                <div className="px-3 py-2.5 space-y-1.5">
                  <div className="h-3.5 w-2/3 rounded bg-muted" />
                  <div className="h-2.5 w-1/2 rounded bg-muted/70" />
                </div>
              </div>
            ))}
          </section>
        ) : (
          <ScrollReveal>
            <GamesSection
              games={allGames}
              onSelectGame={handleGameSelect}
              getGameHref={(id) => `/games/${id}`}
              hideHeader
            />
          </ScrollReveal>
        )}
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
        onOrderSuccess={() => loadGamesSummary()}
      />
    </div>
  );
}
