import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowUp,
  ChevronDown,
  Clock,
  Image as ImageIcon,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import CheckoutModal from "../components/CheckoutModal";
import { GamesSection } from "../components/GamesSection";
import { ServicesHubSection } from "../components/ServicesHubSection";
import { ScrollReveal } from "../components/ScrollReveal";
import { OfflineIndicator } from "../components/OfflineIndicator";
import { PromoTicker } from "../components/storefront/PromoTicker";
import { QuickSearchSpotlight } from "../components/storefront/QuickSearchSpotlight";
import { StoreStatsBar, PaymentMethodsStrip } from "../components/storefront/StoreStatsAndPayments";
import { HotDealsSection } from "../components/storefront/HotDealsSection";
import {
  HowItWorksSection,
  MerchantCtaBanner,
  ReviewsAndFaqSection,
} from "../components/storefront/HowItWorksAndTrust";
import { FloatingWhatsAppButton } from "../components/storefront/FloatingWhatsAppButton";
import { buildAllGames } from "../lib/games";
import { useStore } from "../lib/store/useStore";
import { calcMerchantUnitPriceEgp, round3 } from "../lib/pricing";
import type { TopUpPackage } from "../types/store";
import { getStoreApi } from "../lib/api-client";
import { toast } from "../hooks/use-toast";
import metoPoster from "../assets/meto-poster.webp";
import metoLogo from "../assets/meto-logo.webp";
import heroMlbb from "../assets/art/mlbb-hero.webp";
import heroPubg from "../assets/art/pubg-hero.webp";
import heroFreefire from "../assets/art/freefire-hero.webp";
import heroHok from "../assets/art/hok-hero.webp";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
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
    packages,
    setPackages,
    settings,
    setSettings,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    isMerchant,
    merchant,
  } = useStore();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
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

  const loadStore = useCallback(async () => {
    try {
      const data = await getStoreApi();
      if (data?.packages) setPackages(data.packages);
      if (data?.settings) setSettings(data.settings);
    } catch {
      // Ignore transient network hiccups during background refresh
    }
  }, [setPackages, setSettings]);

  // Initial load + automatic periodic & focus refresh (keeps live package counts fresh and preloads store)
  useEffect(() => {
    loadStore();
    const interval = setInterval(() => loadStore(), 30000);
    const onFocus = () => loadStore();
    const onVisibility = () => {
      if (document.visibilityState === "visible") loadStore();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadStore]);

  const handleGameSelect = (gameId: string) => {
    void navigate({ to: "/games/$gameId", params: { gameId } });
  };

  const allGames = useMemo(() => buildAllGames(packages), [packages]);

  const packageCounts = useMemo(() => {
    const counts: Record<string, number> = { mlbb: 0, pubg: 0, freefire: 0, hok: 0 };
    for (const p of packages) {
      if (!p.active) continue;
      const g = p.gameId || "mlbb";
      counts[g] = (counts[g] || 0) + 1;
    }
    return counts;
  }, [packages]);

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

      <section className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4">
        <div className="meto-hero relative overflow-hidden rounded-3xl text-white shadow-[0_24px_60px_-28px_rgba(159,18,57,0.65)] animate-meto-enter">
          <div aria-hidden className="absolute inset-0 meto-hero-swirl" />
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl animate-meto-orb"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl animate-meto-orb"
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
                <img
                  src={metoLogo}
                  alt="METO STORE"
                  className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl object-cover bg-white ring-2 ring-white/40 shadow-lg"
                />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur px-3 py-1 text-[10px] sm:text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  شحن فوري وآمن • أسعار محدّثة تلقائياً
                </span>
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
              <div className="mt-4 sm:mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => document.getElementById("games-section")?.scrollIntoView({ behavior: "smooth" })}
                  className="meto-shine inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-extrabold text-rose-700 shadow-lg shadow-black/10 transition-transform hover:-translate-y-0.5"
                >
                  اختر لعبتك
                  <ChevronDown className="h-4 w-4 animate-meto-scroll-cue" />
                </button>
                <a
                  href="https://wa.me/201070459339"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs sm:text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/20"
                >
                  <MessageCircle className="h-4 w-4" /> تواصل واتساب
                </a>
                <button
                  type="button"
                  onClick={() => setPosterOpen(true)}
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs sm:text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/20"
                >
                  <ImageIcon className="h-4 w-4" /> بوستر الأسعار
                </button>
              </div>
              <ul className="mt-5 hidden sm:flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-white/85">
                <li className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> تنفيذ آلي سريع
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" /> تحقق ذكي من الحساب
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-3.5 w-3.5" /> دعم مباشر
                </li>
              </ul>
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
          packages={packages}
          getDisplayPrice={getDisplayPrice}
          onQuickAdd={handleQuickAdd}
        />
      </section>

      <main
        className={`mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 flex-1 w-full space-y-8 sm:space-y-10 py-6 ${
          cart.length > 0 ? "pb-24 sm:pb-28" : "pb-10 sm:pb-14"
        }`}
      >
        <ScrollReveal>
          <StoreStatsBar totalPackages={packages.filter((p) => p.active).length} gamesCount={allGames.length} />
        </ScrollReveal>

        <ScrollReveal>
          <GamesSection
            games={allGames}
            onSelectGame={handleGameSelect}
            getGameHref={(id) => `/games/${id}`}
            packageCounts={packageCounts}
          />
        </ScrollReveal>

        <ScrollReveal delayMs={40}>
          <HotDealsSection packages={packages} getDisplayPrice={getDisplayPrice} onAdd={handleQuickAdd} />
        </ScrollReveal>

        <ScrollReveal delayMs={60}>
          <ServicesHubSection />
        </ScrollReveal>

        <ScrollReveal delayMs={60}>
          <HowItWorksSection />
        </ScrollReveal>

        <ScrollReveal delayMs={60}>
          <PaymentMethodsStrip />
        </ScrollReveal>

        <ScrollReveal delayMs={60}>
          <MerchantCtaBanner />
        </ScrollReveal>

        <ScrollReveal delayMs={60}>
          <ReviewsAndFaqSection />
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
        onOrderSuccess={() => loadStore()}
      />

      <Dialog open={posterOpen} onOpenChange={setPosterOpen}>
        <DialogContent className="max-w-2xl bg-card border border-cyan-500/40 text-slate-100 p-4 rounded-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader className="mb-2">
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-cyan-400" /> بوستر الأسعار
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-xl overflow-hidden border border-slate-800">
            <img src={metoPoster} alt="Poster" className="w-full h-auto object-contain" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
