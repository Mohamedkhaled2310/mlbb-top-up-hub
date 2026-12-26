import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Check,
  CheckCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  DollarSign,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Gift,
  History,
  Landmark,
  Layers,
  Lock,
  LogOut,
  Package,
  Pencil,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { CopyButton } from "../components/CopyButton";
import { FinancePanel } from "../components/admin/finance/FinancePanel";
import { StarlightOrdersPanel } from "../components/admin/StarlightOrdersPanel";
import { FazerGamesExplorerModal } from "../components/admin/FazerGamesExplorerModal";
import { DepositRequestsPanel } from "../components/admin/DepositRequestsPanel";
import { AdminPagination, usePagination } from "../components/admin/AdminPagination";
import { getFreshAuthToken, loadStoredAuth, supabase, useStore } from "../lib/store/useStore";
import {
  adminCancelAndRefundOrderApi,
  adminCreateMerchantApi,
  adminCreditMerchantApi,
  adminDeleteMerchantApi,
  adminGetMerchantDetailsApi,
  adminListMerchantsApi,
  adminListOrdersApi,
  adminListFinanceAccountsApi,
  adminSetMarginApi,
  adminSetMerchantBalanceApi,
  adminSetMerchantPackagePriceApi,
  adminResetMerchantCustomPricesApi,
  adminSetMerchantRegionApi,
  adminSyncBinanceRateApi,
  adminSyncFazerApi,
  adminSyncOrderWithFazerApi,
  adminToggleMerchantApi,
  adminUpdateEgpRateApi,
  adminUpdatePackagePriceApi,
  checkSystemStatusApi,
  getStoreApi,
  loginWithPasswordApi,
  refreshSessionApi,
} from "../lib/api-client";
import { MERCHANT_COUNTRIES, getCountryCurrencyInfo } from "../lib/currency";
import { calcMerchantBasePriceEgp, calcRetailPriceEgp, formatDecimals3, round3 } from "../lib/pricing";
import { getExplicitServerRegion, getGameServers, getServerLabel, matchPackageSearch } from "../lib/regions";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { toast } from "../hooks/use-toast";

export const Route = createFileRoute("/admin")({ component: AdminPage });

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "Meto#";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)] || "7";
  }
  return out;
}

const DARK_INPUT =
  "bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus-visible:border-amber-400";

function formatOrderDate(dateStr: string): string {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    return d.toLocaleString("ar-EG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return dateStr;
  }
}

function getOrderGameInfo(gameId: string): { name: string; color: string } {
  const g = (gameId || "").toLowerCase();
  if (g.includes("mlbb") || g.includes("mobile_legends")) {
    return { name: "Mobile Legends", color: "text-blue-400 bg-blue-500/10 border-blue-500/30" };
  }
  if (g.includes("pubg")) {
    return { name: "PUBG Mobile", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" };
  }
  if (g.includes("free_fire") || g.includes("freefire")) {
    return { name: "Free Fire", color: "text-orange-400 bg-orange-500/10 border-orange-500/30" };
  }
  if (g.includes("hok") || g.includes("honor")) {
    return { name: "Honor of Kings", color: "text-purple-400 bg-purple-500/10 border-purple-500/30" };
  }
  return { name: (gameId || "GAME").toUpperCase(), color: "text-slate-300 bg-slate-800 border-slate-700" };
}

function AdminPage() {
  const store = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [status, setStatus] = useState<any>(null);
  const [lastBalanceCheck, setLastBalanceCheck] = useState<string>("");
  const [syncing, setSyncing] = useState(false);
  const [fazerExplorerOpen, setFazerExplorerOpen] = useState(false);
  const [egpRate, setEgpRate] = useState<number>(store.settings.egp_rate || 50);
  const [rateMode, setRateMode] = useState<"manual" | "binance_auto">(store.settings.egp_rate_mode || "manual");
  const [syncingBinance, setSyncingBinance] = useState(false);

  const [merchants, setMerchants] = useState<any[]>([]);
  const [mPage, setMPage] = useState(1);
  const [mTotalPages, setMTotalPages] = useState(1);
  const [mQuery, setMQuery] = useState("");
  const [orders, setOrders] = useState<any[]>([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("all");
  const [orderGameFilter, setOrderGameFilter] = useState<string>("all");
  const [orderTypeFilter, setOrderTypeFilter] = useState<string>("all");
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<any | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);
  const [refundingOrderId, setRefundingOrderId] = useState<string | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [pkgGameFilter, setPkgGameFilter] = useState<string>("all");
  const [pkgSearch, setPkgSearch] = useState<string>("");
  const [editingPkg, setEditingPkg] = useState<any | null>(null);
  const [editCostUsd, setEditCostUsd] = useState<string>("");
  const [editPkgName, setEditPkgName] = useState<string>("");
  const [savingPkg, setSavingPkg] = useState(false);

  const [editingMerchantPkg, setEditingMerchantPkg] = useState<any | null>(null);
  const [customPriceInput, setCustomPriceInput] = useState<string>("");
  const [savingMerchantPkg, setSavingMerchantPkg] = useState(false);
  const [resettingCustomPrices, setResettingCustomPrices] = useState(false);

  const [credit, setCredit] = useState<{ id: string; amount: string; note: string } | null>(null);
  // Treasury account that received the merchant's money (remembered between credits)
  const [creditAccountId, setCreditAccountId] = useState("");
  const [financeAccounts, setFinanceAccounts] = useState<{ id: string; name: string; is_active: boolean }[]>([]);
  const creditOpen = !!credit;
  useEffect(() => {
    if (!creditOpen) return;
    void (async () => {
      const tok = await getFreshAuthToken();
      if (!tok) return;
      const res = await adminListFinanceAccountsApi(tok);
      if (Array.isArray(res?.accounts)) setFinanceAccounts(res.accounts.filter((a: any) => a.is_active));
    })();
  }, [creditOpen]);
  const [marginEdit, setMarginEdit] = useState<{ id: string; value: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creatingMerchant, setCreatingMerchant] = useState(false);
  const [newMerchant, setNewMerchant] = useState({
    email: "",
    password: "",
    fullName: "",
    phone: "",
    region: "EG",
    marginPercent: "5",
    initialBalanceUsd: "20",
  });
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Set Balance Modal
  const [adjustBalance, setAdjustBalance] = useState<{
    merchant: any;
    amountUsd: string;
    amountEgp: string;
    mode: "usd" | "egp";
    note: string;
  } | null>(null);
  const [adjustingBalance, setAdjustingBalance] = useState(false);

  // Delete Merchant Modal
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deletingMerchant, setDeletingMerchant] = useState(false);

  // Merchant Profile Modal
  const [profileMerchantId, setProfileMerchantId] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState<any | null>(null);
  const [profilePkgSearch, setProfilePkgSearch] = useState("");
  const [profilePkgGame, setProfilePkgGame] = useState("all");
  const [profilePkgServer, setProfilePkgServer] = useState("all");
  const [profileTab, setProfileTab] = useState<"packages" | "ledger" | "orders">("packages");
  const [adminSection, setAdminSection] = useState<
    "deposits" | "orders" | "merchants" | "packages" | "starlight" | "finance" | "settings"
  >("deposits");
  const [pendingDepositsCount, setPendingDepositsCount] = useState(0);

  const loadStore = useCallback(async (force = false) => {
    try {
      const d = await getStoreApi(undefined, force);
      if (d?.packages) store.setPackages(d.packages);
      if (d?.settings) {
        store.setSettings(d.settings);
        setEgpRate(d.settings.egp_rate || 50);
        if (d.settings.egp_rate_mode) {
          setRateMode(d.settings.egp_rate_mode);
        }
      }
    } catch {
      // Ignore transient load error
    }
  }, [store]);

  const refreshStatus = useCallback(async () => {
    try {
      const s = await checkSystemStatusApi();
      setStatus(s);
      setLastBalanceCheck(new Date().toLocaleTimeString("ar-EG"));
      if (s?.fazer_balance != null || s?.fazer?.balance != null) {
        store.setSettings({
          fazer_balance: s.fazer?.balance ?? s.fazer_balance,
          fazer_balance_currency: s.fazer?.currency ?? s.fazer_balance_currency ?? "USD",
          fazer_balance_updated_at: s.fazer_balance_updated_at,
        });
      }
    } catch {
      // Ignore transient check failure
    }
  }, [store]);

  const loadMerchants = useCallback(async (token: string, page = 1, q = "") => {
    const d = await adminListMerchantsApi(token, { page, limit: 10, q });
    if (d?.error) throw new Error(d.error);
    setMerchants(d.merchants || []);
    setMPage(d.page || page);
    setMTotalPages(d.totalPages || 1);
  }, []);

  const loadOrders = useCallback(async (token: string) => {
    try {
      setRefreshingOrders(true);
      const d = await adminListOrdersApi(token, 100);
      if (d?.orders) setOrders(d.orders);
    } catch {
      // Ignore order list error
    } finally {
      setRefreshingOrders(false);
    }
  }, []);

  const handleSyncFazerOrder = async (orderId: string) => {
    const activeToken = (await getFreshToken()) || token || store.accessToken;
    if (!activeToken) {
      toast({ title: "خطأ", description: "جلسة الأدمن غير صالحة" });
      return;
    }
    setSyncingOrderId(orderId);
    try {
      const res = await withAdminAuthRetry((tok) => adminSyncOrderWithFazerApi(tok, { order_id: orderId }));
      if (res?.error) {
        toast({ title: "فشل المزامنة مع سيرفر الشحن", description: res.error, variant: "destructive" });
        return;
      }
      toast({
        title:
          res.new_status === "success"
            ? "اكتملت العملية بنجاح! 🚀"
            : res.new_status === "failed"
              ? "فشلت العملية في السيرفر ❌"
              : "العملية لا تزال قيد التنفيذ ⏳",
        description: res.message || `حالة الطلب الآن: ${res.new_status}`,
      });
      if (selectedOrderDetails && (selectedOrderDetails.id === orderId || selectedOrderDetails.order_ref === orderId)) {
        setSelectedOrderDetails(res.order || { ...selectedOrderDetails, status: res.new_status });
      }
      await loadOrders(activeToken);
    } catch (e: any) {
      toast({ title: "خطأ في الاتصال", description: e?.message, variant: "destructive" });
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handleForceCancelAndRefund = async (order: any) => {
    if (!order?.id) return;
    const confirmMsg = `هل أنت متأكد من إلغاء الطلب ${order.order_ref} واسترداد الرصيد (${order.total_egp} ج.م) فوراً إلى محفظة التاجر؟`;
    if (typeof window !== "undefined" && !window.confirm(confirmMsg)) return;

    setRefundingOrderId(order.id);
    try {
      const activeToken = token || (typeof window !== "undefined" ? localStorage.getItem("meto_auth_token") : null);
      if (!activeToken) throw new Error("يرجى تسجيل الدخول كأدمن");

      const res = await adminCancelAndRefundOrderApi(activeToken, {
        orderId: order.id,
        reason: "إلغاء واسترداد يدوي بواسطة الإدارة (طلب معلق/فاشل)",
      });

      if (res?.error) throw new Error(res.error);
      toast({
        title: "تم الاسترداد والإلغاء بنجاح ✅",
        description: res.message || `تم استرداد المبلغ للطلب ${order.order_ref} وتحويل حالته إلى فاشل ومسترد.`,
      });

      setSelectedOrderDetails((prev: any) =>
        prev && prev.id === order.id
          ? { ...prev, status: "failed", error_message: "تم الإلغاء والاسترداد بواسطة الأدمن" }
          : prev,
      );
      await Promise.all([loadOrders(activeToken), loadMerchants(activeToken, 1)]);
    } catch (err: any) {
      toast({
        title: "فشل الاسترداد",
        description: err.message || "تعذر إكمال الاسترداد",
        variant: "destructive",
      });
    } finally {
      setRefundingOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o: any) => {
      if (orderStatusFilter !== "all" && o.status !== orderStatusFilter) return false;
      if (orderGameFilter !== "all" && o.game_id !== orderGameFilter) return false;
      if (orderTypeFilter === "merchant" && !o.is_merchant && !o.merchant_id) return false;
      if (orderTypeFilter === "customer" && (o.is_merchant || o.merchant_id)) return false;

      if (!orderSearch.trim()) return true;
      const q = orderSearch.trim().toLowerCase();
      const ref = (o.order_ref || "").toLowerCase();
      const pid = (o.player_id || "").toLowerCase();
      const zid = (o.zone_id || "").toLowerCase();
      const game = (o.game_id || "").toLowerCase();
      const mEmail = (o.merchant_email || "").toLowerCase();
      const cEmail = (o.customer_email || "").toLowerCase();
      const mName = (o.merchant_name || "").toLowerCase();
      const cName = (o.customer_name || "").toLowerCase();
      const txId = (o.fazer_transaction_id || "").toLowerCase();
      const itemsStr = JSON.stringify(o.items || "").toLowerCase();

      return (
        ref.includes(q) ||
        pid.includes(q) ||
        zid.includes(q) ||
        game.includes(q) ||
        mEmail.includes(q) ||
        cEmail.includes(q) ||
        mName.includes(q) ||
        cName.includes(q) ||
        txId.includes(q) ||
        itemsStr.includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter, orderGameFilter, orderTypeFilter]);

  // Initial load & restore session ONCE on mount
  useEffect(() => {
    if (!store.packages || store.packages.length === 0) {
      loadStore();
    }
    refreshStatus();

    if (typeof window !== "undefined") {
      try {
        const savedEmail = localStorage.getItem("admin_saved_email");
        if (savedEmail) setEmail(savedEmail);
      } catch {
        // ignore
      }
    }

    (async () => {
      const stored = loadStoredAuth();
      if (stored?.accessToken) {
        try {
          await loadMerchants(stored.accessToken, 1, "");
          await loadOrders(stored.accessToken);
          store.setAuth(
            stored.accessToken,
            stored.profile,
            stored.merchant,
            {
              refreshToken: stored.refreshToken,
              expiresAt: stored.expiresAt,
              email: stored.userEmail,
            },
            stored.rememberMe,
          );
          setIsAdmin(true);
          return;
        } catch {
          if (stored.refreshToken) {
            try {
              const refreshed = await refreshSessionApi(stored.refreshToken);
              if (refreshed?.accessToken) {
                await loadMerchants(refreshed.accessToken, 1, "");
                await loadOrders(refreshed.accessToken);
                store.setAuth(refreshed.accessToken, refreshed.profile, refreshed.merchant, {
                  refreshToken: refreshed.refreshToken,
                  expiresAt: refreshed.expiresAt,
                  email: refreshed.user?.email,
                });
                setIsAdmin(true);
                return;
              }
            } catch {
              setIsAdmin(false);
            }
          }
        }
      }

      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (token) {
            await loadMerchants(token, 1, "");
            await loadOrders(token);
            store.setAuth(token, null, null, {
              refreshToken: data.session?.refresh_token,
              expiresAt: data.session?.expires_at,
              email: data.session?.user?.email,
            });
            setIsAdmin(true);
          }
        } catch {
          setIsAdmin(false);
        }
      }
    })();
  }, []);

  const loadOrdersRef = useRef(loadOrders);
  loadOrdersRef.current = loadOrders;

  const selectedOrderDetailsRef = useRef(selectedOrderDetails);
  selectedOrderDetailsRef.current = selectedOrderDetails;

  const loadStoreRef = useRef(loadStore);
  loadStoreRef.current = loadStore;

  const refreshStatusRef = useRef(refreshStatus);
  refreshStatusRef.current = refreshStatus;

  const loadMerchantsRef = useRef(loadMerchants);
  loadMerchantsRef.current = loadMerchants;

  // Stable, leak-proof admin live polling for orders
  useEffect(() => {
    if (!isAdmin || !store.accessToken) return;

    const hasPendingOrders = (orders || []).some((o: any) => ["processing", "pending"].includes(o.status));
    const isModalPending = selectedOrderDetails && ["processing", "pending"].includes(selectedOrderDetails.status);
    const intervalMs = isModalPending ? 1000 : hasPendingOrders ? 3000 : 30000;
    let inFlight = false;

    const refreshLive = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (inFlight) return;
      inFlight = true;
      try {
        if (store.accessToken && loadOrdersRef.current) {
          await loadOrdersRef.current(store.accessToken);
          const currentModal = selectedOrderDetailsRef.current;
          if (currentModal && ["processing", "pending"].includes(currentModal.status)) {
            const updated = (orders || []).find((x: any) => x.id === currentModal.id);
            if (updated && updated.status !== currentModal.status) {
              setSelectedOrderDetails(updated);
            }
          }
        }
      } catch {
      } finally {
        inFlight = false;
      }
    };

    const interval = setInterval(refreshLive, intervalMs);

    return () => {
      clearInterval(interval);
    };
  }, [isAdmin, store.accessToken, (orders || []).length, !!selectedOrderDetails]);

  // Stable live auto-refresh for Fazer balance, Binance exchange rate, package prices, and merchants
  useEffect(() => {
    if (!isAdmin) return;

    let inFlightRates = false;
    const refreshRatesAndStatus = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (inFlightRates) return;
      inFlightRates = true;
      try {
        const tok = store.accessToken;
        await Promise.all([
          loadStoreRef.current ? loadStoreRef.current() : null,
          refreshStatusRef.current ? refreshStatusRef.current() : null,
          tok && loadMerchantsRef.current ? loadMerchantsRef.current(tok, mPage, mQuery).catch(() => {}) : null,
        ]);
      } catch {
        // Ignore transient hiccups
      } finally {
        inFlightRates = false;
      }
    };

    const interval = setInterval(refreshRatesAndStatus, 25000); // Auto-update every 25 seconds
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshRatesAndStatus();
      }
    };
    const onFocus = () => refreshRatesAndStatus();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [isAdmin, store.accessToken, mPage, mQuery]);

  const signIn = async () => {
    if (!email.trim() || !password) return;
    setLoading(true);
    try {
      if (typeof window !== "undefined") {
        try {
          if (rememberMe) {
            localStorage.setItem("admin_saved_email", email.trim());
          } else {
            localStorage.removeItem("admin_saved_email");
          }
        } catch {
          // ignore
        }
      }

      let token: string | undefined;
      let sessionMeta: { refreshToken?: string | undefined; expiresAt?: number | undefined; email?: string | undefined } | undefined;
      let profileData: any = null;
      let merchantData: any = null;

      const authRes = await loginWithPasswordApi(email, password);
      if (authRes?.success && authRes?.accessToken) {
        if (authRes.profile?.role && authRes.profile.role !== "admin") {
          throw new Error("هذا الحساب مسجل كتاجر وليس كمسؤول (أدمن). يمكنك تسجيل الدخول عبر بوابة التاجر (/merchant).");
        }
        token = authRes.accessToken;
        profileData = authRes.profile;
        merchantData = authRes.merchant;
        sessionMeta = {
          refreshToken: authRes.refreshToken,
          expiresAt: authRes.expiresAt,
          email: authRes.user?.email,
        };
        const authToken = token;
        if (!authToken) throw new Error("لم يتم إنشاء جلسة دخول");
        // Authenticate immediately and open admin panel!
        store.setAuth(authToken, profileData, merchantData, sessionMeta, rememberMe);
        setIsAdmin(true);
        refreshStatus();
        toast({ title: "تم الدخول كأدمن بنجاح" });

        // Load tables in background
        loadMerchants(authToken, 1, "").catch(() => {});
        loadOrders(authToken).catch(() => {});
        return;
      } else if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        token = data.session?.access_token;
        const authToken = token;
        if (!authToken) throw new Error("لم يتم إنشاء جلسة دخول");
        sessionMeta = {
          refreshToken: data.session?.refresh_token,
          expiresAt: data.session?.expires_at,
          email: data.session?.user?.email,
        };
        store.setAuth(authToken, profileData, merchantData, sessionMeta, rememberMe);
        setIsAdmin(true);
        refreshStatus();
        toast({ title: "تم الدخول كأدمن بنجاح" });
        loadMerchants(authToken, 1, "").catch(() => {});
        loadOrders(authToken).catch(() => {});
        return;
      } else {
        throw new Error(authRes?.error || "بيانات الدخول غير صحيحة");
      }
    } catch (e: any) {
      setIsAdmin(false);
      toast({ title: "فشل الدخول أو غير مصرح", description: e?.message || "بيانات الدخول غير صحيحة" });
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    store.logout();
    setIsAdmin(false);
    setMerchants([]);
    setOrders([]);
  };

  const token = store.accessToken;

  const getFreshToken = async (): Promise<string | null> => {
    // Check if token in store is expired or near expiry (within 120 seconds)
    const storedAuth = loadStoredAuth();
    const exp = store.expiresAt || storedAuth?.expiresAt || 0;
    const isExpiredOrClose = exp > 0 && exp - Math.floor(Date.now() / 1000) < 120;
    const refToken = store.refreshToken || storedAuth?.refreshToken;

    if (isExpiredOrClose && refToken) {
      try {
        const res = await refreshSessionApi(refToken);
        if (res?.accessToken) {
          store.setAuth(res.accessToken, res.profile, res.merchant, {
            refreshToken: res.refreshToken,
            expiresAt: res.expiresAt,
            email: res.user?.email,
          });
          return res.accessToken;
        }
      } catch {
        // ignore
      }
    }

    if (supabase) {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.access_token) {
          const sExp = data.session.expires_at || 0;
          const sIsExpired = sExp && sExp - Math.floor(Date.now() / 1000) < 60;
          if (sIsExpired) {
            const { data: refreshed } = await supabase.auth.refreshSession();
            if (refreshed?.session?.access_token) {
              store.setAuth(refreshed.session.access_token, null, null, {
                refreshToken: refreshed.session.refresh_token,
                expiresAt: refreshed.session.expires_at,
                email: refreshed.session.user?.email,
              });
              return refreshed.session.access_token;
            }
          }
          if (store.accessToken !== data.session.access_token) {
            store.setAuth(data.session.access_token, null, null, {
              refreshToken: data.session.refresh_token,
              expiresAt: data.session.expires_at,
              email: data.session.user?.email,
            });
          }
          return data.session.access_token;
        }
      } catch {
        // fallback
      }
    }
    if (refToken) {
      try {
        const res = await refreshSessionApi(refToken);
        if (res?.accessToken) {
          store.setAuth(res.accessToken, res.profile, res.merchant, {
            refreshToken: res.refreshToken,
            expiresAt: res.expiresAt,
            email: res.user?.email,
          });
          return res.accessToken;
        }
      } catch {
        // ignore
      }
    }
    return store.accessToken || storedAuth?.accessToken || null;
  };

  const withAdminAuthRetry = async <T,>(apiFn: (tok: string) => Promise<T>): Promise<T> => {
    let tok = (await getFreshToken()) || token || store.accessToken || "";
    let res: any = await apiFn(tok);
    if (res?.error === "unauthorized") {
      const storedAuth = loadStoredAuth();
      const refToken = store.refreshToken || storedAuth?.refreshToken;
      let freshTok: string | null = null;
      if (refToken) {
        try {
          const ref = await refreshSessionApi(refToken);
          if (ref?.accessToken) {
            store.setAuth(ref.accessToken, ref.profile, ref.merchant, {
              refreshToken: ref.refreshToken,
              expiresAt: ref.expiresAt,
              email: ref.user?.email,
            });
            freshTok = ref.accessToken;
          }
        } catch {}
      }
      if (!freshTok && supabase) {
        try {
          const { data: sRef } = await supabase.auth.refreshSession();
          if (sRef?.session?.access_token) {
            store.setAuth(sRef.session.access_token, null, null, {
              refreshToken: sRef.session.refresh_token,
              expiresAt: sRef.session.expires_at,
              email: sRef.session.user?.email,
            });
            freshTok = sRef.session.access_token;
          }
        } catch {}
      }
      if (freshTok) {
        res = await apiFn(freshTok);
      }
    }
    return res;
  };

  const doSync = async () => {
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    setSyncing(true);
    try {
      const r = await adminSyncFazerApi(activeToken);
      if (!r?.ok) throw new Error(r?.error || "فشلت المزامنة");
      const bd = r?.catalog?.gamesBreakdown
        ? Object.entries(r.catalog.gamesBreakdown)
            .map(([g, n]) => `${g}: ${n}`)
            .join(" | ")
        : "";
      toast({
        title: "تمت مزامنة سيرفر الشحن بنجاح",
        description: `إجمالي الباقات: ${r?.catalog?.count || 0}${bd ? ` (${bd})` : ""} • رصيد: ${r?.account?.balance ?? "—"} ${r?.account?.currency ?? "USD"}`,
      });
      await Promise.all([loadStore(true), refreshStatus()]);
    } catch (e: any) {
      toast({ title: "خطأ في المزامنة", description: e?.message });
    } finally {
      setSyncing(false);
    }
  };

  const saveRate = async (_modeToSave?: "manual" | "binance_auto") => {
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    try {
      const r = await adminUpdateEgpRateApi(activeToken, { egp_rate: Number(egpRate), mode: "manual" });
      if (r?.error) throw new Error(r.error);
      setRateMode("manual");
      if (r?.egp_rate) {
        setEgpRate(r.egp_rate);
        store.setSettings({ ...store.settings, egp_rate: r.egp_rate });
      }
      toast({
        title: "تم حفظ سعر صرف الدولار يدوياً بنجاح 🔒",
        description: `سعر الصرف المعتمد: ${r?.egp_rate || egpRate} ج.م / $ • ثابت ولن يتغير تلقائياً`,
      });
      await loadStore(true);
    } catch (e: any) {
      toast({ title: "تعذر الحفظ", description: e?.message });
    }
  };

  const syncBinance = async () => {};

  const submitCredit = async () => {
    if (!credit) return;
    const activeToken = await getFreshToken();
    if (!activeToken) {
      toast({ title: "انتهت جلسة الأدمن", description: "يرجى تسجيل الدخول كأدمن مجدداً" });
      setIsAdmin(false);
      return;
    }
    const usd = Number(credit.amount);
    if (!Number.isFinite(usd) || usd <= 0) {
      toast({ title: "خطأ", description: "يرجى إدخال مبلغ صحيح بالدولار ($ USD) أكبر من صفر" });
      return;
    }
    try {
      const r = await withAdminAuthRetry((tok) =>
        adminCreditMerchantApi(tok, {
          merchant_id: credit.id,
          amount_usd: usd,
          ...(credit.note.trim() ? { note: credit.note.trim() } : {}),
          ...(creditAccountId ? { account_id: creditAccountId } : {}),
        }),
      );
      if (r?.error) {
        if (r.error === "unauthorized") {
          throw new Error("انتهت جلسة تسجيل دخول الأدمن. يرجى تسجيل الدخول مجدداً للمتابعة.");
        }
        throw new Error(r.error);
      }
      toast({
        title: "تمت إضافة الرصيد لمحفظة التاجر بنجاح 💵",
        description: `المبلغ: $${usd} USD تم إيداعه بنجاح في محفظة التاجر`,
      });
      if (r?.transfer_error) {
        toast({
          title: "الرصيد اتشحن لكن الحركة ما اتسجلتش في الخزنة",
          description: r.transfer_error,
          variant: "destructive",
        });
      }
      const targetId = credit.id;
      setCredit(null);
      const currentFreshToken = (await getFreshToken()) || activeToken;
      await loadMerchants(currentFreshToken, mPage, mQuery);
      if (profileMerchantId && profileMerchantId === targetId) {
        await openMerchantProfile(profileMerchantId);
      }
    } catch (e: any) {
      const msg =
        e?.message === "unauthorized" || e?.message?.includes("unauthorized")
          ? "انتهت جلسة تسجيل دخول الأدمن، يرجى تسجيل الدخول مجدداً كأدمن"
          : e?.message || "فشلت العملية";
      toast({ title: "فشل إضافة الرصيد", description: msg });
    }
  };

  const submitMargin = async () => {
    if (!marginEdit) return;
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    try {
      let r = await adminSetMarginApi(activeToken, {
        merchant_id: marginEdit.id,
        margin_percent: Number(marginEdit.value),
      });
      if (r?.error === "unauthorized" && supabase) {
        const { data: ref } = await supabase.auth.refreshSession();
        if (ref?.session?.access_token) {
          r = await adminSetMarginApi(ref.session.access_token, {
            merchant_id: marginEdit.id,
            margin_percent: Number(marginEdit.value),
          });
        }
      }
      if (r?.error) throw new Error(r.error);
      toast({ title: "تم تحديث هامش التاجر بنجاح" });
      const targetId = marginEdit.id;
      setMarginEdit(null);
      await loadMerchants(activeToken, mPage, mQuery);
      if (profileMerchantId && profileMerchantId === targetId) {
        await openMerchantProfile(profileMerchantId);
      }
    } catch (e: any) {
      toast({ title: "فشل تحديث الهامش", description: e?.message });
    }
  };

  const toggleMerchantActive = async (m: any) => {
    if (!token) return;
    try {
      const r = await adminToggleMerchantApi(token, { merchant_id: m.id, is_active: !m.is_active });
      if (r?.error) throw new Error(r.error);
      toast({ title: !m.is_active ? "تم تفعيل التاجر" : "تم إيقاف التاجر مؤقتاً" });
      await loadMerchants(token, mPage, mQuery);
    } catch (e: any) {
      toast({ title: "فشل تحديث الحالة", description: e?.message });
    }
  };

  const handleCreateMerchant = async (quickDemo = false) => {
    if (!token) return;
    setCreatingMerchant(true);
    try {
      const payload = quickDemo
        ? {
            email: "merchant.demo@metostore.com",
            password: generateTempPassword(),
            fullName: "تاجر تجريبي METO",
            phone: "01000000001",
            region: "EG",
            marginPercent: 5,
            initialBalanceUsd: 20,
          }
        : {
            email: newMerchant.email.trim(),
            password: newMerchant.password.trim(),
            fullName: newMerchant.fullName.trim() || "تاجر معتمد",
            phone: newMerchant.phone.trim(),
            region: newMerchant.region || "EG",
            marginPercent: Number(newMerchant.marginPercent || 0),
            initialBalanceUsd: Number(newMerchant.initialBalanceUsd || 0),
          };
      const res = await adminCreateMerchantApi(token, payload);
      if (res?.error) throw new Error(res.error);
      setCreatedCredentials(res.credentials || { email: payload.email, password: payload.password });
      setCreateOpen(false);
      setNewMerchant({
        email: "",
        password: "",
        fullName: "",
        phone: "",
        region: "EG",
        marginPercent: "5",
        initialBalanceUsd: "20",
      });
      const egpEquivalent = Math.round(payload.initialBalanceUsd * (egpRate || 50) * 100) / 100;
      toast({
        title: "تم إنشاء وتفعيل حساب التاجر بنجاح",
        description: `${payload.email} • رصيد افتتاحي: $${payload.initialBalanceUsd} (${egpEquivalent} ج.م)`,
      });
      await loadMerchants(token, 1, "");
    } catch (e: any) {
      toast({ title: "فشل إنشاء التاجر", description: e?.message || "تحقق من البيانات" });
    } finally {
      setCreatingMerchant(false);
    }
  };

  const handleChangeMerchantRegion = async (merchantId: string, newRegion: string) => {
    if (!token) return;
    try {
      const res = await adminSetMerchantRegionApi(token, { merchant_id: merchantId, region: newRegion });
      if (res?.error) throw new Error(res.error);
      const info = getCountryCurrencyInfo(newRegion);
      toast({
        title: "تم تحديث جنسية التاجر وعملته",
        description: `${info.labelAr} (${info.currency})`,
      });
      await loadMerchants(token, mPage, mQuery);
    } catch (e: any) {
      toast({ title: "فشل تحديث الجنسية", description: e?.message || "حدث خطأ" });
    }
  };

  const openAdjustBalance = (m: any) => {
    const curUsd = formatDecimals3(m.balance_usd ?? m.balance_egp);
    setAdjustBalance({
      merchant: m,
      amountUsd: curUsd,
      amountEgp: curUsd,
      mode: "usd",
      note: "",
    });
  };

  const submitAdjustBalance = async () => {
    if (!adjustBalance) return;
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    setAdjustingBalance(true);
    try {
      const payload: any = {
        merchant_id: adjustBalance.merchant.id,
        note: adjustBalance.note.trim() || undefined,
      };
      if (adjustBalance.mode === "usd") {
        payload.balance_usd = Number(adjustBalance.amountUsd);
      } else {
        payload.balance_egp = Number(adjustBalance.amountEgp);
      }
      const res = await adminSetMerchantBalanceApi(activeToken, payload);
      if (res?.error) throw new Error(res.error);
      toast({
        title: "تم تعديل رصيد التاجر بنجاح",
        description: `الرصيد الجديد: $${formatDecimals3(res.balance_usd ?? res.balance_egp)} USD`,
      });
      const targetId = adjustBalance.merchant.id;
      setAdjustBalance(null);
      await loadMerchants(activeToken, mPage, mQuery);
      if (profileMerchantId && profileMerchantId === targetId) {
        await openMerchantProfile(profileMerchantId);
      }
    } catch (e: any) {
      toast({ title: "فشل تعديل الرصيد", description: e?.message });
    } finally {
      setAdjustingBalance(false);
    }
  };

  const openDeleteMerchant = (m: any) => {
    setDeleteTarget(m);
  };

  const submitDeleteMerchant = async () => {
    if (!deleteTarget) return;
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    setDeletingMerchant(true);
    try {
      const res = await adminDeleteMerchantApi(activeToken, { merchant_id: deleteTarget.id });
      if (res?.error) throw new Error(res.error);
      toast({
        title: "تم حذف حساب التاجر بنجاح",
        description: `تم إزالة التاجر ${deleteTarget.profile?.full_name || deleteTarget.email} بنجاح`,
      });
      setDeleteTarget(null);
      if (profileMerchantId === deleteTarget.id) {
        setProfileMerchantId(null);
        setProfileData(null);
      }
      await loadMerchants(activeToken, mPage, mQuery);
    } catch (e: any) {
      toast({ title: "فشل حذف التاجر", description: e?.message });
    } finally {
      setDeletingMerchant(false);
    }
  };

  const openMerchantProfile = async (merchantId: string) => {
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    setProfileMerchantId(merchantId);
    setProfileLoading(true);
    setProfileData(null);
    setProfileTab("packages");
    try {
      const res = await adminGetMerchantDetailsApi(activeToken, merchantId);
      if (res?.error) throw new Error(res.error);
      setProfileData(res);
    } catch (e: any) {
      toast({ title: "تعذر تحميل بروفايل التاجر", description: e?.message });
      setProfileMerchantId(null);
    } finally {
      setProfileLoading(false);
    }
  };

  const copyValue = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const openEditPkg = (p: any) => {
    setEditingPkg(p);
    setEditCostUsd(String(p.costUsd || ""));
    setEditPkgName(p.name || "");
  };

  const submitPackagePrice = async () => {
    if (!editingPkg) return;
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    const cost = Number(editCostUsd);
    if (!Number.isFinite(cost) || cost <= 0) {
      toast({ title: "خطأ", description: "يرجى إدخال سعر تكلفة صحيح بالدولار أكبر من صفر" });
      return;
    }
    setSavingPkg(true);
    try {
      const res = await adminUpdatePackagePriceApi(activeToken, {
        offerId: editingPkg.offerId || editingPkg.id,
        costUsd: cost,
        ...(editPkgName.trim() ? { name: editPkgName.trim() } : {}),
      });
      if (res?.error) throw new Error(res.error);
      toast({
        title: "تم تعديل وحفظ سعر الباقة بنجاح",
        description: `${editingPkg.name} • التكلفة: $${cost}`,
      });
      setEditingPkg(null);
      await loadStore();
      if (profileMerchantId) {
        await openMerchantProfile(profileMerchantId);
      }
    } catch (e: any) {
      toast({ title: "فشل تعديل السعر", description: e?.message });
    } finally {
      setSavingPkg(false);
    }
  };

  const openEditMerchantPkg = (p: any) => {
    setEditingMerchantPkg(p);
    const initialUsd =
      p.customPriceUsd != null
        ? p.customPriceUsd
        : p.merchantPriceUsd != null
        ? p.merchantPriceUsd
        : round3(p.merchantPriceEgp / (profileData?.egpRate || 50));
    setCustomPriceInput(String(initialUsd));
  };

  const submitMerchantPackagePrice = async (revert = false) => {
    if (!editingMerchantPkg || !profileMerchantId) return;
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    setSavingMerchantPkg(true);
    try {
      const priceValUsd = revert ? null : Number(customPriceInput);
      if (!revert && (!Number.isFinite(priceValUsd) || (priceValUsd ?? 0) <= 0)) {
        toast({ title: "خطأ", description: "يرجى إدخال سعر صالح بالدولار ($ USD) أكبر من صفر" });
        return;
      }
      const res = await withAdminAuthRetry((tok) =>
        adminSetMerchantPackagePriceApi(tok, {
          merchant_id: profileMerchantId,
          offer_id: editingMerchantPkg.offerId,
          price_usd: priceValUsd,
        }),
      );
      if (res?.error) throw new Error(res.error);
      toast({
        title: revert ? "تم إلغاء السعر الخاص" : "تم حفظ سعر التاجر بنجاح",
        description: `${editingMerchantPkg.name} • السعر: ${revert ? "تلقائي حسب الهامش" : `$${priceValUsd} USD`}`,
      });
      setEditingMerchantPkg(null);
      await openMerchantProfile(profileMerchantId);
    } catch (e: any) {
      toast({ title: "فشل حفظ سعر التاجر", description: e?.message });
    } finally {
      setSavingMerchantPkg(false);
    }
  };

  const handleResetAllCustomPrices = async () => {
    if (!profileMerchantId) return;
    if (!window.confirm("هل أنت متأكد من رغبتك في حذف وإلغاء جميع الأسعار الخاصة المحددة لهذا التاجر وإعادته لحساب الهامش التلقائي؟")) {
      return;
    }
    const activeToken = (await getFreshToken()) || token;
    if (!activeToken) return;
    setResettingCustomPrices(true);
    try {
      const res = await withAdminAuthRetry((tok) =>
        adminResetMerchantCustomPricesApi(tok, profileMerchantId),
      );
      if (res?.error) throw new Error(res.error);
      toast({
        title: "تم تصفير كافة الأسعار الخاصة بنجاح",
        description: "تم حذف جميع الأسعار الخاصة لهذا التاجر وعاد للتسعير التلقائي المعتمد على نسبة الهامش.",
      });
      await openMerchantProfile(profileMerchantId);
    } catch (e: any) {
      toast({ title: "فشل تصفير الأسعار", description: e?.message });
    } finally {
      setResettingCustomPrices(false);
    }
  };

  const groupedCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of store.packages) {
      const key = p.gameId || "unknown";
      m[key] = (m[key] || 0) + 1;
    }
    return m;
  }, [store.packages]);

  const filteredAdminPackages = useMemo(() => {
    let list = store.packages;
    if (pkgGameFilter !== "all") {
      list = list.filter((p) => (p.gameId || "mlbb") === pkgGameFilter);
    }
    if (pkgSearch.trim()) {
      list = list.filter((p) => matchPackageSearch(p, pkgSearch));
    }
    return list;
  }, [store.packages, pkgGameFilter, pkgSearch]);

  const filteredProfilePackages = useMemo(() => {
    const rawList: any[] = profileData?.packagesPreview || [];
    return rawList.filter((p: any) => {
      const gameMatch = profilePkgGame === "all" || p.gameId === profilePkgGame;
      const explicitReg = getExplicitServerRegion(p);
      const regList: string[] =
        Array.isArray(p.regions) && p.regions.length
          ? p.regions.map((r: any) => String(r).toLowerCase())
          : explicitReg
            ? [explicitReg]
            : ["global"];
      const serverMatch =
        profilePkgServer === "all" ||
        regList.includes(profilePkgServer.toLowerCase()) ||
        (explicitReg && explicitReg === profilePkgServer.toLowerCase());
      const textMatch = matchPackageSearch(p, profilePkgSearch);
      return gameMatch && serverMatch && textMatch;
    });
  }, [profileData?.packagesPreview, profilePkgGame, profilePkgServer, profilePkgSearch]);

  const ordersPag = usePagination(filteredOrders, 10);
  const adminPkgsPag = usePagination(filteredAdminPackages, 15);
  const profilePkgsPag = usePagination(filteredProfilePackages, 10);
  const profileLedgerPag = usePagination<any>(profileData?.transactions || [], 10);
  const profileOrdersPag = usePagination<any>(profileData?.orders || [], 10);

  const liveBalance = status?.fazer?.balance ?? status?.fazer_balance ?? store.settings.fazer_balance ?? null;
  const liveCurrency = status?.fazer?.currency ?? status?.fazer_balance_currency ?? store.settings.fazer_balance_currency ?? "USD";

  return (
    <div className="min-h-screen min-h-dvh bg-background text-foreground flex flex-col font-sans flex-1">
      <Navbar />
      <main className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 w-full flex-1 py-5 sm:py-6 space-y-5 sm:space-y-6 pb-8 sm:pb-10">
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-l from-card to-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-2xl font-extrabold flex items-center gap-2 text-foreground">
              <Shield className="w-5 h-5 text-amber-400" /> لوحة تحكم الأدمن
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              مراقبة رصيد سيرفر الشحن الحي تلقائياً، مزامنة باقات كافة الألعاب، سعر الصرف، وإدارة التجار.
            </p>
          </div>
          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              className="border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white self-start sm:self-auto"
              onClick={signOut}
            >
              <LogOut className="w-4 h-4" /> خروج
            </Button>
          )}
        </div>

        {isAdmin && liveBalance !== null && liveBalance < 15 && (
          <div className="rounded-2xl border border-rose-500/40 bg-gradient-to-l from-rose-950/40 via-rose-900/20 to-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-200">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 animate-pulse" />
              <div>
                <span className="font-bold text-foreground">تنبيه أمان للرصيد: </span>
                رصيد حساب فيزر الحالي منخفض (
                <span className="font-mono font-bold text-amber-300">${liveBalance} {liveCurrency}</span>
                ). يرجى شحن الحساب لتفادي تعطل طلبات الشحن التلقائية للتجار والعملاء.
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-bold text-xs shrink-0 self-start sm:self-auto gap-1"
              onClick={doSync}
              disabled={syncing}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} /> تحديث الرصيد الآن
            </Button>
          </div>
        )}

        {!isAdmin ? (
          <div className="w-full max-w-md mx-auto rounded-2xl border border-slate-700/80 bg-gradient-to-b from-card to-card p-5 sm:p-7 shadow-xl shadow-amber-950/10">
            <div className="flex flex-col items-center text-center mb-5">
              <div className="h-14 w-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-3">
                <Shield className="w-7 h-7 text-amber-400" />
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground">دخول لوحة الأدمن</h2>
              <p className="text-xs text-slate-400 mt-1">
                تسجيل الدخول للمشرفين المصرح لهم فقط
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300">البريد الإلكتروني</label>
                <Input
                  type="email"
                  placeholder="admin@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`mt-1 h-11 ${DARK_INPUT}`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300">كلمة المرور</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && signIn()}
                  className={`mt-1 h-11 ${DARK_INPUT}`}
                />
              </div>
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500 focus:ring-offset-slate-900"
                  />
                  <span>تذكرني على هذا الجهاز</span>
                </label>
              </div>
              <Button
                className="w-full h-11 bg-amber-600 hover:bg-amber-500 text-white font-bold"
                onClick={signIn}
                disabled={loading || !email.trim() || !password}
              >
                {loading ? "جارٍ الدخول..." : "دخول لوحة الإدارة"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Top KPI Bar (3 key numbers only) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        status?.fazer?.connected ? "bg-primary animate-pulse" : "bg-muted-foreground"
                      }`}
                    />
                    <span>رصيد سيرفر الشحن</span>
                  </div>
                  <div className="text-lg sm:text-xl font-black font-mono text-primary mt-0.5">
                    {liveBalance !== null && liveBalance !== undefined ? liveBalance : "—"}{" "}
                    <span className="text-[11px] font-sans font-semibold text-muted-foreground">{liveCurrency}</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={doSync}
                  disabled={syncing}
                  className="h-8 px-2.5 text-xs font-bold gap-1 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                  <span>مزامنة</span>
                </Button>
              </div>

              <button
                type="button"
                onClick={() => setAdminSection("settings")}
                className="rounded-2xl border border-border bg-card hover:border-primary/40 px-4 py-3 flex items-center justify-between gap-2 text-right transition-colors"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-semibold">سعر دولار المتجر</div>
                  <div className="text-lg sm:text-xl font-black font-mono text-foreground mt-0.5">
                    {egpRate} <span className="text-[11px] font-sans font-semibold text-muted-foreground">ج.م / $</span>
                  </div>
                </div>
                <span className="rounded-lg bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                  تعديل
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminSection("deposits")}
                className="rounded-2xl border border-primary/30 bg-card hover:border-primary px-4 py-3 flex items-center justify-between gap-2 text-right transition-colors"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-semibold">طلبات إضافة رصيد جديدة</div>
                  <div className="text-lg sm:text-xl font-black font-mono text-primary mt-0.5">
                    {pendingDepositsCount}{" "}
                    <span className="text-[11px] font-sans font-semibold text-muted-foreground">قيد المراجعة</span>
                  </div>
                </div>
                <Wallet className="h-5 w-5 text-primary shrink-0" />
              </button>
            </div>

            {/* Mobile Horizontal Section Tabs */}
            <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {(
                [
                  { id: "deposits", label: "طلبات الرصيد", icon: Wallet, badge: pendingDepositsCount },
                  { id: "orders", label: "الطلبات", icon: History, badge: 0 },
                  { id: "merchants", label: "التجار", icon: Users, badge: 0 },
                  { id: "packages", label: "الباقات", icon: Package, badge: 0 },
                  { id: "starlight", label: "ستار لايت", icon: Gift, badge: 0 },
                  { id: "finance", label: "المالية", icon: Landmark, badge: 0 },
                  { id: "settings", label: "الإعدادات", icon: Sliders, badge: 0 },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = adminSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAdminSection(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition-all ${
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none ${
                          active ? "bg-white text-primary" : "bg-primary text-primary-foreground"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Desktop Sidebar + Focused Active Section */}
            <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-4 items-start">
              <aside className="hidden lg:block sticky top-20 rounded-2xl border border-border bg-card p-2.5 space-y-1">
                <div className="px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  أقسام لوحة التحكم
                </div>
                {(
                  [
                    { id: "deposits", label: "طلبات الرصيد والعملاء", icon: Wallet, badge: pendingDepositsCount },
                    { id: "orders", label: "الطلبات والعمليات", icon: History, badge: 0 },
                    { id: "merchants", label: "إدارة التجار", icon: Users, badge: 0 },
                    { id: "packages", label: "الباقات والأسعار", icon: Package, badge: 0 },
                    { id: "starlight", label: "طلبات ستار لايت", icon: Gift, badge: 0 },
                    { id: "finance", label: "الحسابات والمالية", icon: Landmark, badge: 0 },
                    { id: "settings", label: "الإعدادات والسيرفر", icon: Sliders, badge: 0 },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = adminSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAdminSection(item.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all text-right ${
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none shrink-0 ${
                            active ? "bg-white text-primary" : "bg-primary text-primary-foreground"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </aside>

              <div className="min-w-0 space-y-4">
                {adminSection === "deposits" && (
                  <DepositRequestsPanel onPendingCountChange={setPendingDepositsCount} />
                )}

                {adminSection === "settings" && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Live Fazer Wallet Balance + Auto Refresh */}
              <div className="rounded-2xl border border-cyan-500/30 bg-card p-4 sm:p-5 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold flex items-center gap-2 text-foreground">
                      <Wallet className="w-4 h-4 text-cyan-400" /> رصيد محفظة سيرفر الشحن الفعلي
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        status?.fazer?.connected
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          status?.fazer?.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                        }`}
                      />
                      {status?.fazer?.connected ? "متصل" : "تحقق من المفتاح"}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex items-baseline justify-between">
                    <span className="text-xs text-slate-400">الرصيد المتاح:</span>
                    <span className="text-2xl font-black text-cyan-300 font-mono">
                      {liveBalance !== null && liveBalance !== undefined ? liveBalance : "—"}{" "}
                      <span className="text-xs font-sans text-slate-400">{liveCurrency}</span>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 space-y-0.5">
                    {status?.fazer?.name && <div>الحساب: <b className="text-slate-200">{status.fazer.name}</b></div>}
                    {status?.fazer?.message && !status?.fazer?.connected && (
                      <div className="text-amber-300">{status.fazer.message}</div>
                    )}
                    <div>تحديث الرصيد تلقائياً كل 15ث {lastBalanceCheck ? `• آخر فحص: ${lastBalanceCheck}` : ""}</div>
                    <div>
                      آخر مزامنة للباقات:{" "}
                      {store.settings.packages_synced_at
                        ? new Date(store.settings.packages_synced_at).toLocaleString("ar-EG")
                        : "لم تتم بعد"}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Button size="sm" className="w-full bg-cyan-700 hover:bg-cyan-600 text-white font-bold" onClick={doSync} disabled={syncing}>
                    <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} /> مزامنة الباقات والرصيد الآن
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 font-bold text-xs gap-1.5"
                    onClick={() => setFazerExplorerOpen(true)}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> استكشاف ألعاب Fazer API المتاحة
                  </Button>
                </div>
              </div>

              {/* Exchange Rate */}
              <div className="rounded-2xl border border-amber-500/25 bg-card p-4 sm:p-5 flex flex-col justify-between space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold flex items-center gap-2 text-foreground">
                      <DollarSign className="w-4 h-4 text-amber-400" /> سعر دولار المتجر
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      <Lock className="w-3 h-3" /> تحديد يدوي من الإدارة
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block font-semibold mb-1">
                      سعر الدولار مقابل الجنيه (ج.م / $):
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        step="0.1"
                        value={egpRate}
                        onChange={(e) => setEgpRate(Number(e.target.value))}
                        className={`font-mono ${DARK_INPUT}`}
                      />
                      <span className="text-xs text-slate-400 shrink-0 font-bold">ج.م / $</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    🔒 سعر الصرف محدد وثابت بواسطة الإدارة، وتعتمد عليه جميع أسعار بيع الباقات وحسابات الأرباح في المتجر بالكامل.
                  </p>
                </div>

                <div className="pt-1">
                  <Button
                    size="sm"
                    className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold gap-1 text-xs"
                    onClick={() => saveRate("manual")}
                  >
                    <Check className="w-3.5 h-3.5" /> حفظ سعر الدولار الآن
                  </Button>
                </div>
              </div>

              {/* Packages breakdown */}
              <div className="rounded-2xl border border-slate-800 bg-card p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold flex items-center gap-2 text-foreground">
                    <Server className="w-4 h-4 text-emerald-400" /> ملخص الباقات المتزامنة
                  </h3>
                  <span className="text-sm font-black font-mono text-emerald-300">{store.packages.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {["mlbb", "pubg", "freefire", "hok"].map((g) => (
                    <div key={g} className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 flex items-center justify-between">
                      <span className="uppercase font-bold text-slate-300">{g}</span>
                      <span className="font-mono font-bold text-cyan-300">{groupedCounts[g] || 0}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  المصدر تلقائي من سيرفر الشحن المعتمد لكل الألعاب بدون تعديل يدوي.
                </p>
              </div>
            </div>
                )}

                {adminSection === "merchants" && (
                  <>
            {createdCredentials && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/25 p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="font-bold text-emerald-300 text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> تم جاهزية حساب التاجر الجديد للدخول فوراً!
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href="/merchant"
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 transition-colors"
                    >
                      افتح بوابة التاجر الآن
                    </a>
                    <button
                      onClick={() => setCreatedCredentials(null)}
                      className="text-xs text-slate-400 hover:text-white px-2"
                    >
                      إخفاء
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                  <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-slate-950/70 px-3 py-2">
                    <span className="truncate">{createdCredentials.email}</span>
                    <button onClick={() => copyValue("email", createdCredentials.email)} className="text-emerald-300 hover:text-white shrink-0">
                      {copiedField === "email" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-slate-950/70 px-3 py-2">
                    <span className="truncate">{createdCredentials.password}</span>
                    <button onClick={() => copyValue("pw", createdCredentials.password)} className="text-emerald-300 hover:text-white shrink-0">
                      {copiedField === "pw" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Merchants section */}
              <div className="rounded-2xl border border-slate-800 bg-card p-3.5 sm:p-5 space-y-4">
                {/* Section Header & Controls */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold flex items-center gap-2 text-sm sm:text-base text-foreground">
                      <Users className="w-4 h-4 text-purple-400" />
                      <span>قائمة التجار</span>
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-purple-950/80 border border-purple-500/30 text-purple-300 font-mono">
                        صفحة {mPage} من {mTotalPages}
                      </span>
                    </h2>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    {/* Search bar */}
                    <div className="flex items-center gap-1.5 flex-1 max-w-md">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <Input
                          placeholder="بحث بالاسم، البريد، أو الهاتف..."
                          value={mQuery}
                          onChange={(e) => setMQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && token) loadMerchants(token, 1, mQuery);
                          }}
                          className={`w-full pr-8 pl-3 h-9 text-xs ${DARK_INPUT}`}
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700 h-9 shrink-0 px-3 text-xs"
                        onClick={() => token && loadMerchants(token, 1, mQuery)}
                      >
                        بحث
                      </Button>
                    </div>

                    {/* Action buttons */}
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        className="bg-purple-600 hover:bg-purple-500 text-white font-bold h-9 text-xs shadow-sm shadow-purple-900/30"
                        onClick={() => setCreateOpen(true)}
                      >
                        <UserPlus className="w-3.5 h-3.5 ml-1" /> إضافة تاجر
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={creatingMerchant}
                        className="border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 h-9 text-xs truncate"
                        onClick={() => handleCreateMerchant(true)}
                      >
                        <Sparkles className="w-3.5 h-3.5 ml-1" /> {creatingMerchant ? "جارٍ الإنشاء..." : "تجريبي ($20)"}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* 1) Desktop / Tablet Table View (hidden on mobile) */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-xs min-w-[760px]">
                    <thead className="bg-card text-slate-300">
                      <tr>
                        <th className="p-3 text-right">التاجر</th>
                        <th className="p-3">الجنسية / العملة</th>
                        <th className="p-3">الرصيد ($ USD / ج.م)</th>
                        <th className="p-3">أرباحي من التاجر ($)</th>
                        <th className="p-3">هامش ربح الأدمن %</th>
                        <th className="p-3">الحالة</th>
                        <th className="p-3">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {merchants.map((m: any) => (
                        <tr key={m.id} className="hover:bg-slate-900/40 transition-colors">
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => openMerchantProfile(m.id)}
                              className="text-right hover:text-purple-300 transition-colors group block"
                              title="انقر لفتح بروفايل التاجر الشامل"
                            >
                              <div className="font-semibold text-foreground group-hover:text-purple-300 flex items-center gap-1.5">
                                <span>{m.profile?.full_name || "—"}</span>
                                <Eye className="w-3 h-3 text-slate-500 group-hover:text-purple-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                              </div>
                              <div className="text-slate-400 font-mono text-[11px]">
                                {m.email || m.profile?.phone || m.user_id}
                              </div>
                            </button>
                          </td>
                          <td className="p-3 text-center">
                            <select
                              value={m.profile?.region || "EG"}
                              onChange={(e) => handleChangeMerchantRegion(m.id, e.target.value)}
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-foreground outline-none focus:border-purple-400 cursor-pointer"
                              title="تغيير جنسية التاجر والعملة"
                            >
                              {MERCHANT_COUNTRIES.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.labelAr} ({c.currency})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-3 text-center font-mono">
                            <div className="font-bold text-emerald-300 text-sm">
                              ${formatDecimals3(m.balance_usd ?? m.balance_egp)} USD
                            </div>
                          </td>
                          <td className="p-3 text-center font-mono">
                            <div className={`font-bold text-sm ${Number(m.profit_usd || 0) > 0 ? "text-emerald-400" : "text-slate-400"}`}>
                              {Number(m.profit_usd || 0) > 0 ? `+$${formatDecimals3(m.profit_usd)}` : "$0.000"}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              ≈ {formatDecimals3(Number(m.profit_usd || 0) * (egpRate || 55))} ج.م
                            </div>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-purple-300">+{m.margin_percent}%</td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                m.is_active ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                              }`}
                            >
                              {m.is_active ? "مفعل" : "موقوف"}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-purple-500/40 bg-purple-950/30 text-purple-200 hover:bg-purple-900/50"
                                onClick={() => openMerchantProfile(m.id)}
                                title="عرض بروفايل التاجر والأسعار المخصصة"
                              >
                                <Eye className="w-3.5 h-3.5" /> البروفايل
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-cyan-600/50 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-900/50"
                                onClick={() => openAdjustBalance(m)}
                                title="تعديل الرصيد المباشر"
                              >
                                <Sliders className="w-3.5 h-3.5" /> تعديل الرصيد
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-emerald-600/50 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/60 font-semibold"
                                onClick={() => setCredit({ id: m.id, amount: "", note: "" })}
                                title="إيداع رصيد إضافي بالدولار"
                              >
                                <DollarSign className="w-3.5 h-3.5" /> شحن +
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700 hover:text-white"
                                onClick={() => setMarginEdit({ id: m.id, value: String(m.margin_percent || 0) })}
                                title="تعديل نسبة هامش ربح الأدمن"
                              >
                                الهامش
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className={`border-slate-700 ${
                                  m.is_active
                                    ? "bg-slate-800 text-amber-300 hover:bg-amber-950/40"
                                    : "bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/50"
                                }`}
                                onClick={() => toggleMerchantActive(m)}
                                title={m.is_active ? "إيقاف التاجر مؤقتاً" : "تفعيل التاجر"}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-rose-700/60 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 hover:text-white"
                                onClick={() => openDeleteMerchant(m)}
                                title="حذف حساب التاجر مع رسالة تأكيد"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {merchants.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-slate-400">
                            لا يوجد تجار مسجلون بعد — اضغط "إضافة تاجر جديد" أو "توليد تاجر تجريبي".
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* 2) Mobile Responsive Cards View (visible strictly on mobile screens < md) */}
                <div className="block md:hidden space-y-3">
                  {merchants.map((m: any) => {
                    const balanceUsd = formatDecimals3(m.balance_usd ?? m.balance_egp);
                    const merchantInitial = (m.profile?.full_name || m.email || "M").trim().charAt(0).toUpperCase();

                    return (
                      <div
                        key={m.id}
                        className="rounded-2xl border border-slate-800 bg-card p-3.5 space-y-3 shadow-md hover:border-purple-500/40 transition-all"
                      >
                        {/* Card Header: Avatar + Info + Status */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center font-bold text-sm text-purple-300 shrink-0">
                              {merchantInitial}
                            </div>
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => openMerchantProfile(m.id)}
                                className="text-right font-bold text-foreground hover:text-purple-300 transition-colors flex items-center gap-1.5 max-w-full"
                              >
                                <span className="truncate">{m.profile?.full_name || "تاجر بدون اسم"}</span>
                                <Eye className="w-3.5 h-3.5 text-purple-400 shrink-0 opacity-80" />
                              </button>
                              <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                                {m.email || m.profile?.phone || m.user_id}
                              </div>
                              {m.profile?.phone && m.email && (
                                <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                  {m.profile.phone}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Status Badge */}
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                m.is_active
                                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                                  : "bg-rose-500/15 border-rose-500/30 text-rose-300"
                              }`}
                            >
                              {m.is_active ? "مفعل" : "موقوف"}
                            </span>
                          </div>
                        </div>

                        {/* Card Key Metrics */}
                        <div className="grid grid-cols-4 gap-1.5 bg-background border border-slate-800/80 rounded-xl p-2.5 text-center">
                          {/* Balance */}
                          <div className="space-y-0.5">
                            <div className="text-[10px] text-slate-400">الرصيد</div>
                            <div className="font-extrabold text-emerald-300 font-mono text-xs leading-tight">
                              ${balanceUsd}
                            </div>
                            <div className="text-[9px] text-slate-500 font-mono leading-tight">
                              USD
                            </div>
                          </div>

                          {/* Profit from Merchant */}
                          <div className="space-y-0.5 border-x border-slate-800 px-0.5">
                            <div className="text-[10px] text-slate-400">أرباحي منه</div>
                            <div className={`font-extrabold font-mono text-xs leading-tight ${Number(m.profit_usd || 0) > 0 ? "text-emerald-400" : "text-slate-400"}`}>
                              {Number(m.profit_usd || 0) > 0 ? `+$${formatDecimals3(m.profit_usd)}` : "$0.00"}
                            </div>
                            <div className="text-[9px] text-slate-500 font-mono leading-tight">
                              USD
                            </div>
                          </div>

                          {/* Admin Margin */}
                          <div className="space-y-0.5 border-l border-slate-800 px-0.5">
                            <div className="text-[10px] text-slate-400">الهامش</div>
                            <div className="font-extrabold text-purple-300 font-mono text-xs leading-tight">
                              +{m.margin_percent || 0}%
                            </div>
                            <button
                              type="button"
                              onClick={() => setMarginEdit({ id: m.id, value: String(m.margin_percent || 0) })}
                              className="text-[9px] text-purple-400 hover:text-purple-300 underline leading-tight block mx-auto"
                            >
                              تعديل
                            </button>
                          </div>

                          {/* Nationality & Currency */}
                          <div className="space-y-0.5 flex flex-col justify-center">
                            <div className="text-[10px] text-slate-400">الدولة / العملة</div>
                            <select
                              value={m.profile?.region || "EG"}
                              onChange={(e) => handleChangeMerchantRegion(m.id, e.target.value)}
                              className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-[9px] text-foreground outline-none focus:border-purple-400 w-full text-center cursor-pointer"
                              title="تغيير جنسية التاجر والعملة"
                            >
                              {MERCHANT_COUNTRIES.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.labelAr} ({c.currency})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Primary Touch Actions */}
                        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs border-emerald-600/50 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/60 font-semibold flex items-center justify-center gap-1"
                            onClick={() => setCredit({ id: m.id, amount: "", note: "" })}
                          >
                            <DollarSign className="w-3.5 h-3.5" /> شحن +
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs border-cyan-600/50 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-900/50 flex items-center justify-center gap-1"
                            onClick={() => openAdjustBalance(m)}
                          >
                            <Sliders className="w-3.5 h-3.5" /> الرصيد
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs border-purple-500/40 bg-purple-950/30 text-purple-200 hover:bg-purple-900/50 flex items-center justify-center gap-1"
                            onClick={() => openMerchantProfile(m.id)}
                          >
                            <Eye className="w-3.5 h-3.5" /> البروفايل
                          </Button>
                        </div>

                        {/* Secondary Actions Bar */}
                        <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80 text-xs">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-[11px] text-slate-300 hover:text-white hover:bg-slate-800"
                            onClick={() => setMarginEdit({ id: m.id, value: String(m.margin_percent || 0) })}
                          >
                            <Pencil className="w-3 h-3 text-purple-400 ml-1" /> ضبط الهامش
                          </Button>

                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className={`h-7 px-2 text-[11px] ${
                                m.is_active
                                  ? "text-amber-300 hover:bg-amber-950/30"
                                  : "text-emerald-300 hover:bg-emerald-950/30"
                              }`}
                              onClick={() => toggleMerchantActive(m)}
                              title={m.is_active ? "إيقاف التاجر مؤقتاً" : "تفعيل التاجر"}
                            >
                              <Power className="w-3 h-3 ml-1" />
                              {m.is_active ? "إيقاف" : "تفعيل"}
                            </Button>

                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-[11px] text-rose-300 hover:bg-rose-950/30 hover:text-rose-200"
                              onClick={() => openDeleteMerchant(m)}
                              title="حذف حساب التاجر"
                            >
                              <Trash2 className="w-3 h-3 ml-1" /> حذف
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {merchants.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400 space-y-2">
                      <Users className="w-8 h-8 text-slate-600 mx-auto" />
                      <div>لا يوجد تجار مسجلون يطابقون البحث</div>
                      <div className="text-[11px] text-slate-500">اضغط "إضافة تاجر جديد" أو "توليد تاجر تجريبي" للبدء.</div>
                    </div>
                  )}
                </div>

                {/* Pagination Controls */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs border-t border-slate-800/80">
                  <div className="text-slate-400 text-center sm:text-right">
                    عرض صفحة <span className="font-mono font-bold text-foreground">{mPage}</span> من إجمالي{" "}
                    <span className="font-mono font-bold text-foreground">{mTotalPages}</span> صفحة
                  </div>
                  <div className="flex items-center justify-center gap-1.5 w-full sm:w-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 h-8 px-3 text-xs flex-1 sm:flex-initial"
                      disabled={mPage <= 1}
                      onClick={() => token && loadMerchants(token, mPage - 1, mQuery)}
                    >
                      السابق
                    </Button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, mTotalPages) }, (_, i) => {
                        let p = i + 1;
                        if (mTotalPages > 5) {
                          if (mPage > 3) p = mPage - 2 + i;
                          if (p > mTotalPages) p = mTotalPages - (4 - i);
                        }
                        return (
                          <button
                            key={p}
                            onClick={() => token && loadMerchants(token, p, mQuery)}
                            className={`h-8 w-8 rounded-lg text-xs font-mono font-bold transition-colors ${
                              p === mPage
                                ? "bg-purple-600 text-white shadow-sm"
                                : "bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800"
                            }`}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 h-8 px-3 text-xs flex-1 sm:flex-initial"
                      disabled={mPage >= mTotalPages}
                      onClick={() => token && loadMerchants(token, mPage + 1, mQuery)}
                    >
                      التالي
                    </Button>
                  </div>
                </div>
              </div>
                  </>
                )}

                {/* Comprehensive Operations & Transactions Log */}
                {adminSection === "orders" && (
              <div className="rounded-2xl border border-slate-800 bg-card p-3.5 sm:p-5 space-y-4">
                {/* 1. Header & Live Refresh */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-extrabold flex items-center gap-2 text-base sm:text-lg text-foreground">
                      <History className="w-5 h-5 text-cyan-400" />
                      <span>سجل العمليات والطلبات (Operations Log)</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      متابعة فورية لكافة عمليات الشحن، الربح المحقق، أكواد السيرفر، وحسابات اللاعبين والتجار
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span className="text-xs bg-slate-800/80 border border-slate-700/80 px-2.5 py-1 rounded-lg text-slate-300">
                      معروض <strong className="text-cyan-300 font-mono">{filteredOrders.length}</strong> من{" "}
                      <strong className="text-foreground font-mono">{orders.length}</strong>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 h-8 px-2.5 text-xs gap-1.5"
                      disabled={refreshingOrders || !token}
                      onClick={() => token && loadOrders(token)}
                      title="تحديث العمليات"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshingOrders ? "animate-spin text-cyan-400" : ""}`} />
                      <span className="hidden sm:inline">تحديث</span>
                    </Button>
                  </div>
                </div>

                {/* 3. Search & Multi-filter Controls */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input
                        placeholder="بحث برقم الطلب (ORD)، ID اللاعب، السيرفر، الإيميل، اللعبة، أو رقم المرجع..."
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        className={`pr-9 pl-8 h-9 text-xs sm:text-sm ${DARK_INPUT}`}
                      />
                      {orderSearch && (
                        <button
                          onClick={() => setOrderSearch("")}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {/* Status filter */}
                    <div className="flex items-center gap-1 bg-card p-1 rounded-xl border border-slate-800">
                      {[
                        { id: "all", label: "كافة الحالات" },
                        { id: "success", label: "ناجح" },
                        { id: "failed", label: "فشل" },
                        { id: "processing", label: "قيد التنفيذ" },
                      ].map((st) => (
                        <button
                          key={st.id}
                          onClick={() => setOrderStatusFilter(st.id)}
                          className={`px-2.5 py-1 rounded-lg transition-colors font-medium text-[11px] sm:text-xs ${
                            orderStatusFilter === st.id
                              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                              : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    {/* Game filter */}
                    <div className="flex items-center gap-1 bg-card p-1 rounded-xl border border-slate-800 overflow-x-auto scrollbar-none">
                      {[
                        { id: "all", label: "كافة الألعاب" },
                        { id: "mlbb", label: "Mobile Legends" },
                        { id: "pubg", label: "PUBG" },
                        { id: "freefire", label: "Free Fire" },
                        { id: "hok", label: "Honor of Kings" },
                      ].map((gf) => (
                        <button
                          key={gf.id}
                          onClick={() => setOrderGameFilter(gf.id)}
                          className={`px-2.5 py-1 rounded-lg transition-colors font-medium text-[11px] sm:text-xs whitespace-nowrap ${
                            orderGameFilter === gf.id
                              ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                              : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {gf.label}
                        </button>
                      ))}
                    </div>

                    {/* Type filter */}
                    <div className="flex items-center gap-1 bg-card p-1 rounded-xl border border-slate-800">
                      {[
                        { id: "all", label: "الكل" },
                        { id: "merchant", label: "تجار B2B" },
                        { id: "customer", label: "عملاء قطاعي" },
                      ].map((tf) => (
                        <button
                          key={tf.id}
                          onClick={() => setOrderTypeFilter(tf.id)}
                          className={`px-2.5 py-1 rounded-lg transition-colors font-medium text-[11px] sm:text-xs ${
                            orderTypeFilter === tf.id
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {tf.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Desktop Table View (hidden on small screens) */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-800 max-h-[460px] overflow-y-auto">
                  <table className="w-full text-xs min-w-[840px]">
                    <thead className="bg-card text-slate-300 sticky top-0 z-10 border-b border-slate-800">
                      <tr>
                        <th className="p-3 text-right">المرجع / التاريخ</th>
                        <th className="p-3 text-right">نوع الحساب / العميل</th>
                        <th className="p-3 text-right">اللعبة / اللاعب</th>
                        <th className="p-3 text-right">الباقة المشحونة</th>
                        <th className="p-3 text-center">الماليات (بيع / تكلفة / ربح)</th>
                        <th className="p-3 text-center">الحالة / رقم مرجع السيرفر</th>
                        <th className="p-3 text-center">تفاصيل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {ordersPag.paginatedItems.map((o: any) => {
                        const gameInfo = getOrderGameInfo(o.game_id);
                        const firstItem = Array.isArray(o.items) && o.items[0];
                        const itemCount = Array.isArray(o.items) ? o.items.length : 0;
                        const isComp = Boolean(
                          firstItem?.is_composite ||
                          (Array.isArray(firstItem?.components) && firstItem?.components.length > 0)
                        );
                        const profit = Number(o.profit_egp ?? (Number(o.total_egp || 0) - Number(o.cost_egp || 0)));
                        const profitUsd = Number(o.profit_usd ?? (Number(o.total_usd || 0) - Number(o.total_cost_usd || 0)));

                        return (
                          <tr key={o.id} className="hover:bg-slate-900/50 transition-colors">
                            {/* Ref & Date */}
                            <td className="p-3 text-right">
                              <div className="flex items-center gap-1.5 font-mono text-cyan-300 font-bold">
                                <span>{o.order_ref}</span>
                                <CopyButton text={o.order_ref} />
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />
                                <span>{formatOrderDate(o.created_at)}</span>
                              </div>
                            </td>

                            {/* Account Type / Email */}
                            <td className="p-3 text-right">
                              {o.is_merchant || o.merchant_id ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                    تاجر B2B
                                  </span>
                                  <div className="text-slate-200 font-medium truncate max-w-[140px]" title={o.merchant_email || o.merchant_name}>
                                    {o.merchant_name || o.merchant_email || "تاجر معتمد"}
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                    عميل متجر
                                  </span>
                                  <div className="text-slate-300 text-[11px] truncate max-w-[140px]" title={o.customer_email || o.customer_phone}>
                                    {o.customer_email || o.customer_phone || "عميل مباشر"}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Game & Player */}
                            <td className="p-3 text-right">
                              <div className="flex items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${gameInfo.color}`}>
                                  {gameInfo.name}
                                </span>
                                {o.region && (
                                  <span className="text-[10px] text-slate-400 uppercase font-mono">
                                    ({o.region})
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex items-center gap-1 font-mono text-slate-200">
                                <span className="text-slate-400">ID:</span>
                                <span className="font-bold text-foreground">{o.player_id}</span>
                                {o.zone_id && (
                                  <span className="text-slate-400 text-[11px]">({o.zone_id})</span>
                                )}
                                <CopyButton text={o.zone_id ? `${o.player_id} ${o.zone_id}` : o.player_id} />
                              </div>
                            </td>

                            {/* Package */}
                            <td className="p-3 text-right">
                              <div className="font-semibold text-slate-100 max-w-[180px] truncate" title={firstItem?.name || "باقة شحن"}>
                                {firstItem?.name || "باقة شحن"}
                                {itemCount > 1 && (
                                  <span className="mr-1 text-[10px] text-cyan-400 font-bold">
                                    +{itemCount - 1} إضافي
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {isComp ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                    <Layers className="w-2.5 h-2.5" /> باقة مجمعة
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">باقة قياسية</span>
                                )}
                                {firstItem?.diamonds > 0 && (
                                  <span className="text-[10px] font-mono text-cyan-300">
                                    {firstItem.diamonds + (firstItem.bonus_diamonds || 0)} 💎
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Financials */}
                            <td className="p-3 text-center">
                              <div className="font-mono font-bold text-foreground">
                                {o.total_usd ? `$${formatDecimals3(o.total_usd)}` : `${Number(o.total_egp || 0).toLocaleString()} ج.م`}
                              </div>
                              {o.total_usd ? (
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {Number(o.total_egp || 0).toLocaleString()} ج.م
                                </div>
                              ) : null}
                              <div className="text-[10px] text-slate-400 font-mono">
                                تكلفة: ${Number(o.total_cost_usd || 0).toFixed(3)}
                              </div>
                              <div
                                className={`text-[10px] font-mono font-bold mt-0.5 ${
                                  profitUsd > 0
                                    ? "text-emerald-400"
                                    : profitUsd < 0
                                      ? "text-rose-400"
                                      : "text-slate-400"
                                }`}
                              >
                                {profitUsd > 0
                                  ? `+$${profitUsd.toFixed(3)} USD`
                                  : profitUsd < 0
                                    ? `-$${Math.abs(profitUsd).toFixed(3)} USD`
                                    : "$0.000 ربح"}
                              </div>
                            </td>

                            {/* Status & Fazer */}
                            <td className="p-3 text-center">
                              <div className="flex flex-col items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                    o.status === "success"
                                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                      : o.status === "failed"
                                        ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  }`}
                                >
                                  {o.status === "success" && <CheckCircle className="w-3 h-3 text-emerald-400" />}
                                  {o.status === "failed" && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                                  {o.status !== "success" && o.status !== "failed" && <Clock className="w-3 h-3 text-amber-400" />}
                                  <span>
                                    {o.status === "success" ? "ناجح (100%)" : o.status === "failed" ? "فشل" : "معلق (50%)"}
                                  </span>
                                </span>
                                {/* Progress track */}
                                <div className="w-16 bg-slate-950 rounded-full h-1 border border-slate-800 overflow-hidden" title={o.status === "success" ? "مكتمل 100%" : o.status === "failed" ? "فشلت العملية" : "قيد المعالجة 50%"}>
                                  <div
                                    className={`h-full rounded-full ${
                                      o.status === "success"
                                        ? "bg-emerald-400 w-full"
                                        : o.status === "failed"
                                        ? "bg-rose-500 w-full"
                                        : "bg-amber-400 w-1/2 animate-pulse"
                                    }`}
                                  />
                                </div>
                                {o.fazer_transaction_id && (
                                  <div className="flex items-center gap-1 font-mono text-[9px] text-slate-400">
                                    <span className="truncate max-w-[90px]" title={o.fazer_transaction_id}>
                                      {o.fazer_transaction_id}
                                    </span>
                                    <CopyButton text={o.fazer_transaction_id} />
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Action */}
                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {(o.status === "processing" || o.status === "pending") && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 animate-pulse"
                                    title="يتم تحديث ومزامنة الحالة تلقائياً"
                                  >
                                    <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                                    <span>مزامنة تلقائية</span>
                                  </span>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedOrderDetails(o)}
                                  className="border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 h-7 px-2.5 text-xs gap-1"
                                >
                                  <Eye className="w-3 h-3 text-cyan-400" />
                                  <span>تفاصيل</span>
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredOrders.length === 0 && (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-slate-400">
                            لا توجد عمليات تطابق البحث أو الفلاتر المحددة.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* 5. Mobile Cards View (shown on mobile, hidden on desktop) */}
                <div className="md:hidden space-y-3">
                  {ordersPag.paginatedItems.map((o: any) => {
                    const gameInfo = getOrderGameInfo(o.game_id);
                    const firstItem = Array.isArray(o.items) && o.items[0];
                    const itemCount = Array.isArray(o.items) ? o.items.length : 0;
                    const isComp = Boolean(
                      firstItem?.is_composite ||
                      (Array.isArray(firstItem?.components) && firstItem?.components.length > 0)
                    );
                    const profit = Number(o.profit_egp ?? (Number(o.total_egp || 0) - Number(o.cost_egp || 0)));
                    const profitUsd = Number(o.profit_usd ?? (Number(o.total_usd || 0) - Number(o.total_cost_usd || 0)));

                    return (
                      <div
                        key={o.id}
                        className="rounded-xl border border-slate-800 bg-card/90 p-3.5 space-y-2.5 transition-colors"
                      >
                        {/* Top Bar: Ref & Status */}
                        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                          <div className="flex items-center gap-1.5 font-mono text-cyan-300 font-bold text-xs">
                            <span>{o.order_ref}</span>
                            <CopyButton text={o.order_ref} />
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              o.status === "success"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : o.status === "failed"
                                  ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                            }`}
                          >
                            {o.status === "success" && <CheckCircle className="w-2.5 h-2.5" />}
                            {o.status === "failed" && <AlertTriangle className="w-2.5 h-2.5" />}
                            {o.status !== "success" && o.status !== "failed" && <Clock className="w-2.5 h-2.5" />}
                            <span>{o.status === "success" ? "ناجح (100%)" : o.status === "failed" ? "فشل" : "معلق (50%)"}</span>
                          </span>
                        </div>

                        {/* Order Progress Line */}
                        <div className="w-full bg-slate-950 rounded-full h-1 border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              o.status === "success"
                                ? "bg-emerald-400 w-full"
                                : o.status === "failed"
                                ? "bg-rose-500 w-full"
                                : "bg-amber-400 w-1/2 animate-pulse"
                            }`}
                          />
                        </div>

                        {/* Account & Time */}
                        <div className="flex items-center justify-between text-xs">
                          <div>
                            {o.is_merchant || o.merchant_id ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                تاجر B2B • {o.merchant_name || o.merchant_email || "معتمد"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                عميل متجر • {o.customer_email || "مباشر"}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {formatOrderDate(o.created_at)}
                          </div>
                        </div>

                        {/* Game & Player */}
                        <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2 text-xs flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${gameInfo.color}`}>
                              {gameInfo.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 font-mono text-slate-200">
                            <span className="text-slate-400 text-[11px]">ID:</span>
                            <span className="font-bold text-foreground">{o.player_id}</span>
                            {o.zone_id && (
                              <span className="text-slate-400 text-[11px]">({o.zone_id})</span>
                            )}
                            <CopyButton text={o.zone_id ? `${o.player_id} ${o.zone_id}` : o.player_id} />
                          </div>
                        </div>

                        {/* Package Info */}
                        <div className="text-xs">
                          <div className="font-semibold text-slate-100 flex items-center justify-between">
                            <span className="truncate">{firstItem?.name || "باقة شحن"}</span>
                            {isComp && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                <Layers className="w-2.5 h-2.5" /> مجمعة
                              </span>
                            )}
                          </div>
                          {itemCount > 1 && (
                            <div className="text-[10px] text-cyan-400 mt-0.5">
                              +{itemCount - 1} عناصر أخرى في نفس الطلب
                            </div>
                          )}
                        </div>

                        {/* Financials Row */}
                        <div className="grid grid-cols-3 gap-1.5 bg-slate-900/60 p-2 rounded-lg text-center font-mono text-xs">
                          <div>
                            <div className="text-[10px] text-slate-400">سعر البيع</div>
                            <div className="font-bold text-foreground mt-0.5">
                              {o.total_usd ? `$${formatDecimals3(o.total_usd)}` : `${Number(o.total_egp || 0)} ج.م`}
                            </div>
                            {o.total_usd && (
                              <div className="text-[9px] text-slate-400">{Number(o.total_egp || 0)} ج.م</div>
                            )}
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">التكلفة</div>
                            <div className="text-purple-300 mt-0.5">${Number(o.total_cost_usd || 0).toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">صافي الربح</div>
                            <div className={`font-bold mt-0.5 ${profitUsd > 0 ? "text-emerald-400" : profitUsd < 0 ? "text-rose-400" : "text-slate-400"}`}>
                              {profitUsd > 0 ? `+$${profitUsd.toFixed(3)}` : profitUsd < 0 ? `-$${Math.abs(profitUsd).toFixed(3)}` : "$0.00"}
                            </div>
                          </div>
                        </div>

                        {/* Action buttons: Sync & Details */}
                        <div className="flex items-center gap-2">
                          {(o.status === "processing" || o.status === "pending") && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 animate-pulse shrink-0">
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              <span>مزامنة تلقائية ⚡</span>
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedOrderDetails(o)}
                            className="flex-1 border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 h-8 text-xs gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5 text-cyan-400" />
                            <span>عرض تفاصيل العملية</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  {filteredOrders.length === 0 && (
                    <div className="rounded-xl border border-slate-800 bg-card p-6 text-center text-slate-400 text-xs">
                      لا توجد عمليات تطابق البحث أو الفلاتر المحددة.
                    </div>
                  )}
                </div>
                <AdminPagination
                  page={ordersPag.page}
                  totalPages={ordersPag.totalPages}
                  totalItems={ordersPag.totalItems}
                  startIndex={ordersPag.startIndex}
                  endIndex={ordersPag.endIndex}
                  pageSize={ordersPag.pageSize}
                  onPageChange={ordersPag.setPage}
                  onPageSizeChange={ordersPag.setPageSize}
                />
              </div>
                )}

                {/* Star Light gift orders (WhatsApp-handled) */}
                {adminSection === "starlight" && <StarlightOrdersPanel />}

                {/* Finance: P&L, expenses, transfers, treasury (USD) */}
                {adminSection === "finance" && <FinancePanel />}

                {/* Filterable packages table */}
                {adminSection === "packages" && (
              <div className="rounded-2xl border border-slate-800 bg-card p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <h2 className="font-bold flex items-center gap-2 text-sm sm:text-base">
                  <Package className="w-4 h-4 text-primary" /> الباقات المتزامنة ({filteredAdminPackages.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={doSync} disabled={syncing}>
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} /> مزامنة
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    onClick={() => setFazerExplorerOpen(true)}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> ألعاب API
                  </Button>
                  <div className="relative w-full sm:w-56">
                    <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <Input
                      placeholder="بحث بالاسم أو الكود..."
                      value={pkgSearch}
                      onChange={(e) => setPkgSearch(e.target.value)}
                      className={`pr-8 h-8 text-xs ${DARK_INPUT}`}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {["all", "mlbb", "pubg", "freefire", "hok"].map((g) => (
                      <button
                        key={g}
                        onClick={() => setPkgGameFilter(g)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase ${
                          pkgGameFilter === g
                            ? "bg-cyan-600 text-white"
                            : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {g === "all" ? "الكل" : g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-800 max-h-[420px]">
                <table className="w-full text-xs min-w-[760px]">
                  <thead className="bg-card text-slate-300 sticky top-0">
                    <tr>
                      <th className="p-2.5 text-right">اللعبة</th>
                      <th className="p-2.5 text-right">الباقة</th>
                      <th className="p-2.5">Offer ID</th>
                      <th className="p-2.5">تكلفة $</th>
                      <th className="p-2.5">سعر البيع (ج.م)</th>
                      <th className="p-2.5">أساس التاجر (ج.م)</th>
                      <th className="p-2.5">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {adminPkgsPag.paginatedItems.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-900/40">
                        <td className="p-2.5 text-right uppercase font-bold text-slate-300">{p.gameId}</td>
                        <td className="p-2.5 text-right text-foreground font-medium">{p.name}</td>
                        <td className="p-2.5 text-center font-mono text-[11px] text-slate-400">{p.offerId}</td>
                        <td className="p-2.5 text-center font-mono font-bold text-amber-300">${p.costUsd || 0}</td>
                        <td className="p-2.5 text-center font-mono text-emerald-300">{p.retailPriceEgp} ج.م</td>
                        <td className="p-2.5 text-center font-mono text-purple-300">{p.merchantBasePriceEgp} ج.م</td>
                        <td className="p-2.5 text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-[11px] border-cyan-500/40 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-900/60 font-semibold gap-1"
                            onClick={() => openEditPkg(p)}
                          >
                            <Pencil className="w-3 h-3" /> تعديل
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {filteredAdminPackages.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-400">
                          لا توجد باقات مطابقة للبحث أو الفلتر.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <AdminPagination
                page={adminPkgsPag.page}
                totalPages={adminPkgsPag.totalPages}
                totalItems={adminPkgsPag.totalItems}
                startIndex={adminPkgsPag.startIndex}
                endIndex={adminPkgsPag.endIndex}
                pageSize={adminPkgsPag.pageSize}
                onPageChange={adminPkgsPag.setPage}
                onPageSizeChange={adminPkgsPag.setPageSize}
              />
              </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />

      {/* Create Merchant Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md bg-card border border-purple-500/40 text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <UserPlus className="w-4 h-4 text-purple-400" /> إنشاء حساب تاجر جديد
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-300 font-semibold">البريد الإلكتروني *</label>
              <Input
                type="email"
                placeholder="merchant@example.com"
                value={newMerchant.email}
                onChange={(e) => setNewMerchant((s) => ({ ...s, email: e.target.value }))}
                className={`mt-1 ${DARK_INPUT}`}
              />
            </div>
            <div>
              <label className="text-slate-300 font-semibold">كلمة المرور *</label>
              <div className="flex gap-2 mt-1">
                <Input
                  type="text"
                  placeholder="6 أحرف على الأقل"
                  value={newMerchant.password}
                  onChange={(e) => setNewMerchant((s) => ({ ...s, password: e.target.value }))}
                  className={`font-mono ${DARK_INPUT}`}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 shrink-0"
                  onClick={() => setNewMerchant((s) => ({ ...s, password: generateTempPassword() }))}
                >
                  توليد
                </Button>
              </div>
            </div>
            <div>
              <label className="text-slate-300 font-semibold">جنسية التاجر (لتحويل الأسعار تلقائياً لعملته)</label>
              <select
                value={newMerchant.region}
                onChange={(e) => setNewMerchant((s) => ({ ...s, region: e.target.value }))}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none ${DARK_INPUT}`}
              >
                {MERCHANT_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.labelAr} — {c.currency} ({c.symbolAr})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-300 font-semibold">اسم التاجر</label>
                <Input
                  placeholder="أحمد للتجارة"
                  value={newMerchant.fullName}
                  onChange={(e) => setNewMerchant((s) => ({ ...s, fullName: e.target.value }))}
                  className={`mt-1 ${DARK_INPUT}`}
                />
              </div>
              <div>
                <label className="text-slate-300 font-semibold">الهاتف</label>
                <Input
                  placeholder="010..."
                  value={newMerchant.phone}
                  onChange={(e) => setNewMerchant((s) => ({ ...s, phone: e.target.value }))}
                  className={`mt-1 ${DARK_INPUT}`}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-300 font-semibold">هامش ربح الأدمن % (فوق التكلفة)</label>
                <Input
                  type="number"
                  step="0.5"
                  value={newMerchant.marginPercent}
                  onChange={(e) => setNewMerchant((s) => ({ ...s, marginPercent: e.target.value }))}
                  className={`mt-1 font-mono ${DARK_INPUT}`}
                />
              </div>
              <div>
                <label className="text-slate-300 font-semibold">رصيد افتتاحي ($ USD)</label>
                <Input
                  type="number"
                  step="any"
                  value={newMerchant.initialBalanceUsd}
                  onChange={(e) => setNewMerchant((s) => ({ ...s, initialBalanceUsd: e.target.value }))}
                  className={`mt-1 font-mono ${DARK_INPUT}`}
                />
                <div className="text-[10px] text-slate-400 mt-1 font-mono">
                  ≈ {(Math.round((Number(newMerchant.initialBalanceUsd) || 0) * (egpRate || 50) * 100) / 100).toLocaleString("en-US")} ج.م
                </div>
              </div>
            </div>
            <Button
              className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold h-10"
              disabled={creatingMerchant || !newMerchant.email.trim() || newMerchant.password.length < 6}
              onClick={() => handleCreateMerchant(false)}
            >
              {creatingMerchant ? "جارٍ الإنشاء..." : "إنشاء وتفعيل الحساب الآن"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Credit Merchant Modal */}
      <Dialog open={!!credit} onOpenChange={(o) => !o && setCredit(null)}>
        <DialogContent className="max-w-sm bg-card border border-slate-700 text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-400" /> شحن رصيد تاجر بالدولار ($ USD)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-300 font-semibold mb-1 block">المبلغ بالدولار ($ USD) *</label>
              <Input
                type="number"
                step="any"
                placeholder="مثال: 50"
                value={credit?.amount || ""}
                onChange={(e) => setCredit((c) => (c ? { ...c, amount: e.target.value } : c))}
                className={`font-mono text-base ${DARK_INPUT}`}
                autoFocus
              />
            </div>

            {/* Live conversion preview */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between text-slate-300">
                <span>سعر الدولار المعتمد:</span>
                <span className="font-mono font-bold text-amber-300">{egpRate} ج.م / $</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>المعادل المضاف للمحفظة:</span>
                <span className="font-mono font-bold text-emerald-300">
                  {credit?.amount && Number(credit.amount) > 0
                    ? (Math.round(Number(credit.amount) * (egpRate || 50) * 100) / 100).toLocaleString("en-US")
                    : "0"}{" "}
                  ج.م
                </span>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300 font-semibold mb-1 block">ملاحظة المعاملة (اختياري)</label>
              <Input
                placeholder="مثال: شحن رصيد بالدولار عن طريق باينانس"
                value={credit?.note || ""}
                onChange={(e) => setCredit((c) => (c ? { ...c, note: e.target.value } : c))}
                className={DARK_INPUT}
              />
            </div>

            <div>
              <label className="text-xs text-slate-300 font-semibold mb-1 block">الفلوس وصلت على حساب (للخزنة)</label>
              <select
                value={creditAccountId}
                onChange={(e) => setCreditAccountId(e.target.value)}
                className="w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                <option value="">بدون تسجيل في الخزنة</option>
                {financeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {financeAccounts.length === 0 && (
                <p className="text-[10px] text-slate-500 mt-1">
                  أضف حساباتك (فودافون كاش، باينانس...) من قسم الحسابات تحت.
                </p>
              )}
            </div>

            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              disabled={!credit?.amount || Number(credit.amount) <= 0}
              onClick={submitCredit}
            >
              تأكيد شحن ${Number(credit?.amount || 0)} USD
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Margin Modal */}
      <Dialog open={!!marginEdit} onOpenChange={(o) => !o && setMarginEdit(null)}>
        <DialogContent className="max-w-sm bg-card border border-slate-700 text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground">تعديل هامش ربح الأدمن (%)</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5">
            <p className="text-[11px] text-slate-400">
              نسبة الربح التي يربحها المتجر فوق سعر التكلفة من طلبات هذا التاجر (مثال: 5 تعني بيع الباقة بسعر التكلفة + 5%).
            </p>
            <Input
              type="number"
              step="0.5"
              placeholder="هامش ربح الأدمن %"
              value={marginEdit?.value || ""}
              onChange={(e) => setMarginEdit((m) => (m ? { ...m, value: e.target.value } : m))}
              className={DARK_INPUT}
            />
            <Button className="w-full bg-purple-700 hover:bg-purple-600 text-white font-bold" onClick={submitMargin}>
              حفظ الهامش
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Package Price Modal */}
      <Dialog open={!!editingPkg} onOpenChange={(o) => !o && setEditingPkg(null)}>
        <DialogContent className="max-w-md bg-card border border-cyan-500/40 text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <Pencil className="w-4 h-4 text-cyan-400" /> تعديل سعر وتفاصيل الباقة
            </DialogTitle>
          </DialogHeader>
          {editingPkg && (
            <div className="space-y-3.5 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-sm">{editingPkg.name}</span>
                  <span className="uppercase font-mono font-bold text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded text-[10px] border border-cyan-500/30">
                    {editingPkg.gameId}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  Offer ID: <span className="text-slate-300">{editingPkg.offerId}</span>
                </div>
                {editingPkg.diamonds > 0 && (
                  <div className="text-[11px] text-slate-400">
                    القيمة: <b className="text-amber-300">{editingPkg.diamonds}</b> ماسة / شدة
                  </div>
                )}
              </div>

              <div>
                <label className="text-slate-300 font-semibold block mb-1">
                  سعر التكلفة الأساسي بالدولار ($ USD) *
                </label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="مثال: 1.33"
                  value={editCostUsd}
                  onChange={(e) => setEditCostUsd(e.target.value)}
                  className={`font-mono text-sm ${DARK_INPUT}`}
                />
              </div>

              {/* Live preview of retail and merchant prices */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-center">
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-400">سعر البيع للجمهور (+15%):</div>
                  <div className="text-sm font-black font-mono text-emerald-300">
                    {calcRetailPriceEgp(Number(editCostUsd) || 0, egpRate)} ج.م
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-400">أساس سعر التجار (+5%):</div>
                  <div className="text-sm font-black font-mono text-purple-300">
                    {calcMerchantBasePriceEgp(Number(editCostUsd) || 0, egpRate)} ج.م
                  </div>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-semibold block mb-1">
                  اسم الباقة (اختياري)
                </label>
                <Input
                  type="text"
                  value={editPkgName}
                  onChange={(e) => setEditPkgName(e.target.value)}
                  placeholder="اسم الباقة"
                  className={DARK_INPUT}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1 border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                  onClick={() => setEditingPkg(null)}
                >
                  إلغاء
                </Button>
                <Button
                  className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold"
                  onClick={submitPackagePrice}
                  disabled={savingPkg || !editCostUsd}
                >
                  {savingPkg ? "جارٍ الحفظ..." : "حفظ السعر الجديد"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Per-Merchant Package Price Modal */}
      <Dialog open={!!editingMerchantPkg} onOpenChange={(o) => !o && setEditingMerchantPkg(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-md max-h-[92vh] overflow-y-auto bg-card border border-amber-500/40 text-slate-100 rounded-2xl p-4 sm:p-6 shadow-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-foreground flex items-center gap-2 text-sm sm:text-base font-bold pl-7">
              <Pencil className="w-4 h-4 text-amber-400 shrink-0" />
              <span>تحديد سعر خاص للباقة بالدولار ($ USD)</span>
            </DialogTitle>
            <div className="text-[11px] text-slate-400">
              التاجر: <strong className="text-slate-200">{profileData?.merchant?.profile?.full_name || profileData?.merchant?.email}</strong>
            </div>
          </DialogHeader>
          {editingMerchantPkg && (
            <div className="space-y-3.5 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-foreground text-xs sm:text-sm">{editingMerchantPkg.name}</span>
                  <span className="uppercase font-mono font-bold text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded text-[10px] border border-amber-500/30">
                    {editingMerchantPkg.gameId}
                  </span>
                </div>
                {editingMerchantPkg.diamonds > 0 && (
                  <div className="text-[11px] text-slate-400 font-mono">
                    القيمة: <b className="text-amber-300">{editingMerchantPkg.diamonds}</b> ماسة / شدة
                  </div>
                )}
              </div>

              {/* Wholesale cost vs Standard Merchant Price */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-center text-xs">
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-400">تكلفة الجملة:</div>
                  <div className="text-sm font-bold font-mono text-slate-200">
                    ${formatDecimals3(editingMerchantPkg.costUsd)}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    ({formatDecimals3(editingMerchantPkg.costEgp)} ج.م)
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-400">
                    السعر التلقائي (بالهامش {profileData?.merchant?.margin_percent || 0}%):
                  </div>
                  <div className="text-sm font-bold font-mono text-purple-300">
                    ${formatDecimals3(editingMerchantPkg.standardMerchantUsd || (editingMerchantPkg.merchantPriceEgp / (profileData?.egpRate || 50)))}
                  </div>
                  <div className="text-[10px] text-purple-400/80 font-mono">
                    ({formatDecimals3(editingMerchantPkg.standardMerchantPriceEgp || editingMerchantPkg.merchantPriceEgp)} ج.م)
                  </div>
                </div>
              </div>

              <div>
                <label className="text-slate-200 font-semibold block mb-1 text-xs">
                  سعر التاجر المخصص بالدولار ($ USD) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm pointer-events-none font-bold">
                    $
                  </span>
                  <Input
                    type="number"
                    step="any"
                    placeholder="مثال: 1.39"
                    value={customPriceInput}
                    onChange={(e) => setCustomPriceInput(e.target.value)}
                    className={`font-mono text-sm pl-7 pr-3 ${DARK_INPUT}`}
                    dir="ltr"
                    autoFocus
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  أدخل السعر بالدولار ($)، وسيتم حفظه وتطبيقه على هذا التاجر فقط وتحويله بسعر الصرف الحالي ({formatDecimals3(profileData?.egpRate || 50)} ج.م / $).
                </p>
              </div>

              {/* Live calculation for custom USD price */}
              {Number(customPriceInput) > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>المعادل للتاجر بالجنيه:</span>
                    <span className="font-mono font-bold text-amber-300">
                      ≈ {formatDecimals3(Number(customPriceInput) * (profileData?.egpRate || 50))} ج.م
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>صافي ربح المتجر من الباقة:</span>
                    <span
                      className={`font-mono font-bold ${
                        Number(customPriceInput) >= editingMerchantPkg.costUsd ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {Number(customPriceInput) >= editingMerchantPkg.costUsd ? "+" : ""}
                      ${formatDecimals3(Number(customPriceInput) - editingMerchantPkg.costUsd)} USD
                      {" "}
                      ({formatDecimals3((Number(customPriceInput) - editingMerchantPkg.costUsd) * (profileData?.egpRate || 50))} ج.م)
                    </span>
                  </div>
                  {Number(customPriceInput) < editingMerchantPkg.costUsd && (
                    <div className="text-[10px] text-rose-300 pt-0.5">
                      تنبيه: السعر المدخل أقل من سعر تكلفة الجملة (${formatDecimals3(editingMerchantPkg.costUsd)})!
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
                {editingMerchantPkg.isCustomPrice && (
                  <Button
                    variant="outline"
                    className="border-rose-500/40 text-rose-300 hover:bg-rose-950/50 hover:text-white text-xs h-9 sm:w-auto w-full"
                    disabled={savingMerchantPkg}
                    onClick={() => submitMerchantPackagePrice(true)}
                  >
                    إلغاء السعر الخاص (العودة للتلقائي)
                  </Button>
                )}
                <Button
                  className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs h-9"
                  disabled={savingMerchantPkg || !customPriceInput || Number(customPriceInput) <= 0}
                  onClick={() => submitMerchantPackagePrice(false)}
                >
                  {savingMerchantPkg ? "جارٍ الحفظ..." : "حفظ السعر الخاص للتاجر"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Adjust Merchant Balance Modal */}
      <Dialog open={!!adjustBalance} onOpenChange={(o) => !o && setAdjustBalance(null)}>
        <DialogContent className="max-w-md bg-card border border-cyan-500/40 text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" /> تعديل رصيد التاجر المباشر
            </DialogTitle>
          </DialogHeader>
          {adjustBalance && (
            <div className="space-y-3.5 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
                <div className="font-bold text-foreground text-sm">
                  {adjustBalance.merchant.profile?.full_name || adjustBalance.merchant.email || "تاجر"}
                </div>
                <div className="flex items-center justify-between text-slate-400 pt-1">
                  <span>الرصيد الحالي:</span>
                  <span className="font-mono font-bold text-emerald-300">
                    ${formatDecimals3(adjustBalance.merchant.balance_usd ?? adjustBalance.merchant.balance_egp)} USD
                  </span>
                </div>
              </div>

              {/* Mode switch: USD vs EGP */}
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setAdjustBalance({ ...adjustBalance, mode: "usd" })}
                  className={`py-1.5 rounded-lg font-bold text-xs transition-colors ${
                    adjustBalance.mode === "usd"
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  تحديد بالدولار ($ USD)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustBalance({ ...adjustBalance, mode: "egp" })}
                  className={`py-1.5 rounded-lg font-bold text-xs transition-colors ${
                    adjustBalance.mode === "egp"
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  تحديد بالجنيه (EGP)
                </button>
              </div>

              {adjustBalance.mode === "usd" ? (
                <div>
                  <label className="text-slate-300 font-semibold block mb-1">
                    الرصيد الجديد المطلوب بالدولار ($ USD) *
                  </label>
                  <Input
                    type="number"
                    step="any"
                    value={adjustBalance.amountUsd}
                    onChange={(e) => {
                      const usd = e.target.value;
                      const egp = String(Math.round((Number(usd) || 0) * (egpRate || 50) * 100) / 100);
                      setAdjustBalance({ ...adjustBalance, amountUsd: usd, amountEgp: egp });
                    }}
                    placeholder="مثال: 50"
                    className={`font-mono text-base ${DARK_INPUT}`}
                    autoFocus
                  />
                  <div className="text-[11px] text-cyan-300 mt-1 font-mono">
                    المعادل بالجنيه: ≈ {Number(adjustBalance.amountEgp || 0).toLocaleString("en-US")} ج.م (بسعر {egpRate} ج.م/$)
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-slate-300 font-semibold block mb-1">
                    الرصيد الجديد المطلوب بالجنيه (EGP) *
                  </label>
                  <Input
                    type="number"
                    step="any"
                    value={adjustBalance.amountEgp}
                    onChange={(e) => {
                      const egp = e.target.value;
                      const usd = ((Number(egp) || 0) / (egpRate || 50)).toFixed(2);
                      setAdjustBalance({ ...adjustBalance, amountEgp: egp, amountUsd: usd });
                    }}
                    placeholder="مثال: 2500"
                    className={`font-mono text-base ${DARK_INPUT}`}
                    autoFocus
                  />
                  <div className="text-[11px] text-cyan-300 mt-1 font-mono">
                    المعادل بالدولار: ≈ ${adjustBalance.amountUsd} USD
                  </div>
                </div>
              )}

              <div>
                <label className="text-slate-300 font-semibold block mb-1">
                  سبب أو ملاحظة التعديل (اختياري)
                </label>
                <Input
                  placeholder="مثال: تصحيح رصيد / تسوية بنكية"
                  value={adjustBalance.note}
                  onChange={(e) => setAdjustBalance({ ...adjustBalance, note: e.target.value })}
                  className={DARK_INPUT}
                />
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  تنبيه: سيتم تعيين رصيد التاجر مباشرة إلى القيمة المحددة، وتسجيل حركة تسوية (adjustment) في كشف حساب المحفظة.
                </span>
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  variant="outline"
                  className="flex-1 border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                  onClick={() => setAdjustBalance(null)}
                  disabled={adjustingBalance}
                >
                  إلغاء
                </Button>
                <Button
                  className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold"
                  onClick={submitAdjustBalance}
                  disabled={adjustingBalance || (!adjustBalance.amountUsd && !adjustBalance.amountEgp)}
                >
                  {adjustingBalance ? "جارٍ التعديل..." : "تأكيد تعديل الرصيد"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Merchant Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md bg-card border border-rose-600/50 text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-rose-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" /> تأكيد حذف حساب التاجر
            </DialogTitle>
          </DialogHeader>
          {deleteTarget && (
            <div className="space-y-3.5 text-xs">
              <p className="text-slate-300 text-sm">
                هل أنت متأكد تماماً من رغبتك في حذف حساب التاجر التالي؟
              </p>

              <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 space-y-1.5 font-mono">
                <div className="font-bold text-foreground text-sm font-sans">
                  {deleteTarget.profile?.full_name || "بدون اسم"}
                </div>
                <div className="text-slate-300 text-xs">
                  البريد / المعرف: <span className="text-foreground">{deleteTarget.email || deleteTarget.user_id}</span>
                </div>
                <div className="text-slate-300 text-xs">
                  الرصيد الحالي:{" "}
                  <span className="text-emerald-300 font-bold">
                    ${formatDecimals3(deleteTarget.balance_usd ?? deleteTarget.balance_egp)} USD
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-[11px] text-slate-400 space-y-1">
                <div>• سيتم إزالة حساب التاجر ومحفظته وسجلات الحركات المالية المرتبطة به.</div>
                <div>• سيتم إعادة دور المستخدم إلى حساب عميل عادي (Customer).</div>
                <div>• سجل الطلبات السابقة سيبقى محفوظاً في النظام لأغراض التدقيق.</div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1 border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deletingMerchant}
                >
                  إلغاء التراجع
                </Button>
                <Button
                  className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold"
                  onClick={submitDeleteMerchant}
                  disabled={deletingMerchant}
                >
                  <Trash2 className="w-4 h-4" />
                  {deletingMerchant ? "جارٍ الحذف..." : "نعم، حذف التاجر نهائياً"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Merchant Complete Profile Dialog */}
      <Dialog open={!!profileMerchantId} onOpenChange={(o) => !o && setProfileMerchantId(null)}>
        <DialogContent className="w-[96vw] max-w-4xl max-h-[92vh] overflow-y-auto bg-card border border-purple-500/40 text-slate-100 rounded-2xl p-3.5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center justify-between gap-2 flex-wrap">
              <span className="flex items-center gap-2 text-sm sm:text-base font-bold">
                <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400" /> بروفايل التاجر الشامل والأسعار
              </span>

              {/* Desktop Header Actions (hidden on mobile) */}
              {profileData?.merchant && (
                <div className="hidden sm:flex items-center gap-1.5 text-xs font-normal">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-cyan-600/50 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-900/50 h-7 text-xs"
                    onClick={() => openAdjustBalance(profileData.merchant)}
                  >
                    <Sliders className="w-3 h-3 ml-1" /> تعديل الرصيد
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-emerald-600/50 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/60 h-7 text-xs font-semibold"
                    onClick={() => setCredit({ id: profileData.merchant.id, amount: "", note: "" })}
                  >
                    <DollarSign className="w-3 h-3 ml-1" /> شحن +
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700 h-7 text-xs"
                    onClick={() => setMarginEdit({ id: profileData.merchant.id, value: String(profileData.merchant.margin_percent || 0) })}
                  >
                    <Pencil className="w-3 h-3 ml-1" /> تعديل الهامش
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-rose-700/60 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 h-7 text-xs"
                    onClick={() => openDeleteMerchant(profileData.merchant)}
                  >
                    <Trash2 className="w-3 h-3 ml-1" /> حذف التاجر
                  </Button>
                </div>
              )}
            </DialogTitle>

            {/* Mobile Header Actions (visible on mobile only) */}
            {profileData?.merchant && (
              <div className="grid grid-cols-2 gap-1.5 sm:hidden pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-emerald-600/50 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/60 h-8 text-xs font-semibold flex items-center justify-center gap-1"
                  onClick={() => setCredit({ id: profileData.merchant.id, amount: "", note: "" })}
                >
                  <DollarSign className="w-3.5 h-3.5" /> شحن رصيد +
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-cyan-600/50 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-900/50 h-8 text-xs flex items-center justify-center gap-1"
                  onClick={() => openAdjustBalance(profileData.merchant)}
                >
                  <Sliders className="w-3.5 h-3.5" /> تعديل الرصيد
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700 h-8 text-xs flex items-center justify-center gap-1"
                  onClick={() => setMarginEdit({ id: profileData.merchant.id, value: String(profileData.merchant.margin_percent || 0) })}
                >
                  <Pencil className="w-3.5 h-3.5" /> تعديل الهامش
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-rose-700/60 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50 h-8 text-xs flex items-center justify-center gap-1"
                  onClick={() => openDeleteMerchant(profileData.merchant)}
                >
                  <Trash2 className="w-3.5 h-3.5" /> حذف التاجر
                </Button>
              </div>
            )}
          </DialogHeader>

          {profileLoading ? (
            <div className="py-16 text-center space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-purple-400" />
              <div className="text-sm text-slate-300">جارٍ جلب وتجهيز بيانات وبروفايل التاجر...</div>
            </div>
          ) : profileData?.merchant ? (
            <div className="space-y-4 pt-1 sm:pt-2">
              {/* Profile Header Info */}
              <div className="rounded-2xl border border-slate-800 bg-card p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2 flex-wrap">
                    <span>{profileData.merchant.profile?.full_name || "تاجر بدون اسم"}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        profileData.merchant.is_active
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                      }`}
                    >
                      {profileData.merchant.is_active ? "حساب مفعل" : "حساب موقوف"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                    {profileData.merchant.email && (
                      <span className="text-slate-300 break-all">البريد: {profileData.merchant.email}</span>
                    )}
                    {profileData.merchant.profile?.phone && (
                      <span className="text-slate-300">الهاتف: {profileData.merchant.profile.phone}</span>
                    )}
                    <span className="text-slate-500 truncate max-w-full">ID: {profileData.merchant.id}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs shrink-0 self-start md:self-auto">
                  <span className="text-slate-400">الجنسية:</span>
                  <span className="font-bold text-purple-300 uppercase px-2.5 py-1 rounded bg-purple-950/60 border border-purple-500/30">
                    {profileData.merchant.profile?.region || "EG"}
                  </span>
                </div>
              </div>

              {/* Quick Metrics Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center justify-between">
                    <span>الرصيد المتبقي</span>
                    <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-emerald-300 font-mono mt-1">
                    ${formatDecimals3(profileData.merchant.balance_usd ?? profileData.merchant.balance_egp)} USD
                  </div>
                </div>

                <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center justify-between">
                    <span>إجمالي المشتريات (المنفذة)</span>
                    <Package className="w-3.5 h-3.5 text-cyan-400" />
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-cyan-300 font-mono mt-1">
                    ${formatDecimals3(profileData.merchant.total_spent_usd ?? 0)} USD
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 font-mono mt-0.5">
                    {formatDecimals3(profileData.merchant.total_spent_egp ?? 0)} ج.م ({profileData.orders?.length ?? 0} طلب)
                  </div>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center justify-between">
                    <span>إجمالي الإيداعات الأصلية</span>
                    <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-amber-300 font-mono mt-1">
                    ${formatDecimals3(profileData.merchant.initial_credit_usd ?? (profileData.merchant.balance_usd + (profileData.merchant.total_spent_usd ?? 0)))} USD
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                    الرصيد + الطلبات المنفذة
                  </div>
                </div>

                <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-2.5 sm:p-3">
                  <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center justify-between">
                    <span>هامش ربح الأدمن</span>
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <div className="text-base sm:text-xl font-extrabold text-purple-300 font-mono mt-1">
                    +{profileData.merchant.margin_percent}%
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                    فوق التكلفة ({formatDecimals3(profileData.egpRate)} ج.م/$)
                  </div>
                </div>
              </div>

              {/* Tabs Navigation (Scrollable horizontally on mobile) */}
              <div className="flex items-center gap-1.5 border-b border-slate-800 pb-2 overflow-x-auto scrollbar-none no-scrollbar">
                <button
                  type="button"
                  onClick={() => setProfileTab("packages")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 whitespace-nowrap ${
                    profileTab === "packages"
                      ? "bg-purple-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-900"
                  }`}
                >
                  باقات وأسعار التاجر ({profileData.packagesPreview?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setProfileTab("ledger")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 whitespace-nowrap ${
                    profileTab === "ledger"
                      ? "bg-purple-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-900"
                  }`}
                >
                  سجل حركات المحفظة ({profileData.transactions?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setProfileTab("orders")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 whitespace-nowrap ${
                    profileTab === "orders"
                      ? "bg-purple-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-900"
                  }`}
                >
                  الطلبات الأخيرة ({profileData.orders?.length || 0})
                </button>
              </div>

              {/* Tab 1: Custom Merchant Packages & Exact Prices */}
              {profileTab === "packages" && (
                <div className="space-y-3">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none no-scrollbar">
                        {[
                          { id: "all", label: "كافة الألعاب" },
                          { id: "mlbb", label: "Mobile Legends" },
                          { id: "pubg", label: "PUBG Mobile" },
                          { id: "freefire", label: "Free Fire" },
                          { id: "hok", label: "Honor of Kings" },
                        ].map((tg) => (
                          <button
                            key={tg.id}
                            type="button"
                            onClick={() => setProfilePkgGame(tg.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                              profilePkgGame === tg.id
                                ? "bg-slate-800 text-purple-300 border border-purple-500/40"
                                : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {tg.label}
                          </button>
                        ))}
                      </div>
                      <div className="relative w-full sm:w-56">
                        <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
                        <Input
                          value={profilePkgSearch}
                          onChange={(e) => setProfilePkgSearch(e.target.value)}
                          placeholder="بحث بالاسم أو الكود..."
                          className={`h-8 text-xs pr-8 ${DARK_INPUT}`}
                        />
                      </div>
                    </div>

                    {/* Server/Region Filter & Reset All Custom Prices */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        <span className="text-slate-400 text-[11px] font-semibold shrink-0 ml-1">السيرفر:</span>
                        {[
                          { id: "all", label: "كل السيرفرات" },
                          ...getGameServers(profilePkgGame === "all" ? "mlbb" : profilePkgGame).map((s) => ({
                            id: s.code.toLowerCase(),
                            label: s.labelAr,
                          })),
                        ].map((srv) => (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() => setProfilePkgServer(srv.id)}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 transition-all ${
                              profilePkgServer === srv.id
                                ? "bg-purple-600 text-white shadow-sm"
                                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800"
                            }`}
                          >
                            {srv.label}
                          </button>
                        ))}
                      </div>

                      {profileData.packagesPreview?.some((p: any) => p.isCustomPrice) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs border-rose-500/40 bg-rose-950/30 text-rose-300 hover:bg-rose-900/60 font-semibold gap-1.5 shrink-0"
                          onClick={handleResetAllCustomPrices}
                          disabled={resettingCustomPrices}
                        >
                          <RotateCcw className={`w-3 h-3 ${resettingCustomPrices ? "animate-spin" : ""}`} />
                          إلغاء وتصفير كافة الأسعار الخاصة للتاجر
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* 1.A: Desktop Table for Packages */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-800 max-h-80">
                    <table className="w-full text-xs min-w-[750px]">
                      <thead className="bg-card text-slate-300 sticky top-0">
                        <tr>
                          <th className="p-2.5 text-right">الباقة</th>
                          <th className="p-2.5">اللعبة والسيرفر</th>
                          <th className="p-2.5">تكلفة الجملة ($/ج.م)</th>
                          <th className="p-2.5 text-center bg-purple-950/40 text-purple-200">
                            سعر بيع الباقة للتاجر
                          </th>
                          <th className="p-2.5 text-center text-emerald-400">
                            صافي ربح الأدمن
                          </th>
                          <th className="p-2.5">سعر الجمهور</th>
                          <th className="p-2.5 text-center">تعديل السعر</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {profilePkgsPag.paginatedItems.map((p: any) => {
                            const explicitReg = getExplicitServerRegion(p);
                            const regList: string[] = Array.isArray(p.regions) && p.regions.length
                              ? p.regions.map((r: any) => String(r).toLowerCase())
                              : explicitReg ? [explicitReg] : ["global"];
                            const rawReg = explicitReg || regList[0] || "global";
                            const isBr = rawReg === "br" || p.offerId?.includes("brazil");
                            const srvLabel = getServerLabel(rawReg, p.gameId);
                            return (
                              <tr key={p.id} className="hover:bg-slate-900/40">
                                <td className="p-2.5 text-right">
                                  <div className="font-semibold text-foreground">{p.name}</div>
                                  {p.diamonds > 0 && (
                                    <div className="text-[11px] text-slate-400 font-mono">
                                      {p.diamonds} ماسة / شدة
                                    </div>
                                  )}
                                </td>
                                <td className="p-2.5 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="uppercase font-mono font-bold text-[10px] text-cyan-300 bg-cyan-950/70 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                                      {p.gameId}
                                    </span>
                                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                      isBr
                                        ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
                                        : "bg-purple-950/60 border-purple-500/30 text-purple-300"
                                    }`}>
                                      {srvLabel}
                                    </span>
                                  </div>
                                </td>
                                <td className="p-2.5 text-center font-mono">
                                  <div className="text-slate-300 font-bold">${formatDecimals3(p.costUsd)}</div>
                                  <div className="text-[10px] text-slate-500">{formatDecimals3(p.costEgp)} ج.م</div>
                                </td>
                                <td className="p-2.5 text-center font-mono bg-purple-950/20">
                                  <div className="font-extrabold text-purple-300 text-sm flex items-center justify-center gap-1.5 flex-wrap">
                                    <span>${formatDecimals3(p.merchantPriceUsd || (p.merchantPriceEgp / (profileData.egpRate || 50)))}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {formatDecimals3(p.merchantPriceEgp)} ج.م
                                  </div>
                                </td>
                                <td className="p-2.5 text-center font-mono text-emerald-400 font-bold">
                                  +{formatDecimals3(p.profitPerUnitEgp)} ج.م
                                </td>
                                <td className="p-2.5 text-center font-mono text-slate-400">
                                  {formatDecimals3(p.retailPriceEgp)} ج.م
                                </td>
                                <td className="p-2.5 text-center">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-[11px] border-amber-500/40 bg-amber-950/30 text-amber-300 hover:bg-amber-900/60 font-semibold gap-1 inline-flex items-center"
                                    onClick={() => openEditMerchantPkg(p)}
                                  >
                                    <Pencil className="w-3 h-3" /> تعديل ($)
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>

                  {/* 1.B: Mobile Responsive Cards for Packages */}
                  <div className="block md:hidden space-y-2.5 max-h-96 overflow-y-auto pr-0.5">
                    {profilePkgsPag.paginatedItems.map((p: any) => {
                        const merchantUsd = formatDecimals3(p.merchantPriceEgp / (profileData.egpRate || 50));
                        const explicitReg = getExplicitServerRegion(p);
                        const regList: string[] = Array.isArray(p.regions) && p.regions.length
                          ? p.regions.map((r: any) => String(r).toLowerCase())
                          : explicitReg ? [explicitReg] : ["global"];
                        const rawReg = explicitReg || regList[0] || "global";
                        const isBr = rawReg === "br" || p.offerId?.includes("brazil");
                        const srvLabel = getServerLabel(rawReg, p.gameId);
                        return (
                          <div
                            key={p.id}
                            className="rounded-xl border border-slate-800 bg-card p-3 space-y-2 shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="uppercase font-mono font-bold text-[10px] text-cyan-300 bg-cyan-950/70 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                                    {p.gameId}
                                  </span>
                                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                    isBr
                                      ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
                                      : "bg-purple-950/60 border-purple-500/30 text-purple-300"
                                  }`}>
                                    {srvLabel}
                                  </span>
                                  <span className="font-bold text-foreground text-xs">{p.name}</span>
                                </div>
                                {p.diamonds > 0 && (
                                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                    {p.diamonds} ماسة / شدة
                                  </div>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                                +{formatDecimals3(p.profitPerUnitEgp)} ج.م ربح
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 bg-background border border-slate-800/80 rounded-lg p-2 text-center text-xs">
                              <div>
                                <div className="text-[10px] text-slate-400">تكلفة الجملة</div>
                                <div className="font-mono text-slate-200 text-xs font-bold">${formatDecimals3(p.costUsd)}</div>
                                <div className="font-mono text-[9px] text-slate-500">{formatDecimals3(p.costEgp)} ج.م</div>
                              </div>
                              <div className="bg-purple-950/40 border border-purple-500/30 rounded-md py-1 px-1">
                                <div className="text-[10px] text-purple-200 font-semibold flex items-center justify-center gap-1">
                                  <span>سعر التاجر</span>
                                </div>
                                <div className="font-mono font-extrabold text-purple-300 text-xs sm:text-sm">
                                  ${formatDecimals3(p.merchantPriceUsd || (p.merchantPriceEgp / (profileData.egpRate || 50)))}
                                </div>
                                <div className="font-mono text-[9px] text-purple-400">{formatDecimals3(p.merchantPriceEgp)} ج.م</div>
                              </div>
                              <div>
                                <div className="text-[10px] text-slate-400">سعر الجمهور</div>
                                <div className="font-mono text-slate-300 text-xs font-bold">{formatDecimals3(p.retailPriceEgp)} ج.م</div>
                                <div className="text-[9px] text-slate-500">للمستهلك</div>
                              </div>
                            </div>

                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 w-full text-xs border-amber-500/40 bg-amber-950/30 text-amber-300 hover:bg-amber-900/60 font-semibold gap-1.5 flex items-center justify-center"
                              onClick={() => openEditMerchantPkg(p)}
                            >
                              <Pencil className="w-3 h-3" />
                              {p.isCustomPrice ? "تعديل السعر الخاص بالدولار ($)" : "تحديد سعر خاص لهذا التاجر ($)"}
                            </Button>
                          </div>
                        );
                      })}
                  </div>
                  <AdminPagination
                    page={profilePkgsPag.page}
                    totalPages={profilePkgsPag.totalPages}
                    totalItems={profilePkgsPag.totalItems}
                    startIndex={profilePkgsPag.startIndex}
                    endIndex={profilePkgsPag.endIndex}
                    pageSize={profilePkgsPag.pageSize}
                    onPageChange={profilePkgsPag.setPage}
                    onPageSizeChange={profilePkgsPag.setPageSize}
                  />
                </div>
              )}

              {/* Tab 2: Wallet Transactions Ledger */}
              {profileTab === "ledger" && (
                <div className="space-y-3">
                  {/* 2.A: Desktop Table for Ledger */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-800 max-h-80">
                    <table className="w-full text-xs min-w-[650px]">
                      <thead className="bg-card text-slate-300 sticky top-0">
                        <tr>
                          <th className="p-2.5 text-right">نوع الحركة</th>
                          <th className="p-2.5">المبلغ</th>
                          <th className="p-2.5">الرصيد بعد الحركة</th>
                          <th className="p-2.5 text-right">الملاحظة / المرجع</th>
                          <th className="p-2.5 text-left">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {profileLedgerPag.paginatedItems.map((t: any) => {
                          const amt = Number(t.amount_egp || 0);
                          return (
                            <tr key={t.id} className="hover:bg-slate-900/40">
                              <td className="p-2.5 text-right">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    t.entry_type === "admin_credit"
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : t.entry_type === "order_debit"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : t.entry_type === "refund"
                                      ? "bg-cyan-500/20 text-cyan-300"
                                      : "bg-purple-500/20 text-purple-300"
                                  }`}
                                >
                                  {t.entry_type === "admin_credit"
                                    ? "إيداع رصيد"
                                    : t.entry_type === "order_debit"
                                    ? "خصم طلب"
                                    : t.entry_type === "refund"
                                    ? "استرداد"
                                    : "تسوية رصيد"}
                                </span>
                              </td>
                              <td className="p-2.5 text-center font-mono font-bold">
                                <div className={amt >= 0 ? "text-emerald-300" : "text-rose-400"}>
                                  {amt >= 0 ? "+" : ""}${formatDecimals3(Math.abs(t.amount_usd ?? amt))} USD
                                </div>
                              </td>
                              <td className="p-2.5 text-center font-mono text-slate-300">
                                <div className="font-bold text-foreground">
                                  ${formatDecimals3(t.balance_after_usd ?? t.balance_after_egp ?? t.balance_after)} USD
                                </div>
                              </td>
                              <td className="p-2.5 text-right text-slate-300 font-mono text-[11px]">
                                {t.note || t.order_id || "—"}
                              </td>
                              <td className="p-2.5 text-left text-slate-400 font-mono text-[10px]">
                                {new Date(t.created_at).toLocaleString("ar-EG")}
                              </td>
                            </tr>
                          );
                        })}
                        {(!profileData.transactions || profileData.transactions.length === 0) && (
                          <tr>
                            <td colSpan={5} className="p-6 text-center text-slate-400">
                              لا توجد حركات محفظة مسجلة لهذا التاجر بعد.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* 2.B: Mobile Responsive Cards for Ledger */}
                  <div className="block md:hidden space-y-2 max-h-96 overflow-y-auto pr-0.5">
                    {profileLedgerPag.paginatedItems.map((t: any) => {
                      const amt = Number(t.amount_usd ?? t.amount_egp ?? t.amount ?? 0);
                      const isCredit = amt >= 0;
                      return (
                        <div
                          key={t.id}
                          className="rounded-xl border border-slate-800 bg-card p-3 space-y-1.5 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                t.entry_type === "admin_credit"
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  : t.entry_type === "order_debit"
                                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                  : t.entry_type === "refund"
                                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                                  : "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                              }`}
                            >
                              {t.entry_type === "admin_credit"
                                ? "إيداع رصيد"
                                : t.entry_type === "order_debit"
                                ? "خصم طلب"
                                : t.entry_type === "refund"
                                ? "استرداد"
                                : "تسوية رصيد"}
                            </span>

                            <div className="text-left font-mono">
                              <div className={`font-bold text-xs ${isCredit ? "text-emerald-300" : "text-rose-400"}`}>
                                {isCredit ? "+" : ""}${formatDecimals3(Math.abs(t.amount_usd ?? amt))} USD
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                            <span className="font-mono text-slate-300 truncate max-w-[65%]">
                              {t.note || t.order_id || "—"}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 shrink-0">
                              {new Date(t.created_at).toLocaleDateString("ar-EG")}
                            </span>
                          </div>

                          <div className="text-[10px] text-slate-500 font-mono border-t border-slate-800/80 pt-1 flex justify-between">
                            <span>الرصيد بعد الحركة:</span>
                            <span className="text-slate-200 font-bold">
                              ${formatDecimals3(t.balance_after_usd ?? t.balance_after_egp ?? t.balance_after)} USD
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {(!profileData.transactions || profileData.transactions.length === 0) && (
                      <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                        لا توجد حركات محفظة مسجلة لهذا التاجر بعد.
                      </div>
                    )}
                  </div>
                  <AdminPagination
                    page={profileLedgerPag.page}
                    totalPages={profileLedgerPag.totalPages}
                    totalItems={profileLedgerPag.totalItems}
                    startIndex={profileLedgerPag.startIndex}
                    endIndex={profileLedgerPag.endIndex}
                    pageSize={profileLedgerPag.pageSize}
                    onPageChange={profileLedgerPag.setPage}
                    onPageSizeChange={profileLedgerPag.setPageSize}
                  />
                </div>
              )}

              {/* Tab 3: Recent Orders */}
              {profileTab === "orders" && (
                <div className="space-y-3">
                  {/* 3.A: Desktop Table for Orders */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-800 max-h-80">
                    <table className="w-full text-xs min-w-[650px]">
                      <thead className="bg-card text-slate-300 sticky top-0">
                        <tr>
                          <th className="p-2.5 text-right">المرجع</th>
                          <th className="p-2.5 text-right">اللعبة / اللاعب</th>
                          <th className="p-2.5">الإجمالي</th>
                          <th className="p-2.5">الحالة</th>
                          <th className="p-2.5 text-left">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {profileOrdersPag.paginatedItems.map((o: any) => (
                          <tr key={o.id} className="hover:bg-slate-900/40">
                            <td className="p-2.5 text-right font-mono text-cyan-300 font-bold">
                              {o.order_ref}
                            </td>
                            <td className="p-2.5 text-right">
                              <span className="uppercase font-bold text-slate-300">{o.game_id}</span> • {o.player_id}
                            </td>
                            <td className="p-2.5 text-center font-mono">
                              <div className="font-bold text-foreground text-xs">
                                ${formatDecimals3(o.total_usd ?? (Number(o.total_egp) / (profileData.egpRate || 50)))} USD
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {o.total_egp} ج.م
                              </div>
                            </td>
                            <td className="p-2.5 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  o.status === "success"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : o.status === "failed"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-amber-500/20 text-amber-300"
                                }`}
                              >
                                {o.status === "success"
                                  ? "مكتمل"
                                  : o.status === "failed"
                                  ? "فشل"
                                  : "قيد التنفيذ"}
                              </span>
                            </td>
                            <td className="p-2.5 text-left text-slate-400 font-mono text-[10px]">
                              {new Date(o.created_at).toLocaleString("ar-EG")}
                            </td>
                          </tr>
                        ))}
                        {(!profileData.orders || profileData.orders.length === 0) && (
                          <tr>
                            <td colSpan={5} className="p-6 text-center text-slate-400">
                              لا توجد طلبات سابقة لهذا التاجر.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* 3.B: Mobile Responsive Cards for Orders */}
                  <div className="block md:hidden space-y-2 max-h-96 overflow-y-auto pr-0.5">
                    {profileOrdersPag.paginatedItems.map((o: any) => (
                      <div
                        key={o.id}
                        className="rounded-xl border border-slate-800 bg-card p-3 space-y-1.5 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-mono text-cyan-300 font-bold text-xs truncate">
                            {o.order_ref}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              o.status === "success"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : o.status === "failed"
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            {o.status === "success"
                              ? "مكتمل"
                              : o.status === "failed"
                              ? "فشل"
                              : "قيد التنفيذ"}
                          </span>
                        </div>

                        <div className="text-xs text-slate-300">
                          <span className="uppercase font-bold text-purple-300">{o.game_id}</span> • {o.player_id}
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/80">
                          <div>
                            <span className="font-mono font-bold text-foreground">
                              ${formatDecimals3(o.total_usd ?? (Number(o.total_egp) / (profileData.egpRate || 50)))} USD
                            </span>
                            <span className="text-[10px] text-slate-400 mr-1.5 font-mono">
                              ({o.total_egp} ج.م)
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-slate-500">
                            {new Date(o.created_at).toLocaleDateString("ar-EG")}
                          </span>
                        </div>
                      </div>
                    ))}
                    {(!profileData.orders || profileData.orders.length === 0) && (
                      <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                        لا توجد طلبات سابقة لهذا التاجر.
                      </div>
                    )}
                  </div>
                  <AdminPagination
                    page={profileOrdersPag.page}
                    totalPages={profileOrdersPag.totalPages}
                    totalItems={profileOrdersPag.totalItems}
                    startIndex={profileOrdersPag.startIndex}
                    endIndex={profileOrdersPag.endIndex}
                    pageSize={profileOrdersPag.pageSize}
                    onPageChange={profileOrdersPag.setPage}
                    onPageSizeChange={profileOrdersPag.setPageSize}
                  />
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* 8) Comprehensive Order & Fazer Details Dialog */}
      <Dialog open={!!selectedOrderDetails} onOpenChange={(o) => !o && setSelectedOrderDetails(null)}>
        <DialogContent className="w-[96vw] max-w-2xl max-h-[90vh] overflow-y-auto bg-card border border-cyan-500/40 text-slate-100 rounded-2xl p-4 sm:p-6 shadow-2xl">
          {selectedOrderDetails && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-foreground flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-2 text-base font-bold">
                    <FileText className="w-5 h-5 text-cyan-400" />
                    <span>تفاصيل العملية ({selectedOrderDetails.order_ref})</span>
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {(selectedOrderDetails.status === "processing" || selectedOrderDetails.status === "pending") && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>مزامنة تلقائية لحظية ⚡</span>
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        selectedOrderDetails.status === "success"
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                          : selectedOrderDetails.status === "failed"
                            ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
                            : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      {selectedOrderDetails.status === "success" && <CheckCircle className="w-3.5 h-3.5" />}
                      {selectedOrderDetails.status === "failed" && <AlertTriangle className="w-3.5 h-3.5" />}
                      {selectedOrderDetails.status !== "success" && selectedOrderDetails.status !== "failed" && (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {selectedOrderDetails.status === "success"
                          ? "تم الشحن بنجاح"
                          : selectedOrderDetails.status === "failed"
                            ? "فشل في التنفيذ"
                            : "قيد المعالجة (Processing)"}
                      </span>
                    </span>
                  </div>
                </DialogTitle>
              </DialogHeader>

              {/* Operation Progress Timeline */}
              <div className="rounded-xl border border-slate-800 bg-card p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>مراحل تقدم العملية (Progress Timeline)</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-cyan-300">
                    {selectedOrderDetails.status === "success"
                      ? "100% • مكتملة بنجاح"
                      : selectedOrderDetails.status === "failed"
                      ? "توقفت العملية"
                      : "50% • قيد المعالجة"}
                  </span>
                </div>

                <div className="w-full bg-slate-950 rounded-full h-2 border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      selectedOrderDetails.status === "success"
                        ? "w-full bg-gradient-to-r from-purple-500 via-rose-500 to-emerald-400"
                        : selectedOrderDetails.status === "failed"
                        ? "w-1/2 bg-rose-500"
                        : "w-1/2 bg-amber-400 animate-pulse"
                    }`}
                  />
                </div>

                <div className="grid grid-cols-4 gap-1 text-[10px] text-center pt-1">
                  <div className="space-y-0.5">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto text-xs">
                      ✓
                    </div>
                    <div className="text-emerald-300 font-semibold">استلام الطلب</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto text-xs">
                      ✓
                    </div>
                    <div className="text-emerald-300 font-semibold">تأكيد الحساب</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center mx-auto border text-xs ${
                      selectedOrderDetails.status === "success"
                        ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                        : selectedOrderDetails.status === "failed"
                        ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse"
                    }`}>
                      {selectedOrderDetails.status === "success" ? "✓" : selectedOrderDetails.status === "failed" ? "✕" : "⟳"}
                    </div>
                    <div className={selectedOrderDetails.status === "success" ? "text-emerald-300 font-semibold" : selectedOrderDetails.status === "failed" ? "text-rose-400 font-semibold" : "text-amber-300 font-semibold"}>
                      شحن Fazer
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center mx-auto border text-xs ${
                      selectedOrderDetails.status === "success"
                        ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                        : "bg-slate-800 text-slate-500 border-slate-700"
                    }`}>
                      {selectedOrderDetails.status === "success" ? "✓" : "4"}
                    </div>
                    <div className={selectedOrderDetails.status === "success" ? "text-emerald-300 font-semibold" : "text-slate-500"}>
                      التسليم النهائي
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Info & Player ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Player Card */}
                <div className="rounded-xl border border-slate-800 bg-card p-3 space-y-1.5 text-xs">
                  <div className="text-slate-400 font-semibold flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-cyan-400" />
                    <span>بيانات اللاعب واللعبة</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">اللعبة:</span>
                    <span className="font-bold text-foreground uppercase">{selectedOrderDetails.game_id}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">معرف اللاعب (Player ID):</span>
                    <div className="flex items-center gap-1 font-mono font-bold text-cyan-300">
                      <span>{selectedOrderDetails.player_id}</span>
                      <CopyButton text={selectedOrderDetails.player_id} />
                    </div>
                  </div>
                  {selectedOrderDetails.zone_id && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">سيرفر / Zone ID:</span>
                      <div className="flex items-center gap-1 font-mono font-bold text-purple-300">
                        <span>{selectedOrderDetails.zone_id}</span>
                        <CopyButton text={selectedOrderDetails.zone_id} />
                      </div>
                    </div>
                  )}
                  {selectedOrderDetails.region && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">الريجون:</span>
                      <span className="font-mono text-slate-300">{selectedOrderDetails.region}</span>
                    </div>
                  )}
                </div>

                {/* Buyer / Account Card */}
                <div className="rounded-xl border border-slate-800 bg-card p-3 space-y-1.5 text-xs">
                  <div className="text-slate-400 font-semibold flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-purple-400" />
                    <span>بيانات المشتري / الحساب</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">نوع العملية:</span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                        selectedOrderDetails.is_merchant || selectedOrderDetails.merchant_id
                          ? "bg-purple-500/20 text-purple-300"
                          : "bg-cyan-500/20 text-cyan-300"
                      }`}
                    >
                      {selectedOrderDetails.is_merchant || selectedOrderDetails.merchant_id
                        ? "تاجر B2B مسجل"
                        : "عميل المتجر (قطاعي)"}
                    </span>
                  </div>
                  {(selectedOrderDetails.merchant_email || selectedOrderDetails.customer_email) && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">البريد الإلكتروني:</span>
                      <span className="font-mono text-foreground text-[11px] truncate max-w-[150px]">
                        {selectedOrderDetails.merchant_email || selectedOrderDetails.customer_email}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">تاريخ الطلب:</span>
                    <span className="text-slate-300 text-[11px]">
                      {formatOrderDate(selectedOrderDetails.created_at)}
                    </span>
                  </div>
                  {selectedOrderDetails.delivered_at && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">وقت التسليم:</span>
                      <span className="text-emerald-400 text-[11px]">
                        {formatOrderDate(selectedOrderDetails.delivered_at)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Financial Summary Card */}
              <div className="rounded-xl border border-slate-800 bg-card p-3 text-xs space-y-2">
                <div className="text-slate-400 font-semibold flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                  <span>التحليل المالي للعملية</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono">
                  <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400">المدفوع من العميل</div>
                    <div className="text-sm font-bold text-foreground mt-0.5">
                      {selectedOrderDetails.total_usd ? `$${formatDecimals3(selectedOrderDetails.total_usd)}` : `${Number(selectedOrderDetails.total_egp || 0)} ج.م`}
                    </div>
                    {selectedOrderDetails.total_usd && (
                      <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                        {Number(selectedOrderDetails.total_egp || 0)} ج.م
                      </div>
                    )}
                  </div>
                  <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400">تكلفة الجملة بالسيرفر</div>
                    <div className="text-sm font-bold text-purple-300 mt-0.5">
                      ${Number(selectedOrderDetails.total_cost_usd || 0).toFixed(3)}
                    </div>
                    <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                      USD
                    </div>
                  </div>
                  <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400">صافي ربح المتجر ($)</div>
                    <div
                      className={`text-sm font-bold mt-0.5 ${
                        (selectedOrderDetails.profit_usd ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {(selectedOrderDetails.profit_usd ?? 0) >= 0 ? "+" : ""}
                      ${Number(selectedOrderDetails.profit_usd ?? 0).toFixed(3)} USD
                    </div>
                    <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                      ≈ {Number(selectedOrderDetails.profit_egp ?? 0).toFixed(2)} ج.م
                    </div>
                  </div>
                </div>
              </div>

              {/* Items & Composite Breakdown */}
              <div className="rounded-xl border border-slate-800 bg-card p-3 text-xs space-y-2">
                <div className="text-slate-400 font-semibold flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-amber-400" />
                    <span>الباقات المشحونة وتفكيك الباقات المجمعة</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {Array.isArray(selectedOrderDetails.items) ? selectedOrderDetails.items.length : 0} عنصر
                  </span>
                </div>
                <div className="space-y-2">
                  {(Array.isArray(selectedOrderDetails.items) ? selectedOrderDetails.items : []).map(
                    (it: any, idx: number) => {
                      const comps = Array.isArray(it.components) ? it.components : [];
                      const hasComps = comps.length > 0;

                      return (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="font-bold text-foreground text-xs">{it.name}</span>
                              <span className="text-[11px] text-slate-400 mr-2 font-mono">
                                (كمية: {it.qty || 1})
                              </span>
                            </div>
                            <div className="font-mono text-xs">
                              <span className="text-slate-300 font-bold">{it.unit_price_egp} ج.م</span>
                              <span className="text-slate-500 mr-1.5">
                                (${Number(it.unit_cost_usd || 0).toFixed(3)})
                              </span>
                            </div>
                          </div>

                          {/* Components list if composite */}
                          {hasComps && (
                            <div className="border-t border-slate-800 pt-2 space-y-1">
                              <div className="text-[11px] text-amber-400 font-semibold flex items-center gap-1">
                                <Layers className="w-3 h-3" />
                                <span>تفكيك الشحن للسيرفر الآلي (أقل تكلفة سحب):</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {comps.map((c: any, cIdx: number) => (
                                  <div
                                    key={cIdx}
                                    className="rounded bg-slate-950/70 border border-slate-800/80 px-2 py-1 text-[11px] flex items-center justify-between font-mono"
                                  >
                                    <span className="text-slate-300">
                                      {c.qty}x {c.fazer_offer_id || c.offer_id} ({c.diamonds}💎)
                                    </span>
                                    <span className="text-purple-300 font-bold">
                                      ${Number(c.cost_usd || c.costUsd || 0).toFixed(3)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    },
                  )}
                </div>
              </div>

              {/* Fazer Provider Status & Execution IDs */}
              <div className="rounded-xl border border-slate-800 bg-card p-3 text-xs space-y-2">
                <div className="text-slate-400 font-semibold flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-cyan-400" />
                    <span>سجل تنفيذ سيرفر الشحن الآلي المعتمد</span>
                  </div>
                  {selectedOrderDetails.fazer_transaction_id && (
                    <div className="flex items-center gap-1 font-mono text-[11px] text-cyan-300">
                      <span>Ref: {selectedOrderDetails.fazer_transaction_id}</span>
                      <CopyButton text={selectedOrderDetails.fazer_transaction_id} />
                    </div>
                  )}
                </div>

                {/* Error Banner if failed */}
                {selectedOrderDetails.error_message && (
                  <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-2.5 text-xs text-rose-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">رسالة الخطأ المسجلة:</div>
                      <div className="font-mono mt-0.5">{selectedOrderDetails.error_message}</div>
                    </div>
                  </div>
                )}

                {/* Collapsible raw Fazer response payload */}
                {selectedOrderDetails.fazer_response && (
                  <details className="text-[11px] text-slate-400 bg-slate-900/60 rounded-lg p-2 border border-slate-800">
                    <summary className="cursor-pointer text-slate-300 font-semibold hover:text-white flex items-center gap-1">
                      <span>عرض الرد التقني من السيرفر (Raw Response)</span>
                    </summary>
                    <pre className="mt-2 text-[10px] font-mono text-cyan-200 bg-black/60 p-2 rounded overflow-x-auto max-h-40 overflow-y-auto">
                      {JSON.stringify(selectedOrderDetails.fazer_response, null, 2)}
                    </pre>
                  </details>
                )}
              </div>

              {/* Footer Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const text = JSON.stringify(selectedOrderDetails, null, 2);
                      navigator.clipboard.writeText(text);
                      toast({ title: "تم النسخ", description: "تم نسخ كافة بيانات العملية إلى الحافظة" });
                    }}
                    className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ بيانات (JSON)</span>
                  </Button>

                  {selectedOrderDetails.status !== "success" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={refundingOrderId === selectedOrderDetails.id}
                      onClick={() => handleForceCancelAndRefund(selectedOrderDetails)}
                      className="bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5 font-bold"
                    >
                      {refundingOrderId === selectedOrderDetails.id ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>جارٍ الاسترداد...</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إلغاء واسترداد الرصيد للتاجر فوراً ↩️</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="default"
                  onClick={() => setSelectedOrderDetails(null)}
                  className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs px-4"
                >
                  إغلاق
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <FazerGamesExplorerModal open={fazerExplorerOpen} onOpenChange={setFazerExplorerOpen} />
    </div>
  );
}
