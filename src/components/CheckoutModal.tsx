import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Globe,
  Loader2,
  Package,
  Share2,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { useStore, getFreshAuthToken } from "@/lib/store/useStore";
import { calcMerchantUnitPriceEgp, formatDecimals3, round3 } from "@/lib/pricing";
import { getServerLabel, normalizeRegion } from "@/lib/regions";
import { getCountryCurrencyInfo } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "../hooks/use-toast";
import { getCustomerAccountApi, getOrderStatusApi, submitOrderApi, validatePlayerApi } from "@/lib/api-client";
import { CopyButton } from "./CopyButton";
import { findCachedPlayer, saveRecentAccount } from "../lib/recent-players";
import type { CartItem } from "@/types/store";

type CheckoutStep = "form" | "processing" | "success" | "failed";

interface Props {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (packageId: string, qty: number) => void;
  onRemove: (packageId: string) => void;
  onClear: () => void;
  onOrderSuccess?: ((result: any) => void | Promise<void>) | undefined;
}

interface CompletedSnapshot {
  items: Array<{
    name: string;
    qty: number;
    diamonds: number;
    unitPriceEgp: number;
    unitPriceUsd: number;
  }>;
  totalDiamonds: number;
  totalEgp: number;
  totalUsd: number;
  gameId: string;
  region: string;
  accountRegion?: string | undefined;
  playerName: string;
  playerId: string;
  zoneId?: string | undefined;
}

export default function CheckoutModal({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemove,
  onClear,
  onOrderSuccess,
}: Props) {
  const {
    player,
    setPlayer,
    isMerchant,
    accessToken,
    merchant,
    settings,
    profile,
    customerBalanceEgp,
    setCustomerBalanceEgp,
    setAuth,
  } = useStore();
  const [step, setStep] = useState<CheckoutStep>("form");
  const [region, setRegion] = useState(player.region || "");
  const [result, setResult] = useState<any>(null);
  const [paidTotal, setPaidTotal] = useState<number>(0);
  const [summaryGameId, setSummaryGameId] = useState<string>("mlbb");
  const [summaryRegion, setSummaryRegion] = useState<string>("global");
  const [validating, setValidating] = useState(false);
  const [verifiedPlayerName, setVerifiedPlayerName] = useState<string | null>(player.name || null);
  const [verifiedAccountRegion, setVerifiedAccountRegion] = useState<string | null>(player.region || null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [completedSnapshot, setCompletedSnapshot] = useState<CompletedSnapshot | null>(null);
  const submitted = useRef(false);
  const latestRegionRef = useRef(player.region || "");
  latestRegionRef.current = player.region || "";

  useEffect(() => {
    if (open) {
      setStep("form");
      setResult(null);
      setCompletedSnapshot(null);
      setPaidTotal(0);
      setVerifiedPlayerName(player.name || null);
      setVerifiedAccountRegion(player.region || null);
      setValidationError(null);
      setValidating(false);
      const pkgServer =
        (Array.isArray(cart[0]?.package.regions) && cart[0]?.package.regions[0]) ||
        latestRegionRef.current ||
        player.region ||
        "global";
      setRegion(pkgServer.toLowerCase());
      submitted.current = false;
      if (accessToken && !isMerchant) {
        getFreshAuthToken()
          .then((tok) => (tok ? getCustomerAccountApi(tok) : null))
          .then((d) => {
            if (d?.success && typeof d.balance_egp === "number") {
              setCustomerBalanceEgp(d.balance_egp);
            }
          })
          .catch(() => {});
      }
    }
  }, [open]);

  if (!open) return null;

  const activeGameId = cart[0]?.package.gameId || "mlbb";
  const needsZone = activeGameId === "mlbb" || Boolean(cart[0]?.package.raw?.["needs_zone"]);
  const merchantMargin = Number(merchant?.margin_percent || 0);
  const egpRate = Number(settings.egp_rate || 50);

  // All merchant accounts operate in 100% Native USD
  const isUsdMerchant = isMerchant;

  const getItemUnitPrice = (item: CartItem): number => {
    if (isMerchant) {
      const customPrices = (merchant as any)?.custom_prices || {};
      const shortOfferId = item.package.offerId.includes(":") ? item.package.offerId.split(":")[1] : item.package.offerId;
      const entry = customPrices[item.package.offerId] ?? customPrices[item.package.id] ?? (shortOfferId ? customPrices[shortOfferId] : undefined);
      const customUsd =
        typeof entry === "object" && entry !== null && typeof entry.price_usd === "number"
          ? entry.price_usd
          : typeof entry === "number" && entry > 0
            ? entry
            : null;
      if (typeof customUsd === "number" && customUsd > 0) return round3(customUsd * egpRate);
      const base = item.package.merchantBasePriceEgp ?? item.package.retailPriceEgp;
      return calcMerchantUnitPriceEgp(base, merchantMargin, item.package.costUsd, egpRate);
    }
    return item.package.retailPriceEgp;
  };

  const getItemUnitPriceUsd = (item: CartItem): number => {
    const customPrices = (merchant as any)?.custom_prices || {};
    const shortOfferId = item.package.offerId.includes(":") ? item.package.offerId.split(":")[1] : item.package.offerId;
    const entry = customPrices[item.package.offerId] ?? customPrices[item.package.id] ?? (shortOfferId ? customPrices[shortOfferId] : undefined);
    const customUsd =
      typeof entry === "object" && entry !== null && typeof entry.price_usd === "number"
        ? entry.price_usd
        : typeof entry === "number" && entry > 0
          ? entry
          : null;
    if (typeof customUsd === "number" && customUsd > 0) return round3(customUsd);
    if (typeof item.package.costUsd === "number" && item.package.costUsd > 0) {
      return round3(item.package.costUsd * (1 + merchantMargin / 100));
    }
    const unitEgp = getItemUnitPrice(item);
    return round3(unitEgp / egpRate);
  };

  const totalEgp = round3(cart.reduce((sum, item) => sum + item.qty * getItemUnitPrice(item), 0));
  const totalUsd = round3(cart.reduce((sum, item) => sum + item.qty * getItemUnitPriceUsd(item), 0));
  const total = totalEgp;

  const handleValidatePlayer = async () => {
    const rawId = (player.id || "").trim();
    const rawZone = (player.zoneId || "").trim();
    if (!rawId) {
      toast({ title: "معرف اللاعب مطلوب", description: "يرجى كتابة الـ Player ID أولاً لفحصه" });
      return;
    }
    if (needsZone && !rawZone) {
      toast({ title: "رقم السيرفر مطلوب", description: "يرجى كتابة معرف السيرفر (Zone ID) لفحص الحساب" });
      return;
    }

    // Instant local cache check (0ms response)
    const cached = findCachedPlayer(activeGameId, rawId, rawZone);
    if (cached && cached.name) {
      const pkgHasFixedRegion = Boolean(Array.isArray(cart[0]?.package.regions) && cart[0]?.package.regions[0]);
      setVerifiedPlayerName(cached.name);
      setVerifiedAccountRegion(cached.region || region || "global");
      setPlayer({ ...player, name: cached.name, region: cached.region || region || "global" });
      if (cached.region && !pkgHasFixedRegion) setRegion(cached.region);
      toast({
        title: "تم التحقق الفوري (ذاكرة سريعة) ⚡",
        description: `اسم اللاعب: ${cached.name}`,
      });
      return;
    }

    setValidating(true);
    setValidationError(null);
    try {
      const categoryId = cart[0]?.package.fazerCategoryId;
      const res = await validatePlayerApi(
        rawId,
        rawZone,
        activeGameId,
        region || undefined,
        categoryId,
      );

      if (res.valid) {
        const username = res.username || "لاعب معتمد";
        const accRegion = res.accountRegion || (res as any).region || region || "global";
        const pkgHasFixedRegion = Boolean(Array.isArray(cart[0]?.package.regions) && cart[0]?.package.regions[0]);
        setVerifiedPlayerName(username);
        setVerifiedAccountRegion(accRegion);
        setPlayer({ ...player, name: username, region: accRegion });
        if (res.accountRegion && !pkgHasFixedRegion) {
          setRegion(res.accountRegion);
        }
        saveRecentAccount({
          id: rawId,
          zoneId: rawZone,
          name: username,
          region: accRegion,
          gameId: activeGameId,
        });
        toast({
          title: "تم التحقق من الحساب بنجاح ✅",
          description: `اسم اللاعب: ${username} • سيرفر: ${getServerLabel(accRegion, activeGameId)}`,
        });
      } else {
        setVerifiedPlayerName(null);
        setVerifiedAccountRegion(null);
        setValidationError(res.error || "تعذر التحقق من صحة المعرف، يرجى مراجعة الـ ID والسيرفر.");
        toast({
          title: "تعذر التحقق من الحساب ❌",
          description: res.error || "تأكد من كتابة الـ ID والسيرفر بشكل صحيح",
          variant: "destructive",
        });
      }
    } catch (e: any) {
      setVerifiedPlayerName(null);
      setValidationError(e?.message || "حدث خطأ أثناء فحص بيانات الحساب");
    } finally {
      setValidating(false);
    }
  };

  const submit = async () => {
    if (submitted.current) return;
    if (!player.id.trim()) {
      toast({ title: "بيانات ناقصة", description: "يرجى إدخال معرف اللاعب أولاً" });
      return;
    }
    if (needsZone && !(player.zoneId || "").trim()) {
      toast({ title: "بيانات ناقصة", description: "يرجى إدخال رقم السيرفر (Zone ID)" });
      return;
    }
    if (!cart.length) {
      toast({ title: "السلة فارغة", description: "اختر باقة واحدة على الأقل" });
      return;
    }

    submitted.current = true;
    const currentTotal = totalEgp;
    const currentGame = activeGameId;
    const currentRegion = region.trim() || "global";
    setPaidTotal(currentTotal);
    setSummaryGameId(currentGame);
    setSummaryRegion(currentRegion);
    setStep("processing");

    // Take complete snapshot of cart and order info before clearing cart
    const snapshotItems = cart.map((c) => {
      const uEgp = getItemUnitPrice(c);
      const uUsd = getItemUnitPriceUsd(c);
      const dia = (Number(c.package.diamonds || 0) + Number(c.package.bonusDiamonds || 0)) * c.qty;
      return {
        name: c.package.name,
        qty: c.qty,
        diamonds: dia,
        unitPriceEgp: uEgp,
        unitPriceUsd: uUsd,
      };
    });
    const snapshotTotalDiamonds = snapshotItems.reduce((s, it) => s + it.diamonds, 0);

    const snapshotData: CompletedSnapshot = {
      items: snapshotItems,
      totalDiamonds: snapshotTotalDiamonds,
      totalEgp: currentTotal,
      totalUsd,
      gameId: currentGame,
      region: currentRegion,
      accountRegion: verifiedAccountRegion || player.region || currentRegion || "global",
      playerName: verifiedPlayerName || player.name || player.id.trim(),
      playerId: player.id.trim(),
      zoneId: (player.zoneId || "").trim() || undefined,
    };
    setCompletedSnapshot(snapshotData);

    // Save recent account immediately for fast, seamless re-use
    saveRecentAccount({
      id: player.id.trim(),
      zoneId: player.zoneId?.trim(),
      name: verifiedPlayerName || player.name || player.id.trim(),
      region: currentRegion,
      gameId: currentGame,
    });

    const clientOrderId = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    try {
      let effectiveToken = accessToken;
      if (isMerchant || accessToken) {
        try {
          const fresh = await getFreshAuthToken();
          if (fresh) {
            effectiveToken = fresh;
          }
        } catch {}
      }

      const body = {
        clientOrderId,
        playerId: player.id.trim(),
        zoneId: (player.zoneId || "").trim(),
        playerName: verifiedPlayerName || player.name || undefined,
        accountRegion: currentRegion,
        gameId: currentGame,
        region: currentRegion,
        items: cart.map((c) => ({ offerId: c.package.offerId, qty: c.qty })),
        asMerchant: isMerchant,
        payWithWallet: !isMerchant && Boolean(effectiveToken),
      };

      let res: any;
      try {
        res = await submitOrderApi(body, effectiveToken);
      } catch (fetchErr: any) {
        // If network error occurred, immediately query status endpoint without delay
        try {
          const statusCheck = await getOrderStatusApi(clientOrderId, effectiveToken);
          if (statusCheck?.found) {
            res = {
              success: statusCheck.status === "success" || statusCheck.status === "processing",
              order_ref: statusCheck.order_ref,
              status: statusCheck.status,
              total_egp: statusCheck.total_egp,
              game_id: statusCheck.game_id,
              player_name: verifiedPlayerName || player.id.trim(),
              error: statusCheck.error_message,
              message:
                statusCheck.status === "success"
                  ? "تم تنفيذ الشحن بنجاح وتسليم الباقة في اللعبة. 🎉"
                  : "تم استلام الطلب وهو قيد المعالجة بالسيرفر حالياً ⏳",
            };
          } else {
            throw fetchErr;
          }
        } catch {
          throw fetchErr;
        }
      }

      setResult(res);

      if (typeof res?.total_egp === "number" && res.total_egp > 0) {
        setPaidTotal(res.total_egp);
      }
      if (typeof res?.balance_egp === "number" && effectiveToken && merchant) {
        setAuth(effectiveToken, profile, { ...merchant, balance_egp: res.balance_egp });
      }
      if (typeof res?.customer_balance_egp === "number") {
        setCustomerBalanceEgp(res.customer_balance_egp);
      }

      if (res?.success) {
        setStep("success");
        toast({
          title: "تم الدفع وتأكيد الشحن بنجاح! ⚡",
          description: `رقم الطلب: ${res.order_ref || clientOrderId}`,
        });
        onClear();
        if (onOrderSuccess) {
          await onOrderSuccess(res);
        }
      } else {
        setStep("failed");
        if (onOrderSuccess) {
          await onOrderSuccess(res);
        }
      }
    } catch (e: any) {
      const isFetchErr = String(e?.message || "").toLowerCase().includes("fetch");
      const friendlyMsg = isFetchErr
        ? "تعذر التأكد من حالة الطلب بسبب انقطاع مؤقت في الشبكة. يرجى مراجعة سجل الطلبات قبل إعادة المحاولة."
        : e?.message || "حدث خطأ غير متوقع أثناء معالجة الشحن";
      setResult({ error: friendlyMsg, isNetworkTimeout: isFetchErr });
      setStep("failed");
    } finally {
      submitted.current = false;
    }
  };

  const outlineBtn = "border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white";
  const primaryBtn = isMerchant
    ? "bg-purple-600 hover:bg-purple-500 text-white"
    : "bg-rose-600 hover:bg-rose-500 text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={step !== "processing" ? onClose : undefined}
      />
      <div className="relative w-full sm:max-w-xl bg-card border border-slate-700/80 text-slate-100 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={step === "processing"}
          aria-label="إغلاق"
          className="absolute top-3 end-3 sm:top-4 sm:end-4 h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-50 z-20"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Clean Header */}
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-800">
          <Zap className="w-5 h-5 text-amber-400" />
          <h3 className="font-extrabold text-base sm:text-lg text-foreground">تأكيد الشحن الفوري</h3>
          <span className="text-[10px] rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-cyan-300 font-mono uppercase">
            {activeGameId}
          </span>
        </div>

        {/* Form View (Direct Fast Checkout) */}
        {step === "form" && (
          <div className="space-y-4 pt-1">
            {/* Player ID & Server ID inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs sm:text-sm text-slate-300 font-medium">معرف اللاعب (Player ID) *</label>
                <Input
                  value={player.id}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    // Auto-split if user pasted ID + Zone together (e.g. "12345678 (1234)" or "12345678 1234")
                    const mlbbMatch = rawVal.match(/^(\d{6,11})[\s\(\[\{]+(\d{4,5})[\)\]\}]*$/);
                    if (mlbbMatch && needsZone) {
                      const newId = mlbbMatch[1]!;
                      const newZone = mlbbMatch[2]!;
                      const cached = findCachedPlayer(activeGameId, newId, newZone);
                      setPlayer({ ...player, id: newId, zoneId: newZone, name: cached?.name });
                      if (cached?.name) setVerifiedPlayerName(cached.name);
                      else setVerifiedPlayerName(null);
                      setValidationError(null);
                      return;
                    }
                    const newId = rawVal.replace(/\D/g, "");
                    const cached = findCachedPlayer(activeGameId, newId, player.zoneId);
                    setPlayer({ ...player, id: newId, name: cached?.name });
                    if (cached?.name) {
                      setVerifiedPlayerName(cached.name);
                    } else {
                      setVerifiedPlayerName(null);
                    }
                    setValidationError(null);
                  }}
                  placeholder="مثال: 12345678"
                  className="mt-1 bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 font-mono"
                />
              </div>

              {needsZone ? (
                <div>
                  <label className="text-xs sm:text-sm text-slate-300 font-medium">معرف السيرفر (Zone ID) *</label>
                  <Input
                    value={player.zoneId || ""}
                    onChange={(e) => {
                      const newZone = e.target.value.replace(/\D/g, "").slice(0, 5);
                      const cached = findCachedPlayer(activeGameId, player.id, newZone);
                      setPlayer({ ...player, zoneId: newZone, name: cached?.name });
                      if (cached?.name) {
                        setVerifiedPlayerName(cached.name);
                      } else {
                        setVerifiedPlayerName(null);
                      }
                      setValidationError(null);
                    }}
                    placeholder="مثال: 2024"
                    maxLength={5}
                    className="mt-1 bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 font-mono"
                  />
                </div>
              ) : null}
            </div>

            {/* Check/Verify Player Info Button */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <Button
                type="button"
                variant="outline"
                disabled={validating || !player.id.trim() || (needsZone && !(player.zoneId || "").trim())}
                onClick={handleValidatePlayer}
                className="w-full sm:w-auto h-9 px-4 text-xs font-bold gap-2 border-primary/40 bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-all disabled:opacity-40 rounded-xl"
              >
                {validating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري التحقق من السيرفر...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>التحقق من بيانات اللاعب</span>
                  </>
                )}
              </Button>
            </div>

            {/* Verified Player strip */}
            {verifiedPlayerName && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs animate-in fade-in slide-in-from-top-1 duration-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-emerald-700 font-semibold shrink-0">الحساب:</span>
                  <span className="font-extrabold text-foreground truncate">{verifiedPlayerName}</span>
                  <span className="text-muted-foreground shrink-0">·</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground font-semibold shrink-0">
                    <Globe className="w-3.5 h-3.5" />
                    {getServerLabel(verifiedAccountRegion || player.region || region || "global", activeGameId)}
                  </span>
                  <UserCheck className="w-4 h-4 text-emerald-600 ms-auto shrink-0" />
                </div>
                {(() => {
                  const accNorm = normalizeRegion(verifiedAccountRegion || "");
                  const pkgNorm = normalizeRegion(region || "");
                  if (!accNorm || !pkgNorm || pkgNorm === "all" || accNorm === pkgNorm) return null;
                  return (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        تنبيه: منطقة حسابك (<strong>{getServerLabel(accNorm, activeGameId)}</strong>) تختلف عن منطقة الباقة المختارة (<strong>{getServerLabel(pkgNorm, activeGameId)}</strong>). كل منطقة مخصصة لحساباتها فقط.
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Validation Error Message */}
            {validationError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-2.5 flex items-center gap-2 text-xs text-rose-300 animate-in fade-in duration-200">
                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="flex-1">{validationError}</span>
              </div>
            )}

            {/* Selected Server Badge */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/80 text-xs text-slate-300">
              <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                <span>سيرفر الشحن المحدد للباقة:</span>
              </span>
              <span className="font-bold text-purple-300 bg-purple-950/70 border border-purple-500/30 px-2.5 py-0.5 rounded-md text-[11px]">
                {getServerLabel(region || "global", activeGameId)}
              </span>
            </div>

            {/* Cart Items Summary */}
            <div className="border border-slate-700 rounded-xl p-3 space-y-2 bg-slate-900/50">
              <div className="font-semibold flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-cyan-400" /> السلة ({cart.length})
                </span>
                {isMerchant && (
                  <span className="text-[11px] rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5">
                    أسعار التاجر المعتمدة
                  </span>
                )}
              </div>
              {cart.length === 0 && <p className="text-sm text-slate-400">السلة فارغة. اختر باقات من القائمة.</p>}
              {cart.map((it) => {
                const unitEgp = getItemUnitPrice(it);
                const unitUsd = getItemUnitPriceUsd(it);
                const pkgServer = (Array.isArray(it.package.regions) && it.package.regions[0]) || "global";
                return (
                  <div
                    key={it.package.id}
                    className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-slate-800/80 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">{it.package.name}</div>
                      <div className="text-slate-400 text-xs flex items-center gap-1.5 flex-wrap">
                        {isUsdMerchant ? (
                          <span>${formatDecimals3(unitUsd)} USD × {it.qty}</span>
                        ) : (
                          <span>{unitEgp} ج.م × {it.qty}</span>
                        )}
                        <span className="text-slate-600">•</span>
                        <span className="text-cyan-300 font-mono text-[10px] uppercase font-bold">
                          سيرفر {pkgServer.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className={`${outlineBtn} h-8 w-8 p-0`}
                        onClick={() => onUpdateQty(it.package.id, Math.max(1, it.qty - 1))}
                      >
                        -
                      </Button>
                      <span className="w-6 text-center font-semibold">{it.qty}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className={`${outlineBtn} h-8 w-8 p-0`}
                        onClick={() => onUpdateQty(it.package.id, it.qty + 1)}
                      >
                        +
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0 border-rose-800 bg-rose-950/40 text-rose-300 hover:bg-rose-900/60 hover:text-white"
                        onClick={() => onRemove(it.package.id)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
              <div className="flex justify-between items-center pt-2 border-t border-slate-700 font-bold">
                <span>الإجمالي</span>
                <div className="text-left font-mono">
                  {isUsdMerchant ? (
                    <div>
                      <span className="text-purple-300 font-bold text-base sm:text-lg">${formatDecimals3(totalUsd)} USD</span>
                      <span className="text-slate-400 text-xs block font-normal">({formatDecimals3(totalEgp)} ج.م)</span>
                    </div>
                  ) : (
                    <span className="text-rose-400 font-bold text-base sm:text-lg">{formatDecimals3(totalEgp)} ج.م</span>
                  )}
                </div>
              </div>
            </div>

            {/* Merchant / Customer Wallet Information Notice */}
            {!isMerchant ? (
              accessToken ? (
                customerBalanceEgp >= totalEgp ? (
                  <div className="flex gap-2 text-xs text-primary bg-primary/10 border border-primary/30 p-3 rounded-xl">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                    <span>
                      سيتم خصم <b>{formatDecimals3(totalEgp)} ج.م</b> من رصيد محفظتك (الرصيد المتاح:{" "}
                      <b className="font-mono">{customerBalanceEgp.toFixed(2)} ج.م</b>) وتنفيذ الشحن فوراً مع استرداد
                      تلقائي في حال تعذر التنفيذ.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2 text-xs text-primary bg-primary/10 border border-primary/35 p-3 rounded-xl">
                    <div className="flex gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        رصيدك الحالي (<b className="font-mono">{customerBalanceEgp.toFixed(2)} ج.م</b>) غير كافٍ لإتمام
                        الطلب (<b className="font-mono">{formatDecimals3(totalEgp)} ج.م</b>).
                      </span>
                    </div>
                    <a
                      href="/account"
                      className="inline-flex items-center justify-center w-full rounded-lg bg-primary text-primary-foreground py-2 font-bold hover:bg-primary/90 transition-colors"
                    >
                      شحن رصيد المحفظة الآن (فودافون كاش / إنستا باي / بينانس)
                    </a>
                  </div>
                )
              ) : (
                <div className="space-y-2 text-xs text-foreground bg-primary/10 border border-primary/30 p-3 rounded-xl">
                  <div className="flex gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                    <span>
                      سجّل الدخول أو أنشئ حساباً جديداً واشحن رصيدك (فودافون كاش / إنستا باي / بينانس) للدفع الفوري
                      ومتابعة طلباتك.
                    </span>
                  </div>
                  <a
                    href="/account"
                    className="inline-flex items-center justify-center w-full rounded-lg bg-primary text-primary-foreground py-2 font-bold hover:bg-primary/90 transition-colors"
                  >
                    تسجيل الدخول / إنشاء حساب وإضافة رصيد
                  </a>
                </div>
              )
            ) : (
              <div className="flex gap-2 text-xs text-primary bg-primary/10 border border-primary/30 p-3 rounded-xl">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                <span>
                  كتاجر: سيتم خصم <b>${formatDecimals3(totalUsd)} USD</b> من محفظتك ذرياً مع استرداد تلقائي فوري إذا تعذر التنفيذ.
                </span>
              </div>
            )}

            {/* Direct Instant Action Button */}
            <Button
              className={`w-full h-11 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 ${primaryBtn}`}
              onClick={submit}
              disabled={
                !cart.length ||
                !player.id.trim() ||
                (needsZone && !(player.zoneId || "").trim()) ||
                (!isMerchant && (!accessToken || customerBalanceEgp < totalEgp))
              }
            >
              <Zap className="w-4 h-4" />
              <span>دفع وتأكيد الشحن الفوري</span>
            </Button>
          </div>
        )}

        {/* Processing State (Fast & Direct Loading) */}
        {step === "processing" && (
          <div className="py-10 sm:py-12 text-center space-y-4">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
              <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
              <Zap className="w-6 h-6 text-primary animate-pulse" />
            </div>
            <div>
              <h4 className="text-lg sm:text-xl font-extrabold text-foreground">جاري تنفيذ عملية الشحن...</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                يتم الاتصال بسيرفر اللعبة وتأكيد الطلب وتسليم الباقة مباشرة.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-primary/20 text-secondary-foreground text-xs font-semibold animate-pulse">
              <span>يرجى الانتظار لحظات...</span>
            </div>
          </div>
        )}

        {/* Success / Result State (Invoice / Receipt) */}
        {step === "success" && (
          <div className="py-5 text-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="meto-success-burst relative mx-auto h-28 w-28" aria-hidden>
              <span className="absolute inset-3 rounded-full bg-emerald-500/15" />
              <span className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 meto-success-pop">
                <CheckCircle2 className="h-9 w-9" strokeWidth={2.5} />
              </span>
              {[
                "top-1 left-1/2 h-2.5 w-2.5",
                "top-6 right-0 h-3 w-3",
                "bottom-4 right-1 h-2 w-2",
                "bottom-0 left-1/3 h-2.5 w-2.5",
                "bottom-6 left-0 h-3 w-3",
                "top-5 left-2 h-2 w-2",
              ].map((pos, i) => (
                <span
                  key={pos}
                  className={`absolute rounded-full bg-emerald-400/70 meto-success-dot ${pos}`}
                  style={{ animationDelay: `${120 + i * 60}ms` }}
                />
              ))}
            </div>

            <div>
              <div className="font-black text-xl sm:text-2xl text-foreground">تم الدفع وتأكيد الشحن بنجاح</div>
              <div className="text-xs sm:text-sm mt-1 leading-relaxed text-muted-foreground max-w-md mx-auto">
                {result?.message || "تم تسجيل وتأكيد الطلب بنجاح وتسليم الباقة إلى حساب اللاعب في اللعبة."}
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Clock className="w-3.5 h-3.5" />
                {new Date().toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" })}
              </div>
            </div>

            {/* Receipt Summary Card */}
            <div className="rounded-2xl border border-border bg-muted/50 p-4 text-xs text-right space-y-2.5 font-sans">
              <div className="text-sm font-extrabold text-primary pb-1">التفاصيل</div>
              {result?.order_ref && (
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-slate-400">رقم الطلب:</span>
                  <div className="flex items-center gap-1.5 font-mono text-cyan-300 font-bold">
                    <span>{result.order_ref}</span>
                    <CopyButton text={result.order_ref} />
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                <span className="text-slate-400">حالة الشحن:</span>
                <span className="font-semibold text-xs px-2.5 py-0.5 rounded-full border bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                  {result?.status === "success" ? "تم الشحن والتسليم بنجاح ✅" : "تم الدفع وتأكيد الطلب ⚡"}
                </span>
              </div>
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                <span className="text-slate-400">حساب اللاعب:</span>
                <div className="flex items-center gap-1.5 font-mono text-foreground flex-wrap justify-end">
                  <span>
                    {completedSnapshot?.playerName || verifiedPlayerName || player.name
                      ? `${completedSnapshot?.playerName || verifiedPlayerName || player.name} (${completedSnapshot?.playerId || player.id})`
                      : (completedSnapshot?.playerId || player.id)}
                  </span>
                  {(completedSnapshot?.zoneId || player.zoneId) && (
                    <span className="text-slate-400">({completedSnapshot?.zoneId || player.zoneId})</span>
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/30 text-cyan-300 text-[10px] font-sans font-bold flex items-center gap-1">
                    <Globe className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span>{getServerLabel(completedSnapshot?.accountRegion || verifiedAccountRegion || player.region || result?.account_region || region || "global", completedSnapshot?.gameId || activeGameId)}</span>
                  </span>
                  <CopyButton text={completedSnapshot?.playerId || player.id} />
                </div>
              </div>

              {/* Package and Diamonds Details */}
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                <span className="text-slate-400">الباقة المشحونة:</span>
                <div className="text-right">
                  <div className="font-semibold text-purple-300">
                    {completedSnapshot?.items?.map((c) => `${c.qty > 1 ? `${c.qty}x ` : ""}${c.name}`).join(" + ") ||
                      cart.map((c) => `${c.qty > 1 ? `${c.qty}x ` : ""}${c.package.name}`).join(" + ") ||
                      "باقة شحن"}
                  </div>
                  {((completedSnapshot?.totalDiamonds ?? 0) > 0 ||
                    cart.some((c) => Number(c.package.diamonds) > 0)) && (
                    <div className="text-emerald-400 font-mono text-[11px] font-bold">
                      💎{" "}
                      {completedSnapshot?.totalDiamonds ??
                        cart.reduce(
                          (s, c) => s + (Number(c.package.diamonds || 0) + Number(c.package.bonusDiamonds || 0)) * c.qty,
                          0,
                        )}{" "}
                      جوهرة
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                <span className="text-slate-400">اللعبة والمنطقة:</span>
                <span className="font-semibold text-slate-200">
                  {(completedSnapshot?.gameId || result?.game_id || summaryGameId || activeGameId).toUpperCase()} •{" "}
                  {completedSnapshot?.region || result?.region || summaryRegion || region || "Global"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-400">المبلغ الإجمالي المدفوع:</span>
                <span className="font-bold text-base text-rose-400 font-mono">
                  {isUsdMerchant ? (
                    <>
                      ${formatDecimals3(completedSnapshot?.totalUsd ?? totalUsd)} USD{" "}
                      <span className="text-xs font-normal text-slate-400">
                        (
                        {formatDecimals3(
                          completedSnapshot?.totalEgp ??
                            (typeof result?.total_egp === "number" && result.total_egp > 0
                              ? result.total_egp
                              : paidTotal || totalEgp),
                        )}{" "}
                        ج.م)
                      </span>
                    </>
                  ) : (
                    <>
                      {formatDecimals3(
                        completedSnapshot?.totalEgp ??
                          (typeof result?.total_egp === "number" && result.total_egp > 0
                            ? result.total_egp
                            : paidTotal || totalEgp),
                      )}{" "}
                      ج.م
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              {isMerchant && (
                <Button
                  type="button"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold h-11 flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 rounded-xl transition-all"
                  onClick={() => {
                    onClose();
                    if (typeof window !== "undefined") {
                      if (window.location.pathname.includes("/merchant")) {
                        const board = document.getElementById("merchant-orders-board");
                        if (board) {
                          board.scrollIntoView({ behavior: "smooth" });
                        }
                      } else {
                        window.location.href = "/merchant#merchant-orders-board";
                      }
                    }
                  }}
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>الانتقال إلى لوحة الطلبات</span>
                </Button>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  type="button"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-10 flex items-center justify-center gap-2 rounded-xl"
                  onClick={() => {
                    const finalPaidEgp = formatDecimals3(
                      completedSnapshot?.totalEgp ??
                        (typeof result?.total_egp === "number" && result.total_egp > 0
                          ? result.total_egp
                          : paidTotal || totalEgp),
                    );
                    const finalPaidStr = isUsdMerchant
                      ? `$${formatDecimals3(completedSnapshot?.totalUsd ?? totalUsd)} USD (${finalPaidEgp} ج.م)`
                      : `${finalPaidEgp} ج.م`;
                    const finalGame = (
                      completedSnapshot?.gameId ||
                      result?.game_id ||
                      summaryGameId ||
                      activeGameId
                    ).toUpperCase();
                    const statusText =
                      result?.status === "success"
                        ? "تم الشحن بنجاح ✅"
                        : "تم الدفع وتأكيد الطلب ⚡";
                    const totalDia = completedSnapshot?.totalDiamonds ?? 0;
                    const pkgSummary =
                      completedSnapshot?.items?.map((c) => `${c.qty > 1 ? `${c.qty}x ` : ""}${c.name}`).join(" + ") ||
                      "باقة شحن";
                    const pkgWithDia = totalDia > 0 ? `${pkgSummary} (${totalDia} جوهرة 💎)` : pkgSummary;
                    const receiptRegion = getServerLabel(
                      completedSnapshot?.accountRegion || verifiedAccountRegion || player.region || result?.account_region || region || "global",
                      finalGame.toLowerCase(),
                    );
                    const receiptPlayer =
                      completedSnapshot?.playerName || (verifiedPlayerName || player.name)
                        ? `${completedSnapshot?.playerName || verifiedPlayerName || player.name} (${completedSnapshot?.playerId || player.id}) [${receiptRegion}]`
                        : `${completedSnapshot?.playerId || player.id} [${receiptRegion}]`;
                    const receiptText = `🧾 إيصال شحن METO STORE\nرقم الطلب: ${result?.order_ref || "—"}\nاللاعب: ${receiptPlayer}\nاللعبة: ${finalGame}\nالباقة المشحونة: ${pkgWithDia}\nالإجمالي: ${finalPaidStr}\nالحالة: ${statusText}\nhttps://meto-three.vercel.app`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(receiptText)}`, "_blank");
                  }}
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة الإيصال عبر واتساب</span>
                </Button>

                <Button
                  type="button"
                  className={`sm:w-28 rounded-xl ${outlineBtn}`}
                  onClick={() => {
                    setStep("form");
                    setResult(null);
                    setCompletedSnapshot(null);
                    onClose();
                  }}
                >
                  إغلاق
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Failed State */}
        {step === "failed" && (
          <div className="py-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto border bg-rose-500/20 border-rose-500/40 text-rose-400">
              <XCircle className="w-8 h-8" />
            </div>
            <div>
              <div className="font-extrabold text-xl text-foreground">تعذر تنفيذ الشحن ❌</div>
              <div className="text-xs sm:text-sm text-rose-300 mt-1 max-w-md mx-auto">
                {result?.error || result?.message || "حدث خطأ أثناء معالجة الشحن، يرجى التحقق من صحة المعرف والسيرفر."}
              </div>
            </div>
            {isMerchant && !result?.isNetworkTimeout && (
              <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3 text-xs text-emerald-300 max-w-md mx-auto">
                ✓ لم يتم خصم أي رصيد من محفظتك / تم الاسترداد التلقائي الفوري بالكامل.
              </div>
            )}
            {isMerchant && result?.isNetworkTimeout && (
              <div className="bg-amber-950/40 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-300 max-w-md mx-auto">
                ⚠️ يرجى التحقق من سجل طلباتك ورصيد المحفظة قبل تكرار المحاولة لتجنب الشحن المزدوج.
              </div>
            )}
            <div className="flex gap-2 max-w-sm mx-auto pt-2">
              <Button className={`flex-1 ${outlineBtn}`} onClick={onClose}>
                إغلاق
              </Button>
              <Button className={`flex-1 font-bold ${primaryBtn}`} onClick={() => setStep("form")}>
                تعديل البيانات وإعادة المحاولة
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
