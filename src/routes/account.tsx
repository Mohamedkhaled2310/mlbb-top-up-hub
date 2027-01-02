import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  LogIn,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShoppingBag,
  UserPlus,
  Wallet,
  XCircle,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { OfflineIndicator } from "../components/OfflineIndicator";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { toast } from "../hooks/use-toast";
import { getFreshAuthToken, useStore } from "../lib/store/useStore";
import {
  createDepositRequestApi,
  getCustomerAccountApi,
  loginWithPasswordApi,
  registerCustomerApi,
} from "../lib/api-client";

const DEPOSIT_METHODS = [
  {
    id: "vodafone_cash",
    label: "فودافون كاش",
    hint: "حوّل المبلغ على رقم فودافون كاش (01070459339) ثم أدخل الرقم المحوّل منه أو الرقم المرجعي للعملية.",
    placeholder: "مثال: 010xxxxxxxx أو رقم العملية",
  },
  {
    id: "instapay",
    label: "إنستا باي (InstaPay)",
    hint: "حوّل المبلغ عبر InstaPay ثم أدخل عنوان حسابك أو الرقم المرجعي للتحويل.",
    placeholder: "مثال: username@instapay أو الرقم المرجعي",
  },
  {
    id: "binance",
    label: "بينانس (Binance)",
    hint: "حوّل عبر Binance Pay / USDT ثم أدخل Binance Pay ID أو TXID أو بريد الحساب.",
    placeholder: "مثال: Binance Order ID أو TXID",
  },
  {
    id: "orange_cash",
    label: "أورانج كاش",
    hint: "حوّل المبلغ ثم أدخل رقم المحفظة المحوّل منها أو الرقم المرجعي للعملية.",
    placeholder: "مثال: 012xxxxxxxx أو رقم العملية",
  },
  {
    id: "etisalat_cash",
    label: "اتصالات كاش",
    hint: "حوّل المبلغ ثم أدخل رقم المحفظة المحوّل منها أو الرقم المرجعي للعملية.",
    placeholder: "مثال: 011xxxxxxxx أو رقم العملية",
  },
  {
    id: "bank_transfer",
    label: "تحويل بنكي",
    hint: "أدخل الرقم المرجعي للتحويل البنكي أو اسم صاحب الحساب المحوّل منه.",
    placeholder: "مثال: الرقم المرجعي للتحويل البنكي",
  },
] as const;

const METHOD_LABEL: Record<string, string> = Object.fromEntries(DEPOSIT_METHODS.map((m) => [m.id, m.label]));

export const Route = createFileRoute("/account")({
  component: CustomerAccountPage,
});

function CustomerAccountPage() {
  const navigate = useNavigate();
  const {
    accessToken,
    profile,
    userEmail,
    isMerchant,
    customerBalanceEgp,
    setAuth,
    setCustomerBalanceEgp,
    logout,
  } = useStore();

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [accountType, setAccountType] = useState<"customer" | "merchant">("customer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [accountData, setAccountData] = useState<{
    balance_egp: number;
    deposit_requests: any[];
    ledger: any[];
    orders: any[];
  } | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(false);
  const [activeTab, setActiveTab] = useState<"deposits" | "orders" | "ledger">("deposits");

  // Deposit form state
  const [method, setMethod] = useState<string>("vodafone_cash");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [submittingDeposit, setSubmittingDeposit] = useState(false);

  const loadAccount = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoadingAccount(true);
    try {
      const res = await getCustomerAccountApi(token);
      if (res?.success) {
        setAccountData({
          balance_egp: Number(res.balance_egp || 0),
          deposit_requests: Array.isArray(res.deposit_requests) ? res.deposit_requests : [],
          ledger: Array.isArray(res.ledger) ? res.ledger : [],
          orders: Array.isArray(res.orders) ? res.orders : [],
        });
        setCustomerBalanceEgp(Number(res.balance_egp || 0));
      }
    } catch {
      // ignore transient error
    } finally {
      setLoadingAccount(false);
    }
  }, [setCustomerBalanceEgp]);

  useEffect(() => {
    if (accessToken && isMerchant) {
      void navigate({ to: "/merchant", replace: true });
      return;
    }
    if (accessToken) {
      void loadAccount();
    } else {
      setAccountData(null);
    }
  }, [accessToken, isMerchant, loadAccount, navigate]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      if (authMode === "register") {
        if (accountType === "merchant") {
          const msg = encodeURIComponent(
            `مرحباً، أرغب في إنشاء وتفعيل حساب تاجر في METO STORE:\nالاسم: ${fullName.trim()}\nالبريد: ${email.trim()}\nالهاتف: ${phone.trim() || "غير محدد"}`,
          );
          window.open(`https://wa.me/201070459339?text=${msg}`, "_blank", "noopener,noreferrer");
          toast({
            title: "تم تجهيز طلب حساب التاجر",
            description: "تفعيل حسابات التجار يتم عبر الإدارة على واتساب لضمان الأمان.",
          });
          return;
        }
        const res = await registerCustomerApi({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
        });
        if (!res?.success || !res?.accessToken) {
          toast({ title: "تعذر إنشاء الحساب", description: res?.error || "تحقق من البيانات المدخلة" });
          return;
        }
        setAuth(res.accessToken, res.profile, res.merchant, {
          refreshToken: res.refreshToken,
          expiresAt: res.expiresAt,
          email: res.user?.email,
        });
        setCustomerBalanceEgp(Number(res.customerBalanceEgp || 0));
        toast({ title: "تم إنشاء حسابك بنجاح", description: "مرحباً بك في METO STORE" });
        void navigate({ to: "/", replace: true });
      } else {
        const res = await loginWithPasswordApi(email.trim(), password);
        if (!res?.success || !res?.accessToken) {
          toast({ title: "فشل تسجيل الدخول", description: res?.error || "البريد الإلكتروني أو كلمة المرور غير صحيحة" });
          return;
        }
        setAuth(res.accessToken, res.profile, res.merchant, {
          refreshToken: res.refreshToken,
          expiresAt: res.expiresAt,
          email: res.user?.email,
        });
        setCustomerBalanceEgp(Number(res.customerBalanceEgp || 0));
        if (res.merchant && res.merchant.is_active !== false) {
          toast({ title: "تم تسجيل الدخول بنجاح", description: "جاري توجيهك لبوابة التاجر" });
          void navigate({ to: "/merchant", replace: true });
          return;
        }
        toast({ title: "تم تسجيل الدخول بنجاح", description: "جاري توجيهك لمتجر الزبائن" });
        void navigate({ to: "/", replace: true });
      }
    } catch (err: any) {
      toast({ title: "حدث خطأ", description: err?.message || "تعذر الاتصال بالخادم" });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 5) {
      toast({ title: "مبلغ غير صالح", description: "أدخل مبلغاً لا يقل عن 5 ج.م" });
      return;
    }
    if (reference.trim().length < 3) {
      toast({ title: "بيانات ناقصة", description: "أدخل الرقم المرجعي للعملية أو رقم الموبايل المحوّل منه" });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) {
      toast({ title: "يرجى تسجيل الدخول أولاً" });
      return;
    }

    setSubmittingDeposit(true);
    try {
      const res = await createDepositRequestApi(token, {
        method,
        amount_egp: numAmount,
        reference: reference.trim(),
        note: note.trim() || undefined,
      });
      if (!res?.success) {
        toast({ title: "تعذر إرسال الطلب", description: res?.error || "حاول مرة أخرى" });
        return;
      }
      setAmount("");
      setReference("");
      setNote("");
      toast({
        title: "تم إرسال طلب إضافة الرصيد بنجاح",
        description: "سيراجع الأدمن العملية ويضيف الرصيد لحسابك فوراً.",
      });
      await loadAccount();
    } catch (err: any) {
      toast({ title: "حدث خطأ", description: err?.message || "تعذر إرسال الطلب" });
    } finally {
      setSubmittingDeposit(false);
    }
  };

  const selectedMethodObj = DEPOSIT_METHODS.find((m) => m.id === method) || DEPOSIT_METHODS[0];
  const displayBalance = accountData ? accountData.balance_egp : customerBalanceEgp;

  return (
    <div className="min-h-screen min-h-dvh bg-background meto-grid-bg text-foreground flex flex-col font-sans flex-1">
      <OfflineIndicator />
      <Navbar />

      <main className="mx-auto max-w-5xl px-3 sm:px-6 lg:px-8 flex-1 w-full py-6 sm:py-8 space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-bold text-foreground hover:border-primary/50 hover:text-primary transition-all shadow-sm"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للمتجر</span>
          </Link>
          {accessToken && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                logout();
                toast({ title: "تم تسجيل الخروج" });
              }}
              className="gap-1.5 text-xs font-bold"
            >
              <LogOut className="h-4 w-4" />
              <span>تسجيل الخروج</span>
            </Button>
          )}
        </div>

        {!accessToken ? (
          <div className="max-w-md mx-auto rounded-2xl border border-border bg-card p-5 sm:p-7 shadow-[var(--shadow-card)] space-y-5">
            <div className="text-center space-y-1">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-2">
                {authMode === "login" ? <LogIn className="h-6 w-6" /> : <UserPlus className="h-6 w-6" />}
              </div>
              <h1 className="text-lg sm:text-xl font-black text-foreground">
                {authMode === "login"
                  ? "تسجيل الدخول لحسابك"
                  : accountType === "merchant"
                    ? "طلب إنشاء حساب تاجر"
                    : "إنشاء حساب زبون جديد"}
              </h1>
              <p className="text-xs text-muted-foreground">
                {authMode === "login"
                  ? "سيتم تحديد نوع حسابك تلقائياً وتوجيهك لصفحتك."
                  : "اختر نوع الحساب المناسب لك (زبون أو تاجر)."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`rounded-lg py-2 text-xs font-bold transition-all ${
                  authMode === "login"
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`rounded-lg py-2 text-xs font-bold transition-all ${
                  authMode === "register"
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                إنشاء حساب
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === "register" && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-foreground">نوع الحساب *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAccountType("customer")}
                        className={`rounded-xl border py-2.5 px-3 text-xs font-bold transition-all ${
                          accountType === "customer"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        حساب زبون
                      </button>
                      <button
                        type="button"
                        onClick={() => setAccountType("merchant")}
                        className={`rounded-xl border py-2.5 px-3 text-xs font-bold transition-all ${
                          accountType === "merchant"
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        حساب تاجر
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">الاسم بالكامل *</label>
                    <Input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: أحمد محمد"
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">رقم الهاتف / واتساب (اختياري)</label>
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="مثال: 010xxxxxxxx"
                      className="h-11 font-mono"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-foreground">البريد الإلكتروني *</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-11"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-foreground">
                  {authMode === "register" && accountType === "merchant"
                    ? "كلمة المرور (تُحدد بعد التفعيل)"
                    : "كلمة المرور *"}
                </label>
                {!(authMode === "register" && accountType === "merchant") && (
                  <Input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 أحرف على الأقل"
                    className="h-11"
                  />
                )}
              </div>

              <Button
                type="submit"
                disabled={authLoading}
                className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold text-sm"
              >
                {authLoading
                  ? "جارٍ التنفيذ..."
                  : authMode === "login"
                    ? "تسجيل الدخول"
                    : accountType === "merchant"
                      ? "إرسال طلب حساب تاجر عبر واتساب"
                      : "إنشاء الحساب والدخول"}
              </Button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Balance Header Card */}
            <div className="meto-hero rounded-3xl p-5 sm:p-7 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-white/80 font-semibold">حسابي في METO STORE</div>
                <h1 className="text-xl sm:text-2xl font-black">
                  {profile?.full_name || userEmail || "عميل METO"}
                </h1>
                {userEmail && (
                  <div className="text-xs text-white/75 font-mono" dir="ltr">
                    {userEmail}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-white/15 border border-white/25 backdrop-blur px-5 py-3 text-right">
                  <div className="text-[11px] text-white/80 font-semibold flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5" /> الرصيد المتاح
                  </div>
                  <div className="text-2xl sm:text-3xl font-black font-mono mt-0.5">
                    {displayBalance.toFixed(2)} <span className="text-xs font-sans font-bold">ج.م</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAccount()}
                  disabled={loadingAccount}
                  aria-label="تحديث الرصيد"
                  className="h-11 w-11 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-colors"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingAccount ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* Deposit Request Form */}
            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
              <div className="flex items-center gap-2.5 border-b border-border pb-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-foreground">طلب إضافة رصيد للمحفظة</h2>
                  <p className="text-xs text-muted-foreground">
                    حوّل المبلغ بالطريقة المناسبة لك ثم أرسل بيانات التحويل ليضيف الأدمن الرصيد لحسابك.
                  </p>
                </div>
              </div>

              <form onSubmit={handleDepositSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-foreground">اختر وسيلة التحويل</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DEPOSIT_METHODS.map((m) => {
                      const active = method === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMethod(m.id)}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-bold text-right transition-all ${
                            active
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-background text-foreground hover:border-primary/40"
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs text-foreground leading-relaxed">
                  {selectedMethodObj.hint}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">المبلغ المحوّل (ج.م) *</label>
                    <Input
                      type="number"
                      step="0.01"
                      min="5"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="مثال: 200"
                      className="h-11 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-foreground">
                      الرقم المرجعي للعملية أو الرقم المحوّل منه *
                    </label>
                    <Input
                      required
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder={selectedMethodObj.placeholder}
                      className="h-11"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground">ملاحظة إضافية (اختياري)</label>
                  <Input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="أي تفاصيل إضافية لتسريع المراجعة..."
                    className="h-10"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submittingDeposit}
                  className="w-full sm:w-auto px-6 h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold gap-2"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>{submittingDeposit ? "جارٍ الإرسال..." : "إرسال طلب إضافة الرصيد"}</span>
                </Button>
              </form>
            </section>

            {/* History Tabs */}
            <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-4">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("deposits")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shrink-0 transition-all ${
                    activeTab === "deposits"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>طلبات إضافة الرصيد ({accountData?.deposit_requests.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shrink-0 transition-all ${
                    activeTab === "orders"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>طلباتي ({accountData?.orders.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("ledger")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shrink-0 transition-all ${
                    activeTab === "ledger"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  <span>سجل الرصيد ({accountData?.ledger.length ?? 0})</span>
                </button>
              </div>

              {activeTab === "deposits" && (
                <div className="space-y-2.5">
                  {!accountData?.deposit_requests.length ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      لا توجد طلبات إضافة رصيد بعد.
                    </div>
                  ) : (
                    accountData.deposit_requests.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-border bg-background p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black font-mono text-primary">
                              {Number(r.approved_amount_egp || r.amount_egp).toFixed(2)} ج.م
                            </span>
                            <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-bold text-foreground">
                              {METHOD_LABEL[r.method] || r.method}
                            </span>
                            <span className="text-[11px] font-mono text-muted-foreground">{r.id}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            المرجع / المحوّل: <b className="text-foreground">{r.reference}</b>
                          </div>
                          {r.admin_note && (
                            <div className="text-[11px] text-primary">ملاحظة الإدارة: {r.admin_note}</div>
                          )}
                          <div className="text-[10px] text-muted-foreground">
                            {new Date(r.created_at).toLocaleString("ar-EG")}
                          </div>
                        </div>
                        <div className="shrink-0">
                          {r.status === "approved" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/30 px-3 py-1 text-xs font-bold text-primary">
                              <CheckCircle2 className="h-3.5 w-3.5" /> تمت الإضافة
                            </span>
                          ) : r.status === "rejected" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-muted border border-border px-3 py-1 text-xs font-bold text-muted-foreground">
                              <XCircle className="h-3.5 w-3.5" /> مرفوض
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary border border-primary/25 px-3 py-1 text-xs font-bold text-primary">
                              <Clock className="h-3.5 w-3.5" /> قيد المراجعة
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "orders" && (
                <div className="space-y-2.5">
                  {!accountData?.orders.length ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">لا توجد طلبات شحن بعد.</div>
                  ) : (
                    accountData.orders.map((o) => (
                      <div
                        key={o.id}
                        className="rounded-xl border border-border bg-background p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-primary">{o.order_ref}</span>
                            <span className="text-xs font-bold text-foreground uppercase">{o.game_id}</span>
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            ID: {o.player_id}
                            {o.zone_id ? ` (${o.zone_id})` : ""}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {new Date(o.created_at).toLocaleString("ar-EG")}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-black text-sm text-foreground">
                            {Number(o.total_egp || 0).toFixed(2)} ج.م
                          </span>
                          <span className="rounded-full bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                            {o.status === "success"
                              ? "مكتمل"
                              : o.status === "processing"
                                ? "قيد التنفيذ"
                                : o.status === "failed"
                                  ? "فشل"
                                  : o.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "ledger" && (
                <div className="space-y-2">
                  {!accountData?.ledger.length ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">لا توجد حركات رصيد بعد.</div>
                  ) : (
                    accountData.ledger.map((l) => (
                      <div
                        key={l.id}
                        className="rounded-xl border border-border bg-background p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground">{l.note}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {new Date(l.created_at).toLocaleString("ar-EG")}
                          </div>
                        </div>
                        <div className="text-left shrink-0 font-mono">
                          <div className="text-xs font-black text-primary" dir="ltr">
                            {Number(l.amount_egp) >= 0 ? "+" : ""}
                            {Number(l.amount_egp).toFixed(2)} ج.م
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            الرصيد: {Number(l.balance_after).toFixed(2)} ج.م
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
