import { createClient } from "@supabase/supabase-js";
import type { Database } from "../integrations/supabase/types";
import { getAdminClient, getUserEmailsMap, requireAdmin, requireUser } from "./store.service";

export type DepositMethodId =
  | "vodafone_cash"
  | "instapay"
  | "binance"
  | "orange_cash"
  | "etisalat_cash"
  | "bank_transfer";

export const DEPOSIT_METHODS: Array<{
  id: DepositMethodId;
  label: string;
  hint: string;
  placeholder: string;
}> = [
  {
    id: "vodafone_cash",
    label: "فودافون كاش (Vodafone Cash)",
    hint: "حوّل المبلغ على رقم فودافون كاش ثم أدخل رقمك الذي حوّلت منه أو الرقم المرجعي للعملية.",
    placeholder: "مثال: 010xxxxxxxx أو رقم العملية",
  },
  {
    id: "instapay",
    label: "إنستا باي (InstaPay)",
    hint: "حوّل المبلغ عبر InstaPay ثم أدخل عنوان الدفع أو الرقم المرجعي للتحويل.",
    placeholder: "مثال: username@instapay أو الرقم المرجعي",
  },
  {
    id: "binance",
    label: "بينانس (Binance Pay / USDT)",
    hint: "حوّل عبر Binance Pay ثم أدخل Order ID / TXID أو بريد حساب بينانس.",
    placeholder: "مثال: Binance Pay ID أو TXID",
  },
  {
    id: "orange_cash",
    label: "أورانج كاش (Orange Cash)",
    hint: "حوّل المبلغ ثم أدخل رقم المحفظة المحوّل منها أو رقم العملية.",
    placeholder: "مثال: 012xxxxxxxx أو رقم العملية",
  },
  {
    id: "etisalat_cash",
    label: "اتصالات كاش (e& Cash)",
    hint: "حوّل المبلغ ثم أدخل رقم المحفظة المحوّل منها أو رقم العملية.",
    placeholder: "مثال: 011xxxxxxxx أو رقم العملية",
  },
  {
    id: "bank_transfer",
    label: "تحويل بنكي (Bank Transfer)",
    hint: "أدخل الرقم المرجعي للتحويل البنكي أو اسم صاحب الحساب المحوّل.",
    placeholder: "مثال: الرقم المرجعي للتحويل",
  },
];

const VALID_METHODS = new Set<string>(DEPOSIT_METHODS.map((m) => m.id));

export interface CustomerWalletLedgerEntry {
  id: string;
  type: "deposit_approved" | "order_debit" | "order_refund" | "admin_adjust";
  amount_egp: number;
  balance_after: number;
  note: string;
  reference_id?: string | null;
  created_at: string;
}

export interface CustomerWalletRecord {
  balance_egp: number;
  updated_at: string;
  ledger: CustomerWalletLedgerEntry[];
}

export interface DepositRequestRecord {
  id: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string | null;
  method: DepositMethodId;
  amount_egp: number;
  reference: string;
  note?: string | null;
  status: "pending" | "approved" | "rejected";
  approved_amount_egp?: number | null;
  admin_note?: string | null;
  created_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
}

const WALLETS_CONFIG_ID = "config:customer_wallets";
const DEPOSITS_CONFIG_ID = "config:deposit_requests";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getAnonAuthClient() {
  const url =
    process.env["M_TOO_SUPABASE_URL"] ||
    process.env["NEXT_PUBLIC_SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    process.env["SUPABASE_URL"] ||
    "";
  const key =
    process.env["M_TOO_SUPABASE_ANON_KEY"] ||
    process.env["M_TOO_SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["NEXT_PUBLIC_SUPABASE_ANON_KEY"] ||
    process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["SUPABASE_ANON_KEY"] ||
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["M_TOO_SUPABASE_SERVICE_ROLE_KEY"] ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    "";
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Serialized async lock to prevent concurrent wallet / deposit mutations from racing
let lockChain: Promise<unknown> = Promise.resolve();
function withWalletLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = lockChain.then(fn, fn);
  lockChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function readConfigRow<T>(offerId: string, fallback: T): Promise<{ exists: boolean; raw: T }> {
  const sb = getAdminClient() as any;
  const { data } = await sb.from("fazer_packages").select("raw").eq("offer_id", offerId).maybeSingle();
  if (data && data.raw && typeof data.raw === "object") {
    return { exists: true, raw: data.raw as T };
  }
  return { exists: Boolean(data), raw: fallback };
}

async function writeConfigRow(offerId: string, name: string, raw: any, exists: boolean) {
  const sb = getAdminClient() as any;
  const nowIso = new Date().toISOString();
  if (exists) {
    const { error } = await sb.from("fazer_packages").update({ raw, updated_at: nowIso }).eq("offer_id", offerId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await sb.from("fazer_packages").insert({
      offer_id: offerId,
      name,
      game_id: "config",
      active: false,
      diamonds: 0,
      bonus_diamonds: 0,
      cost_usd: 0,
      raw,
      updated_at: nowIso,
    });
    if (error) throw new Error(error.message);
  }
}

export async function getCustomerBalance(userId: string): Promise<number> {
  if (!userId) return 0;
  try {
    const { raw } = await readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {});
    return round2(Number(raw[userId]?.balance_egp || 0));
  } catch {
    return 0;
  }
}

export async function registerCustomerServer(body: {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
}) {
  const fullName = String(body.fullName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const password = String(body.password || "");

  if (fullName.length < 2) throw new Error("يرجى إدخال الاسم بالكامل (حرفين على الأقل)");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("يرجى إدخال بريد إلكتروني صحيح");
  }
  if (password.length < 6) {
    throw new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
  }

  const sba = getAdminClient() as any;
  const { data: created, error: createErr } = await sba.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      phone: phone || null,
      role: "customer",
    },
  });

  if (createErr || !created?.user) {
    const msg = String(createErr?.message || "");
    if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("registered")) {
      throw new Error("هذا البريد الإلكتروني مسجل بالفعل — يمكنك تسجيل الدخول مباشرة.");
    }
    throw new Error(msg || "تعذر إنشاء الحساب حالياً");
  }

  const userId = created.user.id;
  const nowIso = new Date().toISOString();

  await sba.from("profiles").upsert(
    {
      id: userId,
      role: "customer",
      full_name: fullName,
      phone: phone || null,
      updated_at: nowIso,
    },
    { onConflict: "id" },
  );

  // Initialize wallet entry for this customer
  await withWalletLock(async () => {
    const { exists, raw } = await readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {});
    if (!raw[userId]) {
      raw[userId] = { balance_egp: 0, updated_at: nowIso, ledger: [] };
      await writeConfigRow(WALLETS_CONFIG_ID, "Customer Wallets Config", raw, exists);
    }
  });

  const anon = getAnonAuthClient();
  const { data: signedIn, error: signErr } = await anon.auth.signInWithPassword({ email, password });
  if (signErr || !signedIn?.session) {
    throw new Error("تم إنشاء الحساب بنجاح! يرجى تسجيل الدخول الآن.");
  }

  const { data: profile } = await sba.from("profiles").select("*").eq("id", userId).maybeSingle();

  return {
    accessToken: signedIn.session.access_token,
    refreshToken: signedIn.session.refresh_token,
    expiresAt: signedIn.session.expires_at,
    user: { id: userId, email },
    profile: profile || { id: userId, role: "customer", full_name: fullName, phone: phone || null },
    merchant: null,
    customerBalanceEgp: 0,
  };
}

export async function getCustomerAccountServer(token: string) {
  const { user } = await requireUser(token);
  const sba = getAdminClient() as any;

  const [{ data: profile }, { raw: wallets }, { raw: depositsDoc }, { data: orders }] = await Promise.all([
    sba.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {}),
    readConfigRow<{ requests?: DepositRequestRecord[] }>(DEPOSITS_CONFIG_ID, { requests: [] }),
    sba.from("orders").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
  ]);

  const wallet = wallets[user.id] || { balance_egp: 0, updated_at: new Date().toISOString(), ledger: [] };
  const myRequests = (Array.isArray(depositsDoc?.requests) ? depositsDoc.requests : []).filter(
    (r) => r.user_id === user.id,
  );

  return {
    user: { id: user.id, email: user.email || "" },
    profile: profile || { id: user.id, role: "customer", full_name: user.user_metadata?.full_name || null, phone: null },
    balance_egp: round2(Number(wallet.balance_egp || 0)),
    ledger: Array.isArray(wallet.ledger) ? wallet.ledger.slice(0, 100) : [],
    deposit_requests: myRequests,
    orders: orders || [],
  };
}

export async function createDepositRequestServer(
  token: string,
  body: {
    method?: string;
    amount_egp?: number;
    amount?: number;
    reference?: string;
    note?: string;
  },
) {
  const { user } = await requireUser(token);
  const method = String(body.method || "").trim() as DepositMethodId;
  const amount = round2(Number(body.amount_egp ?? body.amount ?? 0));
  const reference = String(body.reference || "").trim();
  const note = String(body.note || "").trim();

  if (!VALID_METHODS.has(method)) {
    throw new Error("يرجى اختيار وسيلة دفع صحيحة");
  }
  if (!Number.isFinite(amount) || amount < 5) {
    throw new Error("يرجى إدخال مبلغ صحيح (الحد الأدنى 5 ج.م)");
  }
  if (amount > 250_000) {
    throw new Error("المبلغ يتجاوز الحد الأقصى للعملية الواحدة");
  }
  if (reference.length < 3) {
    throw new Error("يرجى إدخال الرقم المرجعي للعملية أو الرقم المحوّل منه");
  }

  const sba = getAdminClient() as any;
  const { data: profile } = await sba.from("profiles").select("*").eq("id", user.id).maybeSingle();

  const requestRecord: DepositRequestRecord = {
    id: `DEP-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    user_id: user.id,
    customer_name: String(profile?.full_name || user.user_metadata?.full_name || user.email || "عميل"),
    customer_email: String(user.email || ""),
    customer_phone: profile?.phone || user.user_metadata?.phone || null,
    method,
    amount_egp: amount,
    reference: reference.slice(0, 160),
    note: note ? note.slice(0, 300) : null,
    status: "pending",
    created_at: new Date().toISOString(),
  };

  await withWalletLock(async () => {
    const { exists, raw } = await readConfigRow<{ requests?: DepositRequestRecord[] }>(DEPOSITS_CONFIG_ID, {
      requests: [],
    });
    const list = Array.isArray(raw.requests) ? [...raw.requests] : [];
    list.unshift(requestRecord);
    // Keep up to 2000 most recent requests
    await writeConfigRow(DEPOSITS_CONFIG_ID, "Customer Deposit Requests", { requests: list.slice(0, 2000) }, exists);
  });

  return { ok: true, request: requestRecord };
}

export async function debitCustomerWalletForOrder(
  userId: string,
  amountEgp: number,
  orderRef: string,
  note: string,
): Promise<{ ok: boolean; newBalance?: number; error?: string }> {
  const amt = round2(amountEgp);
  if (amt <= 0) return { ok: false, error: "قيمة الخصم غير صالحة" };

  return await withWalletLock(async () => {
    const { exists, raw } = await readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {});
    const nowIso = new Date().toISOString();
    const cur = raw[userId] || { balance_egp: 0, updated_at: nowIso, ledger: [] };
    const curBal = round2(Number(cur.balance_egp || 0));

    if (curBal < amt) {
      return {
        ok: false,
        error: `رصيد حسابك (${curBal.toFixed(2)} ج.م) غير كافٍ لإتمام الطلب (${amt.toFixed(2)} ج.م). يمكنك تقديم طلب إضافة رصيد من صفحة حسابك.`,
      };
    }

    const nextBal = round2(curBal - amt);
    const entry: CustomerWalletLedgerEntry = {
      id: `LED-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      type: "order_debit",
      amount_egp: -amt,
      balance_after: nextBal,
      note,
      reference_id: orderRef,
      created_at: nowIso,
    };

    raw[userId] = {
      balance_egp: nextBal,
      updated_at: nowIso,
      ledger: [entry, ...(Array.isArray(cur.ledger) ? cur.ledger : [])].slice(0, 200),
    };

    await writeConfigRow(WALLETS_CONFIG_ID, "Customer Wallets Config", raw, exists);
    return { ok: true, newBalance: nextBal };
  });
}

export async function refundCustomerWalletForOrder(
  userId: string,
  amountEgp: number,
  orderRef: string,
  note: string,
): Promise<{ ok: boolean; newBalance: number }> {
  const amt = round2(amountEgp);
  return await withWalletLock(async () => {
    const { exists, raw } = await readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {});
    const nowIso = new Date().toISOString();
    const cur = raw[userId] || { balance_egp: 0, updated_at: nowIso, ledger: [] };
    const nextBal = round2(Number(cur.balance_egp || 0) + amt);
    const entry: CustomerWalletLedgerEntry = {
      id: `LED-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      type: "order_refund",
      amount_egp: amt,
      balance_after: nextBal,
      note,
      reference_id: orderRef,
      created_at: nowIso,
    };
    raw[userId] = {
      balance_egp: nextBal,
      updated_at: nowIso,
      ledger: [entry, ...(Array.isArray(cur.ledger) ? cur.ledger : [])].slice(0, 200),
    };
    await writeConfigRow(WALLETS_CONFIG_ID, "Customer Wallets Config", raw, exists);
    return { ok: true, newBalance: nextBal };
  });
}

export async function adminGetDepositRequestsServer(token: string) {
  await requireAdmin(token);
  const sba = getAdminClient() as any;

  const [{ raw: depositsDoc }, { raw: wallets }, { data: profiles }, emailMap] = await Promise.all([
    readConfigRow<{ requests?: DepositRequestRecord[] }>(DEPOSITS_CONFIG_ID, { requests: [] }),
    readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {}),
    sba.from("profiles").select("*").eq("role", "customer").order("created_at", { ascending: false }).limit(500),
    getUserEmailsMap(sba),
  ]);

  const requests = Array.isArray(depositsDoc?.requests) ? depositsDoc.requests : [];
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const customers = (profiles || []).map((p: any) => ({
    id: p.id,
    full_name: p.full_name || "عميل",
    email: emailMap.get(p.id) || "",
    phone: p.phone || null,
    balance_egp: round2(Number(wallets[p.id]?.balance_egp || 0)),
    created_at: p.created_at,
  }));

  return {
    ok: true,
    requests,
    pendingCount,
    customers,
  };
}

export async function adminReviewDepositRequestServer(
  token: string,
  body: {
    requestId?: string;
    action?: "approve" | "reject";
    approvedAmountEgp?: number;
    adminNote?: string;
  },
) {
  const { user: adminUser } = await requireAdmin(token);
  const requestId = String(body.requestId || "").trim();
  const action = body.action;
  const adminNote = String(body.adminNote || "").trim();

  if (!requestId) throw new Error("معرف الطلب مطلوب");
  if (action !== "approve" && action !== "reject") throw new Error("الإجراء غير صالح");

  return await withWalletLock(async () => {
    const depState = await readConfigRow<{ requests?: DepositRequestRecord[] }>(DEPOSITS_CONFIG_ID, { requests: [] });
    const list = Array.isArray(depState.raw.requests) ? [...depState.raw.requests] : [];
    const idx = list.findIndex((r) => r.id === requestId);
    if (idx === -1) throw new Error("طلب الإيداع غير موجود");

    const req = list[idx]!;
    if (req.status !== "pending") {
      throw new Error(`تمت مراجعة هذا الطلب مسبقاً (${req.status === "approved" ? "مقبول" : "مرفوض"})`);
    }

    const nowIso = new Date().toISOString();
    let newBalanceEgp: number | undefined;

    if (action === "approve") {
      const creditAmount =
        body.approvedAmountEgp !== undefined && Number(body.approvedAmountEgp) > 0
          ? round2(Number(body.approvedAmountEgp))
          : round2(Number(req.amount_egp));

      const walletState = await readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {});
      const wallets = { ...walletState.raw };
      const cur = wallets[req.user_id] || { balance_egp: 0, updated_at: nowIso, ledger: [] };
      const nextBal = round2(Number(cur.balance_egp || 0) + creditAmount);
      newBalanceEgp = nextBal;

      const methodLabel = DEPOSIT_METHODS.find((m) => m.id === req.method)?.label || req.method;
      const entry: CustomerWalletLedgerEntry = {
        id: `LED-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        type: "deposit_approved",
        amount_egp: creditAmount,
        balance_after: nextBal,
        note: `إضافة رصيد (${methodLabel}) — مرجع: ${req.reference}${adminNote ? ` • ${adminNote}` : ""}`,
        reference_id: req.id,
        created_at: nowIso,
      };

      wallets[req.user_id] = {
        balance_egp: nextBal,
        updated_at: nowIso,
        ledger: [entry, ...(Array.isArray(cur.ledger) ? cur.ledger : [])].slice(0, 200),
      };

      await writeConfigRow(WALLETS_CONFIG_ID, "Customer Wallets Config", wallets, walletState.exists);

      list[idx] = {
        ...req,
        status: "approved",
        approved_amount_egp: creditAmount,
        admin_note: adminNote || null,
        reviewed_at: nowIso,
        reviewed_by: adminUser.email || adminUser.id,
      };
    } else {
      list[idx] = {
        ...req,
        status: "rejected",
        admin_note: adminNote || null,
        reviewed_at: nowIso,
        reviewed_by: adminUser.email || adminUser.id,
      };
    }

    await writeConfigRow(DEPOSITS_CONFIG_ID, "Customer Deposit Requests", { requests: list }, depState.exists);

    return {
      ok: true,
      request: list[idx]!,
      newBalanceEgp,
    };
  });
}

export async function adminCreditCustomerWalletServer(
  token: string,
  body: { userId?: string; amountEgp?: number; note?: string },
) {
  await requireAdmin(token);
  const userId = String(body.userId || "").trim();
  const amount = round2(Number(body.amountEgp ?? 0));
  const note = String(body.note || "").trim();

  if (!userId) throw new Error("معرف العميل مطلوب");
  if (!Number.isFinite(amount) || amount === 0) throw new Error("أدخل مبلغاً صحيحاً غير صفري");

  return await withWalletLock(async () => {
    const walletState = await readConfigRow<Record<string, CustomerWalletRecord>>(WALLETS_CONFIG_ID, {});
    const wallets = { ...walletState.raw };
    const nowIso = new Date().toISOString();
    const cur = wallets[userId] || { balance_egp: 0, updated_at: nowIso, ledger: [] };
    const nextBal = round2(Math.max(0, Number(cur.balance_egp || 0) + amount));

    const entry: CustomerWalletLedgerEntry = {
      id: `LED-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      type: "admin_adjust",
      amount_egp: amount,
      balance_after: nextBal,
      note: note || (amount > 0 ? "إضافة رصيد يدوية من الإدارة" : "خصم/تعديل رصيد من الإدارة"),
      created_at: nowIso,
    };

    wallets[userId] = {
      balance_egp: nextBal,
      updated_at: nowIso,
      ledger: [entry, ...(Array.isArray(cur.ledger) ? cur.ledger : [])].slice(0, 200),
    };

    await writeConfigRow(WALLETS_CONFIG_ID, "Customer Wallets Config", wallets, walletState.exists);
    return { ok: true, userId, newBalanceEgp: nextBal };
  });
}
