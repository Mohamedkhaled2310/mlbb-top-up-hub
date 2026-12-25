import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Gift,
  Globe,
  KeyRound,
  Loader2,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Crown,
  Wallet,
  Wrench,
  Gamepad2,
  AlertCircle,
} from "lucide-react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { OfflineIndicator } from "../../components/OfflineIndicator";
import { CopyButton } from "../../components/CopyButton";
import { DIGITAL_SERVICES } from "../../components/ServicesHubSection";
import { PromoTicker } from "../../components/storefront/PromoTicker";
import { FloatingWhatsAppButton } from "../../components/storefront/FloatingWhatsAppButton";
import { QuickServiceSwitcher, ServiceGuideCards } from "../../components/storefront/PageSwitchersAndGuides";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { toast } from "../../hooks/use-toast";
import { useStore, getFreshAuthToken } from "../../lib/store/useStore";
import { calcMerchantUnitPriceEgp, calcRetailPriceEgp, DEFAULT_EGP_RATE, DEFAULT_RETAIL_MARKUP, formatDecimals3, round3 } from "../../lib/pricing";
import {
  checkSteamLoginApi,
  getGameKeyCategoriesApi,
  getGameKeysByGameApi,
  getGiftCardCategoriesApi,
  getGiftCardsByCategoryApi,
  getManualServiceOffersApi,
  getSteamGiftOffersApi,
  getSteamTopupRatesApi,
  getTelegramQuotesApi,
  listManualServicesApi,
  listSteamGiftGamesApi,
  submitServiceOrderApi,
} from "../../lib/api-client";
import telegramArt from "../../assets/art/service-telegram.webp";
import giftCardsArt from "../../assets/art/service-giftcards.webp";
import gameKeysArt from "../../assets/art/service-gamekeys.webp";
import manualArt from "../../assets/art/service-manual.webp";

export const Route = createFileRoute("/services/$serviceId")({
  head: ({ params }) => {
    const svc = DIGITAL_SERVICES.find((s) => s.id === params.serviceId);
    return {
      meta: [
        { title: svc ? `${svc.title} | METO STORE` : "الخدمة غير موجودة | METO STORE" },
        ...(svc ? [{ name: "description", content: svc.subtitle }] : []),
      ],
    };
  },
  component: ServiceDetailPage,
});

const WHATSAPP_NUMBER = "201070459339";

function buildWhatsAppOrderUrl(text: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

function extractCodesFromOrder(order: any): string[] {
  if (!order || typeof order !== "object") return [];
  const candidates = [order.codes, order.keys, order.pins, order.vouchers, order.items, order.delivery?.codes];
  const out: string[] = [];
  for (const c of candidates) {
    if (Array.isArray(c)) {
      for (const item of c) {
        if (typeof item === "string" && item.trim()) out.push(item.trim());
        else if (item && typeof item === "object") {
          const val = item.code || item.key || item.pin || item.value || item.serial;
          if (typeof val === "string" && val.trim()) out.push(val.trim());
        }
      }
    }
  }
  if (typeof order.code === "string" && order.code.trim()) out.push(order.code.trim());
  if (typeof order.key === "string" && order.key.trim()) out.push(order.key.trim());
  return Array.from(new Set(out));
}

function ServiceDetailPage() {
  const { serviceId } = Route.useParams();
  const service = DIGITAL_SERVICES.find((s) => s.id === serviceId);
  const { isMerchant, merchant, settings, setAuth, profile } = useStore();
  const merchantMargin = Number(merchant?.margin_percent || 0);
  const egpRate = Number(settings.egp_rate || DEFAULT_EGP_RATE);

  const [orderResult, setOrderResult] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [serviceId]);

  const getPriceDisplay = useCallback(
    (costUsd: number, retailEgp?: number, merchantBaseEgp?: number) => {
      if (isMerchant) {
        const base = merchantBaseEgp || costUsd * egpRate;
        const egp = calcMerchantUnitPriceEgp(base, merchantMargin, costUsd, egpRate);
        const usd = round3(egp / egpRate);
        return { primary: `$${formatDecimals3(usd)}`, unit: "USD", secondary: `${formatDecimals3(egp)} ج.م`, egp, usd };
      }
      const egp = retailEgp && retailEgp > 0 ? retailEgp : calcRetailPriceEgp(costUsd, egpRate, DEFAULT_RETAIL_MARKUP);
      return { primary: formatDecimals3(egp), unit: "ج.م", secondary: "", egp, usd: costUsd };
    },
    [isMerchant, merchantMargin, egpRate],
  );

  const executeOrder = async (serviceType: string, payload: Record<string, unknown>, whatsappSummary: string) => {
    if (!isMerchant) {
      window.open(buildWhatsAppOrderUrl(whatsappSummary), "_blank", "noopener,noreferrer");
      return;
    }
    setSubmitting(true);
    try {
      const token = await getFreshAuthToken();
      if (!token) {
        toast({ title: "انتهت الجلسة", description: "سجّل الدخول من بوابة التاجر أولاً", variant: "destructive" });
        return;
      }
      const res = await submitServiceOrderApi(serviceType, payload, token);
      if (typeof res?.balance_egp === "number" && merchant) {
        setAuth(token, profile, { ...merchant, balance_egp: res.balance_egp });
      }
      if (!res?.success) {
        toast({
          title: "تعذر إتمام الطلب",
          description: res?.error || "حاول مرة أخرى",
          variant: "destructive",
        });
        return;
      }
      setOrderResult(res);
      toast({ title: "تم تنفيذ الطلب بنجاح ✅", description: `رقم الطلب: ${res.order_ref}` });
    } catch (e: any) {
      toast({ title: "خطأ", description: e?.message || "تعذر الاتصال بالخادم", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!service) {
    return (
      <div className="min-h-screen min-h-dvh bg-background text-foreground flex flex-col font-sans flex-1">
        <Navbar />
        <main className="mx-auto max-w-2xl px-4 py-16 flex-1 flex flex-col items-center justify-center text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-primary" />
          <h1 className="text-2xl font-black">الخدمة غير موجودة</h1>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
          >
            <ArrowRight className="h-4 w-4" />
            العودة للرئيسية
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const ServiceIcon = service.icon;
  const deliveredCodes = extractCodesFromOrder(orderResult?.order);

  return (
    <div className="min-h-screen min-h-dvh bg-background meto-grid-bg text-foreground flex flex-col font-sans flex-1">
      <OfflineIndicator />
      <Navbar />
      <PromoTicker />

      <main className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 flex-1 w-full space-y-5 sm:space-y-6 pt-4 sm:pt-6 pb-12">
        {/* Top Navigation Bar */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-bold text-foreground hover:border-primary/50 hover:text-primary transition-all shadow-sm"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للرئيسية</span>
          </Link>
          <nav aria-label="مسار التنقل" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground transition-colors">
              الخدمات
            </Link>
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="font-bold text-foreground">{service.title}</span>
          </nav>
        </div>

        <QuickServiceSwitcher activeServiceId={service.id} />

        {/* Service Hero Banner — matches Game Banner layout with full expressive 3D artwork */}
        <section
          className="relative overflow-hidden rounded-3xl text-white shadow-xl animate-meto-enter"
          style={{ background: service.gradient }}
        >
          <div aria-hidden className="absolute inset-0 meto-hero-swirl opacity-80" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-l from-black/35 via-black/15 to-black/25" />
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-5 sm:gap-8 px-5 py-6 sm:px-8 sm:py-7">
            <div className="flex-1 text-center sm:text-right space-y-2.5 max-w-2xl order-2 sm:order-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <ServiceIcon className="h-3 w-3" />
                  {service.badge}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 border border-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                  <span>{isMerchant ? "شراء فوري من محفظة التاجر" : "طلب سريع عبر واتساب"}</span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight drop-shadow-sm">{service.title}</h1>
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-xl mx-auto sm:mx-0">
                {service.subtitle}
              </p>
            </div>

            <div className="relative shrink-0 order-1 sm:order-2">
              <div aria-hidden className="absolute -inset-2 rounded-3xl bg-white/20 blur-xl opacity-55 pointer-events-none" />
              <div className="relative w-52 h-36 sm:w-64 sm:h-44 overflow-hidden rounded-2xl border-2 border-white/40 bg-black/25 shadow-2xl shadow-black/40">
                <img src={service.coverImage} alt={service.title} className="h-full w-full object-cover object-center" />
              </div>
            </div>
          </div>
        </section>

        {/* Service-specific interactive workspace */}
        {service.id === "telegram" && (
          <TelegramServicePanel getPriceDisplay={getPriceDisplay} onOrder={executeOrder} submitting={submitting} />
        )}
        {service.id === "gift-cards" && (
          <GiftCardsServicePanel getPriceDisplay={getPriceDisplay} onOrder={executeOrder} submitting={submitting} />
        )}
        {service.id === "game-keys" && (
          <GameKeysServicePanel getPriceDisplay={getPriceDisplay} onOrder={executeOrder} submitting={submitting} />
        )}
        {service.id === "steam-topup" && (
          <SteamTopupServicePanel getPriceDisplay={getPriceDisplay} onOrder={executeOrder} submitting={submitting} />
        )}
        {service.id === "steam-gifts" && (
          <SteamGiftsServicePanel getPriceDisplay={getPriceDisplay} onOrder={executeOrder} submitting={submitting} />
        )}
        {service.id === "manual" && (
          <ManualServicesPanel getPriceDisplay={getPriceDisplay} onOrder={executeOrder} submitting={submitting} />
        )}

        <ServiceGuideCards serviceId={service.id} />
      </main>

      <FloatingWhatsAppButton />

      <Footer />

      {/* Completed Order & Delivered Codes Modal */}
      <Dialog open={orderResult !== null} onOpenChange={(o) => !o && setOrderResult(null)}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-500">
              <CheckCircle2 className="h-5 w-5" />
              <span>تم تسجيل الطلب بنجاح</span>
            </DialogTitle>
          </DialogHeader>
          {orderResult && (
            <div className="space-y-3 text-sm">
              <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">رقم الطلب:</span>
                  <span className="font-mono font-bold flex items-center gap-1" dir="ltr">
                    {orderResult.order_ref}
                    <CopyButton text={String(orderResult.order_ref || "")} />
                  </span>
                </div>
                {orderResult.fazer_order_id && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">معرف المزود:</span>
                    <span className="font-mono font-bold" dir="ltr">
                      {orderResult.fazer_order_id}
                    </span>
                  </div>
                )}
                {orderResult.total_usd != null && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">الإجمالي المخصوم:</span>
                    <span className="font-mono font-bold text-primary" dir="ltr">
                      ${formatDecimals3(orderResult.total_usd)} USD
                    </span>
                  </div>
                )}
              </div>

              {deliveredCodes.length > 0 && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-2">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    الأكواد / المفاتيح المُسلّمة ({deliveredCodes.length}):
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-auto">
                    {deliveredCodes.map((code, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-lg bg-card border border-border px-3 py-2 font-mono text-xs"
                        dir="ltr"
                      >
                        <span className="truncate font-bold">{code}</span>
                        <CopyButton text={code} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={() => setOrderResult(null)} className="w-full font-bold">
                إغلاق
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type PanelProps = {
  getPriceDisplay: (
    costUsd: number,
    retailEgp?: number,
    merchantBaseEgp?: number,
  ) => { primary: string; unit: string; secondary: string; egp: number; usd: number };
  onOrder: (serviceType: string, payload: Record<string, unknown>, whatsappSummary: string) => Promise<void>;
  submitting: boolean;
};

function EmptyApiNotice({ error }: { error?: string | null }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-2">
      <AlertCircle className="h-8 w-8 text-amber-500 mx-auto" />
      <p className="font-bold text-foreground text-sm">{error || "لا توجد عروض متاحة حالياً في هذا القسم"}</p>
      <p className="text-xs text-muted-foreground max-w-md mx-auto">
        تأكد من تفعيل هذه الخدمة في حساب FazerCards وربط مفتاح الـ API، أو تواصل معنا مباشرة عبر واتساب لتوفير الطلب فوراً.
      </p>
      <div className="pt-2">
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white"
        >
          <MessageCircle className="h-4 w-4" /> تواصل عبر واتساب
        </a>
      </div>
    </div>
  );
}

// ======================================================
// 1. TELEGRAM STARS & PREMIUM PANEL
// ======================================================
function TelegramServicePanel({ getPriceDisplay, onOrder, submitting }: PanelProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"stars" | "premium">("stars");
  const [username, setUsername] = useState("");
  const [starsQty, setStarsQty] = useState(100);
  const [months, setMonths] = useState<3 | 6 | 12>(3);

  useEffect(() => {
    setLoading(true);
    getTelegramQuotesApi()
      .then((res) => setData(res))
      .catch(() => setData({ ok: false, error: "تعذر الاتصال بالخادم" }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل أسعار تليجرام اللحظية...
      </div>
    );
  }
  if (!data?.ok) return <EmptyApiNotice error={data?.error} />;

  const cleanUser = username.trim().replace(/^@/, "");
  const starsUsd = round3(Number(data?.stars?.price_per_star_usd || 0) * starsQty);
  const starsPrice = getPriceDisplay(starsUsd);
  const selectedPlan = (data?.premium?.plans || []).find((p: any) => p.months === months);
  const premPrice = selectedPlan
    ? getPriceDisplay(selectedPlan.cost_usd, selectedPlan.retail_price_egp, selectedPlan.merchant_base_price_egp)
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setTab("stars")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition-all ${
            tab === "stars"
              ? "bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/50"
              : "bg-card text-muted-foreground border-border hover:text-foreground"
          }`}
        >
          <Star className="h-4 w-4" /> نجوم تليجرام (Stars)
        </button>
        <button
          onClick={() => setTab("premium")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition-all ${
            tab === "premium"
              ? "bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/50"
              : "bg-card text-muted-foreground border-border hover:text-foreground"
          }`}
        >
          <Crown className="h-4 w-4" /> تليجرام بريميوم (Premium)
        </button>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-foreground">اسم المستخدم في تليجرام (Username) *</label>
          <Input
            dir="ltr"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="@username"
            className="max-w-md font-mono"
          />
        </div>

        {tab === "stars" ? (
          data?.stars?.ok ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                {(data.stars.presets || []).map((preset: any) => {
                  const active = starsQty === preset.quantity;
                  const p = getPriceDisplay(preset.cost_usd, preset.retail_price_egp, preset.merchant_base_price_egp);
                  return (
                    <button
                      key={preset.quantity}
                      type="button"
                      onClick={() => setStarsQty(preset.quantity)}
                      className={`rounded-xl border p-3 text-center transition-all ${
                        active
                          ? "border-sky-500 bg-sky-500/15 ring-1 ring-sky-500/40"
                          : "border-border bg-muted/40 hover:border-sky-500/40"
                      }`}
                    >
                      <img
                        src={telegramArt}
                        alt=""
                        className="h-11 w-14 mx-auto mb-1.5 rounded-xl object-cover ring-1 ring-white/15 shadow-sm"
                      />
                      <div className="font-mono font-black text-sm text-foreground flex items-center justify-center gap-1">
                        <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
                        {preset.quantity}
                      </div>
                      <div className="text-[11px] font-mono font-bold text-primary mt-1">
                        {p.primary} <span className="font-sans text-[10px]">{p.unit}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between pt-2 border-t border-border">
                <div className="space-y-1.5 w-full sm:w-56">
                  <label className="text-xs font-semibold text-muted-foreground">
                    أو اكتب كمية مخصصة ({data.stars.min_amount} – {data.stars.max_amount})
                  </label>
                  <Input
                    type="number"
                    dir="ltr"
                    min={data.stars.min_amount || 50}
                    max={data.stars.max_amount || 100000}
                    value={starsQty}
                    onChange={(e) => setStarsQty(Math.max(1, Number(e.target.value) || 50))}
                    className="font-mono"
                  />
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-left">
                    <div className="text-[11px] text-muted-foreground">الإجمالي</div>
                    <div className="text-xl font-black font-mono text-primary">
                      {starsPrice.primary} <span className="text-xs font-sans">{starsPrice.unit}</span>
                    </div>
                  </div>
                  <Button
                    disabled={!cleanUser || submitting}
                    onClick={() =>
                      onOrder(
                        "telegram_stars",
                        { telegram_username: cleanUser, quantity: starsQty },
                        `طلب شحن Telegram Stars\nالحساب: @${cleanUser}\nالكمية: ${starsQty} نجمة\nالسعر: ${starsPrice.primary} ${starsPrice.unit}`,
                      )
                    }
                    className="font-bold px-6"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    شحن النجوم
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyApiNotice error={data?.stars?.error} />
          )
        ) : data?.premium?.ok ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(data.premium.plans || []).map((pl: any) => {
                const active = months === pl.months;
                const p = getPriceDisplay(pl.cost_usd, pl.retail_price_egp, pl.merchant_base_price_egp);
                return (
                  <button
                    key={pl.months}
                    type="button"
                    onClick={() => setMonths(pl.months)}
                    className={`rounded-2xl border p-4 text-right transition-all ${
                      active
                        ? "border-purple-500 bg-purple-500/15 ring-1 ring-purple-500/40"
                        : "border-border bg-muted/40 hover:border-purple-500/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={telegramArt}
                          alt=""
                          className="h-12 w-16 rounded-xl object-cover ring-1 ring-white/15 shadow-md shrink-0"
                        />
                        <div>
                          <span className="font-black text-base text-foreground block">اشتراك {pl.months} أشهر</span>
                          <span className="text-[11px] text-muted-foreground">Telegram Premium الرسمي</span>
                        </div>
                      </div>
                      <Crown className="h-5 w-5 text-purple-400 shrink-0" />
                    </div>
                    <div className="mt-2 font-mono font-black text-lg text-primary">
                      {p.primary} <span className="text-xs font-sans text-muted-foreground">{p.unit}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            {premPrice && (
              <div className="flex justify-end pt-2 border-t border-border">
                <Button
                  disabled={!cleanUser || submitting}
                  onClick={() =>
                    onOrder(
                      "telegram_premium",
                      { telegram_username: cleanUser, months },
                      `طلب اشتراك Telegram Premium\nالحساب: @${cleanUser}\nالمدة: ${months} أشهر\nالسعر: ${premPrice.primary} ${premPrice.unit}`,
                    )
                  }
                  className="font-bold px-6"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />}
                  تفعيل Premium ({months} أشهر)
                </Button>
              </div>
            )}
          </div>
        ) : (
          <EmptyApiNotice error={data?.premium?.error} />
        )}
      </div>
    </div>
  );
}

// ======================================================
// 2. GIFT CARDS PANEL
// ======================================================
function GiftCardsServicePanel({ getPriceDisplay, onOrder, submitting }: PanelProps) {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState<any | null>(null);
  const [offers, setOffers] = useState<any[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);

  useEffect(() => {
    setLoading(true);
    getGiftCardCategoriesApi()
      .then((res) => {
        if (res?.ok) setCategories(res.items || []);
        else setError(res?.error || "تعذر تحميل بطاقات الهدايا");
      })
      .catch(() => setError("تعذر الاتصال بالخادم"))
      .finally(() => setLoading(false));
  }, []);

  const openCategory = async (cat: any) => {
    setSelectedCat(cat);
    setLoadingOffers(true);
    setOffers([]);
    try {
      const res = await getGiftCardsByCategoryApi(cat.category_id);
      if (res?.ok) setOffers(res.offers || []);
      else toast({ title: "تنبيه", description: res?.error || "تعذر تحميل الفئات" });
    } finally {
      setLoadingOffers(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q) || c.category_id.toLowerCase().includes(q));
  }, [categories, search]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل بطاقات الهدايا...
      </div>
    );
  }
  if (error || categories.length === 0) return <EmptyApiNotice error={error} />;

  if (selectedCat) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setSelectedCat(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold hover:border-primary/50"
          >
            <ArrowRight className="h-3.5 w-3.5" /> العودة لكل البطاقات
          </button>
          <span className="font-black text-sm sm:text-base">{selectedCat.name}</span>
        </div>

        {loadingOffers ? (
          <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل الفئات المتاحة...
          </div>
        ) : offers.length === 0 ? (
          <EmptyApiNotice error="لا توجد بطاقات متوفرة حالياً في هذا القسم" />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {offers.map((o) => {
              const p = getPriceDisplay(o.cost_usd, o.retail_price_egp, o.merchant_base_price_egp);
              const outOfStock = o.stock !== null && o.stock <= 0;
              return (
                <div
                  key={o.card_id}
                  className="rounded-2xl border border-border bg-card p-3.5 flex flex-col justify-between gap-3 hover:border-primary/40 transition-all"
                >
                  <div className="space-y-2 text-center">
                    <img
                      src={selectedCat.imageurl || giftCardsArt}
                      alt={o.name}
                      onError={(e) => {
                        if (e.currentTarget.src !== giftCardsArt) e.currentTarget.src = giftCardsArt;
                      }}
                      className="h-20 w-28 mx-auto rounded-xl object-cover ring-1 ring-border shadow-md"
                    />
                    <h3 className="font-bold text-xs sm:text-sm line-clamp-2">{o.name}</h3>
                    {o.stock !== null && (
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          outOfStock ? "bg-rose-500/15 text-rose-500" : "bg-emerald-500/15 text-emerald-500"
                        }`}
                      >
                        {outOfStock ? "نفدت الكمية" : `متاح: ${o.stock}`}
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="text-center font-mono font-black text-base text-primary">
                      {p.primary} <span className="text-[11px] font-sans text-muted-foreground">{p.unit}</span>
                    </div>
                    <Button
                      size="sm"
                      disabled={outOfStock || submitting}
                      onClick={() =>
                        onOrder(
                          "giftcard",
                          { category_id: selectedCat.category_id, card_id: o.card_id, quantity: 1 },
                          `طلب بطاقة هدايا\nالقسم: ${selectedCat.name}\nالفئة: ${o.name}\nالسعر: ${p.primary} ${p.unit}`,
                        )
                      }
                      className="w-full font-bold text-xs"
                    >
                      شراء الكود الآن
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن بطاقة (PlayStation, Apple, Xbox...)"
          className="pr-9"
        />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {filtered.map((cat) => (
          <button
            key={cat.category_id}
            type="button"
            onClick={() => openCategory(cat)}
            className="group rounded-2xl border border-border bg-card p-3 text-right hover:-translate-y-1 hover:border-primary/45 transition-all flex flex-col gap-2.5"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted">
              <img
                src={cat.imageurl || giftCardsArt}
                alt={cat.name}
                loading="lazy"
                onError={(e) => {
                  if (e.currentTarget.src !== giftCardsArt) e.currentTarget.src = giftCardsArt;
                }}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="font-bold text-xs sm:text-sm line-clamp-2 text-foreground">{cat.name}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ======================================================
// 3. GAME KEYS PANEL
// ======================================================
function GameKeysServicePanel({ getPriceDisplay, onOrder, submitting }: PanelProps) {
  const [games, setGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [selected, setSelected] = useState<any | null>(null);
  const [details, setDetails] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    setLoading(true);
    getGameKeyCategoriesApi()
      .then((res) => {
        if (res?.ok) setGames(res.items || []);
        else setError(res?.error || "تعذر تحميل مفاتيح الألعاب");
      })
      .catch(() => setError("تعذر الاتصال بالخادم"))
      .finally(() => setLoading(false));
  }, []);

  const openGame = async (g: any) => {
    setSelected(g);
    setLoadingDetails(true);
    setDetails(null);
    try {
      const res = await getGameKeysByGameApi(g.game_id);
      if (res?.ok) setDetails(res);
      else toast({ title: "تنبيه", description: res?.error || "تعذر تحميل المفاتيح" });
    } finally {
      setLoadingDetails(false);
    }
  };

  const filteredAll = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return games;
    return games.filter((g) => g.name.toLowerCase().includes(q) || g.platform.toLowerCase().includes(q));
  }, [games, search]);

  const filtered = useMemo(() => filteredAll.slice(0, visibleLimit), [filteredAll, visibleLimit]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل مكتبة مفاتيح الألعاب...
      </div>
    );
  }
  if (error || games.length === 0) return <EmptyApiNotice error={error} />;

  if (selected) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold hover:border-primary/50"
          >
            <ArrowRight className="h-3.5 w-3.5" /> العودة لكل الألعاب
          </button>
          <span className="font-black text-sm sm:text-base">{selected.name}</span>
        </div>

        {loadingDetails ? (
          <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل النسخ والأسعار...
          </div>
        ) : !details?.offers?.length ? (
          <EmptyApiNotice error="لا توجد مفاتيح متاحة حالياً لهذه اللعبة" />
        ) : (
          <div className="space-y-3">
            {details.region_restriction_details?.available?.length > 0 && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                <span className="font-bold">الدول المدعومة للتفعيل ({details.region}): </span>
                {details.region_restriction_details.available
                  .slice(0, 18)
                  .map((c: any) => c.name || c.code)
                  .join("، ")}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {details.offers.map((o: any) => {
                const p = getPriceDisplay(o.cost_usd, o.retail_price_egp, o.merchant_base_price_egp);
                return (
                  <div
                    key={o.key_id}
                    className="rounded-2xl border border-border bg-card p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={details.imageurl || gameKeysArt}
                        alt={o.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (e.currentTarget.src !== gameKeysArt) e.currentTarget.src = gameKeysArt;
                        }}
                        className="h-12 w-20 rounded-xl object-cover ring-1 ring-border shadow-sm shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{o.name}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 uppercase font-mono">
                          {details.platform} • {details.region}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="font-mono font-black text-sm text-primary">
                        {p.primary} <span className="text-[10px] font-sans">{p.unit}</span>
                      </div>
                      <Button
                        size="sm"
                        disabled={submitting}
                        onClick={() =>
                          onOrder(
                            "gamekey",
                            { game_id: details.game_id, key_id: o.key_id, quantity: 1 },
                            `طلب مفتاح لعبة (Game Key)\nاللعبة: ${details.name}\nالنسخة: ${o.name}\nالمنصة: ${details.platform}\nالمنطقة: ${details.region}\nالسعر: ${p.primary} ${p.unit}`,
                          )
                        }
                        className="font-bold text-xs"
                      >
                        شراء
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن لعبة PC أو Console..."
            className="pr-9"
          />
        </div>
        <span className="text-xs text-muted-foreground font-mono">إجمالي الألعاب: {games.length}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {filtered.map((g) => (
          <button
            key={g.game_id}
            type="button"
            onClick={() => openGame(g)}
            className="group rounded-2xl border border-border bg-card overflow-hidden text-right hover:-translate-y-1 hover:border-primary/45 transition-all flex flex-col"
          >
            <div className="aspect-[460/215] w-full overflow-hidden bg-muted">
              <img
                src={g.imageurl || gameKeysArt}
                alt={g.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.src !== gameKeysArt) e.currentTarget.src = gameKeysArt;
                }}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
              <div className="font-bold text-xs sm:text-sm line-clamp-2">{g.name}</div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-muted-foreground">
                <span className="rounded bg-muted px-1.5 py-0.5">{g.platform}</span>
                <span className="rounded bg-primary/10 text-primary px-1.5 py-0.5">{g.region}</span>
              </div>
            </div>
          </button>
        ))}
      </div>
      {filteredAll.length > filtered.length && (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setVisibleLimit((prev) => prev + 60)}
            className="font-bold text-xs"
          >
            عرض المزيد ({filteredAll.length - filtered.length} لعبة متبقية)
          </Button>
        </div>
      )}
    </div>
  );
}

// ======================================================
// 4. STEAM DIRECT TOP-UP PANEL
// ======================================================
function SteamTopupServicePanel({ getPriceDisplay, onOrder, submitting }: PanelProps) {
  const [ratesData, setRatesData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [steamLogin, setSteamLogin] = useState("");
  const [checking, setChecking] = useState(false);
  const [loginStatus, setLoginStatus] = useState<"idle" | "ok" | "bad" | "unverified">("idle");
  const [currency, setCurrency] = useState<"USD" | "RUB" | "UAH" | "KZT">("USD");
  const [amount, setAmount] = useState<number>(5);

  useEffect(() => {
    setLoading(true);
    getSteamTopupRatesApi()
      .then((res) => setRatesData(res))
      .catch(() => setRatesData({ ok: false, error: "تعذر الاتصال بالخادم" }))
      .finally(() => setLoading(false));
  }, []);

  const checkLogin = async () => {
    if (!steamLogin.trim()) return;
    setChecking(true);
    setLoginStatus("idle");
    try {
      const res = await checkSteamLoginApi(steamLogin.trim());
      if (res?.ok && res.can_refill) {
        setLoginStatus(res.unverified ? "unverified" : "ok");
      } else {
        setLoginStatus("bad");
      }
    } finally {
      setChecking(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل أسعار شحن ستيم...
      </div>
    );
  }
  if (!ratesData?.ok) return <EmptyApiNotice error={ratesData?.error} />;

  const rate = Number(ratesData.rates?.[currency] || 1);
  const costUsd = rate > 0 ? round3(currency === "USD" ? amount : amount / rate) : 0;
  const price = getPriceDisplay(costUsd);
  const presets = currency === "USD" ? [5, 10, 20, 50, 100] : [100, 300, 500, 1000, 2500];

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5 max-w-2xl">
      <div className="space-y-1.5">
        <label className="text-xs font-bold">اسم دخول حساب ستيم (Steam Login) *</label>
        <p className="text-[11px] text-muted-foreground">أدخل الـ Login المستخدم في تسجيل الدخول (وليس اسم العرض Nickname)</p>
        <div className="flex gap-2">
          <Input
            dir="ltr"
            value={steamLogin}
            onChange={(e) => {
              setSteamLogin(e.target.value);
              setLoginStatus("idle");
            }}
            placeholder="my_steam_login"
            className="font-mono"
          />
          <Button type="button" variant="outline" onClick={checkLogin} disabled={checking || !steamLogin.trim()}>
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "تحقق"}
          </Button>
        </div>
        {loginStatus === "ok" && (
          <p className="text-xs text-emerald-500 font-semibold">✅ الحساب صالح ومؤهل للشحن المباشر</p>
        )}
        {loginStatus === "unverified" && (
          <p className="text-xs text-amber-500">خدمة التحقق مشغولة مؤقتاً — يمكنك المتابعة وسيتم الاسترداد تلقائياً إن كان الاسم خاطئاً.</p>
        )}
        {loginStatus === "bad" && (
          <p className="text-xs text-rose-500 font-semibold">❌ تعذر قبول هذا الحساب، تأكد من كتابة Steam Login الصحيح</p>
        )}
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold">العملة</label>
        <div className="grid grid-cols-4 gap-2">
          {(["USD", "RUB", "UAH", "KZT"] as const).map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => {
                setCurrency(cur);
                setAmount(cur === "USD" ? 5 : 500);
              }}
              className={`rounded-xl border py-2 text-xs font-mono font-bold transition-all ${
                currency === cur
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold">المبلغ ({currency})</label>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setAmount(val)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-mono font-bold ${
                amount === val ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/40"
              }`}
            >
              {val} {currency}
            </button>
          ))}
        </div>
        <Input
          type="number"
          dir="ltr"
          step="any"
          min={1}
          value={amount}
          onChange={(e) => setAmount(Math.max(0.5, Number(e.target.value) || 0))}
          className="font-mono max-w-xs"
        />
      </div>

      <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
        <div>
          <div className="text-xs text-muted-foreground">التكلفة التقديرية</div>
          <div className="text-xl font-black font-mono text-primary">
            {price.primary} <span className="text-xs font-sans">{price.unit}</span>
          </div>
        </div>
        <Button
          disabled={!steamLogin.trim() || amount <= 0 || submitting}
          onClick={() =>
            onOrder(
              "steam_topup",
              { steamLogin: steamLogin.trim(), currency, amount },
              `طلب شحن محفظة Steam\nالحساب: ${steamLogin.trim()}\nالمبلغ: ${amount} ${currency}\nالسعر: ${price.primary} ${price.unit}`,
            )
          }
          className="font-bold px-6"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
          شحن المحفظة الآن
        </Button>
      </div>
    </div>
  );
}

// ======================================================
// 5. STEAM GIFTS PANEL
// ======================================================
function SteamGiftsServicePanel({ getPriceDisplay, onOrder, submitting }: PanelProps) {
  const [games, setGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedGame, setSelectedGame] = useState<any | null>(null);
  const [offers, setOffers] = useState<any[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");

  const loadGames = useCallback(async (q = "") => {
    setLoading(true);
    setError(null);
    try {
      const res = await listSteamGiftGamesApi(q, 48);
      if (res?.ok) setGames(res.games || []);
      else setError(res?.error || "تعذر تحميل كتالوج ألعاب ستيم");
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadGames(search), 300);
    return () => clearTimeout(t);
  }, [search, loadGames]);

  const openGame = async (g: any) => {
    setSelectedGame(g);
    setLoadingOffers(true);
    setOffers([]);
    try {
      const res = await getSteamGiftOffersApi(g.appid);
      if (res?.ok) setOffers(res.offers || []);
      else toast({ title: "تنبيه", description: res?.error || "تعذر تحميل النسخ" });
    } finally {
      setLoadingOffers(false);
    }
  };

  if (selectedGame) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            onClick={() => setSelectedGame(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold hover:border-primary/50"
          >
            <ArrowRight className="h-3.5 w-3.5" /> العودة لكل الألعاب
          </button>
          <div className="flex items-center gap-2.5">
            {selectedGame.imageurl && (
              <img
                src={selectedGame.imageurl}
                alt={selectedGame.name}
                className="h-10 w-20 rounded-lg object-cover ring-1 ring-border shadow-sm"
              />
            )}
            <span className="font-black text-sm sm:text-base">{selectedGame.name}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
          <label className="text-xs font-bold">رابط دعوة صديق ستيم (Steam Friend Invite Link) *</label>
          <Input
            dir="ltr"
            value={inviteUrl}
            onChange={(e) => setInviteUrl(e.target.value)}
            placeholder="https://s.team/p/xxxx-xxxx/xxxxxxxx"
            className="font-mono"
          />
        </div>

        {loadingOffers ? (
          <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل النسخ والمناطق...
          </div>
        ) : offers.length === 0 ? (
          <EmptyApiNotice error="لا توجد عروض متاحة حالياً لهذه اللعبة" />
        ) : (
          <div className="space-y-3">
            {offers.map((o) => (
              <div key={o.sub_id} className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <div className="font-bold text-sm">{o.name}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {(o.regions || []).map((r: any) => {
                    const p = getPriceDisplay(r.cost_usd, r.retail_price_egp, r.merchant_base_price_egp);
                    return (
                      <div
                        key={r.region}
                        className="rounded-xl border border-border bg-muted/40 p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold uppercase flex items-center gap-1">
                            <Globe className="h-3 w-3 text-primary" /> {r.region}
                          </span>
                          <span className="font-mono font-black text-primary">
                            {p.primary} {p.unit}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          disabled={!inviteUrl.trim() || submitting}
                          onClick={() =>
                            onOrder(
                              "steam_gift",
                              {
                                invite_url: inviteUrl.trim(),
                                sub_id: o.sub_id,
                                app_id: selectedGame.appid,
                                region: r.region,
                              },
                              `طلب هدية Steam Gift\nاللعبة: ${selectedGame.name} (${o.name})\nالمنطقة: ${r.region}\nرابط الدعوة: ${inviteUrl.trim()}\nالسعر: ${p.primary} ${p.unit}`,
                            )
                          }
                          className="w-full text-xs font-bold"
                        >
                          إرسال كهدية
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم اللعبة أو AppID..."
          className="pr-9"
        />
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري البحث في كتالوج ألعاب ستيم...
        </div>
      ) : error || games.length === 0 ? (
        <EmptyApiNotice error={error} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {games.map((g) => (
            <button
              key={g.appid}
              type="button"
              onClick={() => openGame(g)}
              className="group rounded-2xl border border-border bg-card overflow-hidden text-right hover:-translate-y-1 hover:border-primary/45 transition-all"
            >
              <div className="aspect-[460/215] w-full bg-muted overflow-hidden">
                <img
                  src={g.imageurl}
                  alt={g.name}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3">
                <div className="font-bold text-xs sm:text-sm line-clamp-1">{g.name}</div>
                <div className="text-[10px] font-mono text-muted-foreground mt-0.5">AppID: {g.appid}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ======================================================
// 6. MANUAL SERVICES PANEL
// ======================================================
function ManualServicesPanel({ getPriceDisplay, onOrder, submitting }: PanelProps) {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [offersData, setOffersData] = useState<any | null>(null);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  useEffect(() => {
    setLoading(true);
    listManualServicesApi()
      .then((res) => {
        if (res?.ok) setServices(res.items || []);
        else setError(res?.error || "تعذر تحميل الخدمات اليدوية");
      })
      .catch(() => setError("تعذر الاتصال بالخادم"))
      .finally(() => setLoading(false));
  }, []);

  const openService = async (svc: any) => {
    setSelected(svc);
    setFieldValues({});
    setLoadingOffers(true);
    setOffersData(null);
    try {
      const res = await getManualServiceOffersApi(svc.id);
      if (res?.ok) setOffersData(res);
      else toast({ title: "تنبيه", description: res?.error || "تعذر تحميل العروض" });
    } finally {
      setLoadingOffers(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل الخدمات...
      </div>
    );
  }
  if (error || services.length === 0) return <EmptyApiNotice error={error} />;

  if (selected) {
    const requiredFields: any[] = Array.isArray(offersData?.fields) ? offersData.fields : [];
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold hover:border-primary/50"
          >
            <ArrowRight className="h-3.5 w-3.5" /> العودة لكل الخدمات
          </button>
          <span className="font-black text-sm sm:text-base">{selected.name}</span>
        </div>

        {requiredFields.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {requiredFields.map((f: any) => {
              const code = String(f.code || f.name || f.id || "");
              return (
                <div key={code} className="space-y-1">
                  <label className="text-xs font-bold">{f.label || f.name || code}</label>
                  <Input
                    value={fieldValues[code] || ""}
                    onChange={(e) => setFieldValues((prev) => ({ ...prev, [code]: e.target.value }))}
                    placeholder={f.placeholder || code}
                  />
                </div>
              );
            })}
          </div>
        )}

        {loadingOffers ? (
          <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" /> جاري تحميل الباقات...
          </div>
        ) : !offersData?.items?.length ? (
          <EmptyApiNotice error="لا توجد باقات متاحة حالياً لهذه الخدمة" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {offersData.items.map((it: any) => {
              const p = getPriceDisplay(it.cost_usd, it.retail_price_egp, it.merchant_base_price_egp);
              return (
                <div
                  key={it.id}
                  className="rounded-2xl border border-border bg-card p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={offersData.imageurl || selected.imageurl || manualArt}
                      alt={it.name}
                      onError={(e) => {
                        if (e.currentTarget.src !== manualArt) e.currentTarget.src = manualArt;
                      }}
                      className="h-12 w-16 rounded-xl object-cover ring-1 ring-border shadow-sm shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{it.name}</div>
                      <div className="font-mono font-black text-sm text-primary mt-1">
                        {p.primary} <span className="text-[10px] font-sans">{p.unit}</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled={submitting}
                    onClick={() =>
                      onOrder(
                        "manual_service",
                        {
                          manual_service_id: selected.id,
                          product_id: it.id,
                          ...(Object.keys(fieldValues).length ? { fields: fieldValues } : {}),
                        },
                        `طلب خدمة خاصة\nالخدمة: ${selected.name}\nالباقة: ${it.name}\nالسعر: ${p.primary} ${p.unit}`,
                      )
                    }
                    className="font-bold text-xs shrink-0"
                  >
                    اطلب الآن
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {services.map((svc) => (
        <button
          key={svc.id}
          type="button"
          onClick={() => openService(svc)}
          className="group rounded-2xl border border-border bg-card p-3.5 text-right hover:-translate-y-1 hover:border-primary/45 transition-all flex flex-col gap-2.5"
        >
          <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted">
            <img
              src={svc.imageurl || manualArt}
              alt={svc.name}
              loading="lazy"
              onError={(e) => {
                if (e.currentTarget.src !== manualArt) e.currentTarget.src = manualArt;
              }}
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          <div className="font-bold text-xs sm:text-sm line-clamp-2">{svc.name}</div>
        </button>
      ))}
    </div>
  );
}
