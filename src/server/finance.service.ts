// Admin finance (USD only): P&L overview linked to merchant sales, wallet top-ups, Star Light orders,
// expenses, and treasury accounts/transfers. Retail (customer) orders are intentionally excluded.
import {
  enrichOrderWithUsd,
  getAdminClient,
  getCachedStoreSettings,
  getUserEmailsMap,
  requireAdmin,
} from "./store.service";
import { parseOptionalUuid } from "./starlight-expenses.service";
import { ACCOUNT_KINDS, TRANSFER_KINDS } from "../lib/starlight";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ACCOUNT_KIND_VALUES = ACCOUNT_KINDS.map((k) => k.value as string);
const TRANSFER_DIRECTION = new Map(TRANSFER_KINDS.map((k) => [k.value as string, k.direction]));
const MANUAL_TRANSFER_KINDS = TRANSFER_KINDS.filter((k) => k.manual).map((k) => k.value as string);
const PAID_STARLIGHT = ["paid", "processing", "delivered"];

const r2 = (n: number) => Math.round(n * 100) / 100;

function cleanText(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return null;
  const s = String(value).trim().slice(0, max);
  return s ? s : null;
}

function parseAmount(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error("المبلغ يجب أن يكون أكبر من صفر");
  return r2(n);
}

/** Cairo calendar day of a timestamp, as YYYY-MM-DD. */
function cairoDay(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(iso));
}

/** UTC instant of Cairo midnight for a YYYY-MM-DD day (handles DST). */
function cairoMidnightUtc(day: string): string {
  const guess = new Date(`${day}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(guess);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asCairo = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const offsetMs = asCairo - guess.getTime();
  return new Date(guess.getTime() - offsetMs).toISOString();
}

function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function resolveRange(opts: { from?: string | null; to?: string | null }) {
  const today = cairoDay(new Date());
  const to = opts.to && DATE_RE.test(opts.to) ? opts.to : today;
  const from = opts.from && DATE_RE.test(opts.from) ? opts.from : `${to.slice(0, 8)}01`;
  if (from > to) throw new Error("تاريخ البداية بعد تاريخ النهاية");
  return { from, to, fromTs: cairoMidnightUtc(from), toTs: cairoMidnightUtc(nextDay(to)) };
}

async function fetchAll<T>(build: (from: number, to: number) => any, cap = 20000): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; offset < cap; offset += 1000) {
    const { data, error } = await build(offset, offset + 999);
    if (error) throw new Error(error.message);
    out.push(...((data || []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function merchantEmailMap(sb: any, merchantIds: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (merchantIds.length === 0) return result;
  const [{ data: merchants }, emails] = await Promise.all([
    sb.from("merchant_accounts").select("id, user_id").in("id", merchantIds),
    getUserEmailsMap(sb),
  ]);
  for (const m of merchants || []) {
    const email = emails.get(m.user_id);
    if (email) result.set(m.id, email);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Treasury accounts                                                    */
/* ------------------------------------------------------------------ */

async function computeAccountBalances(sb: any) {
  const [{ data: accounts, error }, transfers, expenses] = await Promise.all([
    sb.from("finance_accounts").select("*").order("created_at", { ascending: true }),
    fetchAll<any>((a, b) =>
      sb
        .from("finance_transfers")
        .select("kind, amount_usd, account_id, to_account_id")
        .range(a, b),
    ),
    fetchAll<any>((a, b) =>
      sb
        .from("expenses")
        .select("amount_usd, account_id")
        .not("account_id", "is", null)
        .range(a, b),
    ),
  ]);
  if (error) throw new Error(error.message);
  const delta = new Map<string, { inflow: number; outflow: number }>();
  const bump = (id: string | null, key: "inflow" | "outflow", amount: number) => {
    if (!id) return;
    const cur = delta.get(id) || { inflow: 0, outflow: 0 };
    cur[key] += amount;
    delta.set(id, cur);
  };
  for (const t of transfers) {
    const amount = Number(t.amount_usd) || 0;
    const dir = TRANSFER_DIRECTION.get(t.kind) ?? 0;
    if (t.kind === "internal") {
      bump(t.account_id, "outflow", amount);
      bump(t.to_account_id, "inflow", amount);
    } else if (dir > 0) bump(t.account_id, "inflow", amount);
    else if (dir < 0) bump(t.account_id, "outflow", amount);
  }
  for (const e of expenses) bump(e.account_id, "outflow", Number(e.amount_usd) || 0);

  return (accounts || []).map((a: any) => {
    const d = delta.get(a.id) || { inflow: 0, outflow: 0 };
    return {
      ...a,
      inflow_usd: r2(d.inflow),
      outflow_usd: r2(d.outflow),
      balance_usd: r2(Number(a.opening_balance_usd || 0) + d.inflow - d.outflow),
    };
  });
}

export async function adminListFinanceAccounts(token: string) {
  await requireAdmin(token);
  return { accounts: await computeAccountBalances(getAdminClient() as any) };
}

function parseAccountInput(body: any, partial: boolean) {
  const row: Record<string, unknown> = {};
  if (!partial || body?.name !== undefined) {
    const name = cleanText(body?.name, 80);
    if (!name) throw new Error("اكتب اسم الحساب");
    row["name"] = name;
  }
  if (!partial || body?.kind !== undefined) {
    const kind = String(body?.kind ?? "other");
    if (!ACCOUNT_KIND_VALUES.includes(kind)) throw new Error("نوع الحساب غير صحيح");
    row["kind"] = kind;
  }
  if (!partial || body?.opening_balance_usd !== undefined) {
    const n = Number(body?.opening_balance_usd ?? 0);
    if (!Number.isFinite(n)) throw new Error("الرصيد الافتتاحي غير صحيح");
    row["opening_balance_usd"] = r2(n);
  }
  if (body?.is_active !== undefined) row["is_active"] = Boolean(body.is_active);
  return row;
}

export async function adminCreateFinanceAccount(token: string, body: any) {
  await requireAdmin(token);
  const sb = getAdminClient() as any;
  const { data, error } = await sb
    .from("finance_accounts")
    .insert(parseAccountInput(body, false))
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { success: true, account: data };
}

export async function adminUpdateFinanceAccount(token: string, body: any) {
  await requireAdmin(token);
  const id = parseOptionalUuid(body?.id);
  if (!id) throw new Error("معرف الحساب مطلوب");
  const sb = getAdminClient() as any;
  const { data, error } = await sb
    .from("finance_accounts")
    .update(parseAccountInput(body, true))
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { success: true, account: data };
}

export async function adminDeleteFinanceAccount(token: string, body: any) {
  await requireAdmin(token);
  const id = parseOptionalUuid(body?.id);
  if (!id) throw new Error("معرف الحساب مطلوب");
  const sb = getAdminClient() as any;
  const [{ count: t1 }, { count: t2 }, { count: e1 }] = await Promise.all([
    sb.from("finance_transfers").select("id", { count: "exact", head: true }).eq("account_id", id),
    sb
      .from("finance_transfers")
      .select("id", { count: "exact", head: true })
      .eq("to_account_id", id),
    sb.from("expenses").select("id", { count: "exact", head: true }).eq("account_id", id),
  ]);
  if ((t1 ?? 0) + (t2 ?? 0) + (e1 ?? 0) > 0) {
    throw new Error("الحساب عليه حركات مسجلة؛ أوقفه بدلاً من حذفه عشان الأرصدة ما تتلخبطش");
  }
  const { error } = await sb.from("finance_accounts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { success: true };
}

/* ------------------------------------------------------------------ */
/* Transfers                                                            */
/* ------------------------------------------------------------------ */

export async function adminListTransfers(
  token: string,
  opts: { from?: string | null; to?: string | null },
) {
  await requireAdmin(token);
  const sb = getAdminClient() as any;
  const { from, to } = resolveRange(opts);
  const transfers = await fetchAll<any>((a, b) =>
    sb
      .from("finance_transfers")
      .select("*")
      .gte("occurred_on", from)
      .lte("occurred_on", to)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .range(a, b),
  );
  const emails = await merchantEmailMap(
    sb,
    Array.from(new Set(transfers.map((t) => t.merchant_id).filter(Boolean))),
  );
  return {
    transfers: transfers.map((t) => ({
      ...t,
      merchant_email: t.merchant_id ? (emails.get(t.merchant_id) ?? null) : null,
    })),
  };
}

/** Records a treasury movement. Merchant top-ups are created by the merchant credit flow, not here. */
export async function insertTransfer(
  sb: any,
  row: {
    kind: string;
    amount_usd: number;
    account_id: string | null;
    to_account_id?: string | null;
    merchant_id?: string | null;
    occurred_on?: string;
    note?: string | null;
    created_by?: string | null;
  },
) {
  const { data, error } = await sb.from("finance_transfers").insert(row).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function adminCreateTransfer(token: string, body: any) {
  const { user } = await requireAdmin(token);
  const kind = String(body?.kind ?? "");
  if (!MANUAL_TRANSFER_KINDS.includes(kind)) throw new Error("نوع الحركة غير صحيح");
  const accountId = parseOptionalUuid(body?.account_id);
  const toAccountId = parseOptionalUuid(body?.to_account_id);
  if (!accountId) throw new Error("اختر الحساب");
  if (kind === "internal" && (!toAccountId || toAccountId === accountId)) {
    throw new Error("اختر حساباً مختلفاً للتحويل إليه");
  }
  const date = String(body?.occurred_on ?? "").trim();
  if (date && !DATE_RE.test(date)) throw new Error("التاريخ غير صحيح");
  const transfer = await insertTransfer(getAdminClient() as any, {
    kind,
    amount_usd: parseAmount(body?.amount_usd),
    account_id: accountId,
    to_account_id: kind === "internal" ? toAccountId : null,
    occurred_on: date || cairoDay(new Date()),
    note: cleanText(body?.note, 500),
    created_by: user.id,
  });
  return { success: true, transfer };
}

export async function adminDeleteTransfer(token: string, body: any) {
  await requireAdmin(token);
  const id = parseOptionalUuid(body?.id);
  if (!id) throw new Error("معرف الحركة مطلوب");
  const sb = getAdminClient() as any;
  const { error } = await sb.from("finance_transfers").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { success: true };
}

/* ------------------------------------------------------------------ */
/* Overview / P&L                                                       */
/* ------------------------------------------------------------------ */

export async function adminFinanceOverview(
  token: string,
  opts: { from?: string | null; to?: string | null },
) {
  await requireAdmin(token);
  const sb = getAdminClient() as any;
  const { from, to, fromTs, toTs } = resolveRange(opts);
  const settings = await getCachedStoreSettings(sb);
  const egpRate = Number(settings?.egp_rate) || 50;

  const [orders, ledger, starlight, expenses, transfers, accounts] = await Promise.all([
    fetchAll<any>((a, b) =>
      sb
        .from("orders")
        .select("id, merchant_id, game_id, items, total_egp, created_at")
        .eq("status", "success")
        .not("merchant_id", "is", null)
        .gte("created_at", fromTs)
        .lt("created_at", toTs)
        .range(a, b),
    ),
    fetchAll<any>((a, b) =>
      sb
        .from("wallet_ledger")
        .select("merchant_id, amount, entry_type, created_at")
        .in("entry_type", ["admin_credit", "refund", "adjustment"])
        .gte("created_at", fromTs)
        .lt("created_at", toTs)
        .range(a, b),
    ),
    fetchAll<any>((a, b) =>
      sb
        .from("starlight_orders")
        .select("price_usd, cost_usd, quantity, paid_at, created_at, status, package_type")
        .in("status", PAID_STARLIGHT)
        .gte("paid_at", fromTs)
        .lt("paid_at", toTs)
        .range(a, b),
    ),
    fetchAll<any>((a, b) =>
      sb
        .from("expenses")
        .select("amount_usd, category, expense_date")
        .gte("expense_date", from)
        .lte("expense_date", to)
        .range(a, b),
    ),
    fetchAll<any>((a, b) =>
      sb
        .from("finance_transfers")
        .select("kind, amount_usd, occurred_on")
        .gte("occurred_on", from)
        .lte("occurred_on", to)
        .range(a, b),
    ),
    computeAccountBalances(sb),
  ]);

  // Daily buckets for every day in range
  type Day = {
    date: string;
    sales_usd: number;
    sales_profit_usd: number;
    starlight_profit_usd: number;
    expenses_usd: number;
    net_usd: number;
  };
  const days = new Map<string, Day>();
  for (let d = from; d <= to; d = nextDay(d)) {
    days.set(d, {
      date: d,
      sales_usd: 0,
      sales_profit_usd: 0,
      starlight_profit_usd: 0,
      expenses_usd: 0,
      net_usd: 0,
    });
    if (days.size > 400) break;
  }
  const dayOf = (iso: string) => days.get(cairoDay(iso));

  // Merchant sales
  const sales = { orders: 0, revenue_usd: 0, cost_usd: 0, profit_usd: 0 };
  const byGame = new Map<string, { revenue: number; profit: number; orders: number }>();
  const byMerchant = new Map<string, { revenue: number; profit: number; orders: number }>();
  for (const o of orders) {
    const e = enrichOrderWithUsd(o, egpRate);
    const revenue = Number(e.total_usd) || 0;
    const cost = Number(e.total_cost_usd) || 0;
    const profit = revenue - cost;
    sales.orders += 1;
    sales.revenue_usd += revenue;
    sales.cost_usd += cost;
    const g = byGame.get(o.game_id || "other") || { revenue: 0, profit: 0, orders: 0 };
    g.revenue += revenue;
    g.profit += profit;
    g.orders += 1;
    byGame.set(o.game_id || "other", g);
    const m = byMerchant.get(o.merchant_id) || { revenue: 0, profit: 0, orders: 0 };
    m.revenue += revenue;
    m.profit += profit;
    m.orders += 1;
    byMerchant.set(o.merchant_id, m);
    const day = dayOf(o.created_at);
    if (day) {
      day.sales_usd += revenue;
      day.sales_profit_usd += profit;
    }
  }
  sales.profit_usd = sales.revenue_usd - sales.cost_usd;

  // Star Light (recognised when paid)
  const sl = { orders: 0, revenue_usd: 0, cost_usd: 0, profit_usd: 0, missing_cost: 0 };
  for (const o of starlight) {
    const revenue = Number(o.price_usd) || 0;
    const cost = Number(o.cost_usd) || 0;
    sl.orders += 1;
    sl.revenue_usd += revenue;
    sl.cost_usd += cost;
    if (o.cost_usd == null) sl.missing_cost += 1;
    const day = dayOf(o.paid_at || o.created_at);
    if (day) day.starlight_profit_usd += revenue - cost;
  }
  sl.profit_usd = sl.revenue_usd - sl.cost_usd;

  // Operating expenses
  let expensesTotal = 0;
  const byCategory = new Map<string, number>();
  for (const e of expenses) {
    const amount = Number(e.amount_usd) || 0;
    expensesTotal += amount;
    byCategory.set(e.category, (byCategory.get(e.category) || 0) + amount);
    const day = days.get(e.expense_date);
    if (day) day.expenses_usd += amount;
  }

  // Merchant wallet movements (authoritative source for top-ups)
  const wallet = { topups_usd: 0, topups_count: 0, refunds_usd: 0, adjustments_usd: 0 };
  for (const l of ledger) {
    const amount = Number(l.amount) || 0;
    if (l.entry_type === "admin_credit") {
      wallet.topups_usd += amount;
      wallet.topups_count += 1;
    } else if (l.entry_type === "refund") wallet.refunds_usd += amount;
    else wallet.adjustments_usd += amount;
  }

  // Treasury cash flow in range (internal moves net to zero, so they're excluded)
  const cash = { in_usd: 0, out_usd: 0, by_kind: {} as Record<string, number> };
  for (const t of transfers) {
    const amount = Number(t.amount_usd) || 0;
    cash.by_kind[t.kind] = r2((cash.by_kind[t.kind] || 0) + amount);
    const dir = TRANSFER_DIRECTION.get(t.kind) ?? 0;
    if (dir > 0) cash.in_usd += amount;
    else if (dir < 0) cash.out_usd += amount;
  }
  cash.out_usd += expensesTotal;

  for (const d of days.values()) {
    d.net_usd = r2(d.sales_profit_usd + d.starlight_profit_usd - d.expenses_usd);
    d.sales_usd = r2(d.sales_usd);
    d.sales_profit_usd = r2(d.sales_profit_usd);
    d.starlight_profit_usd = r2(d.starlight_profit_usd);
    d.expenses_usd = r2(d.expenses_usd);
  }

  const emails = await merchantEmailMap(sb, Array.from(byMerchant.keys()));
  const grossProfit = sales.profit_usd + sl.profit_usd;

  return {
    range: { from, to },
    sales: {
      orders: sales.orders,
      revenue_usd: r2(sales.revenue_usd),
      cost_usd: r2(sales.cost_usd),
      profit_usd: r2(sales.profit_usd),
    },
    starlight: {
      orders: sl.orders,
      revenue_usd: r2(sl.revenue_usd),
      cost_usd: r2(sl.cost_usd),
      profit_usd: r2(sl.profit_usd),
      missing_cost: sl.missing_cost,
    },
    expenses: {
      total_usd: r2(expensesTotal),
      by_category: Array.from(byCategory.entries())
        .map(([category, amount]) => ({ category, amount_usd: r2(amount) }))
        .sort((a, b) => b.amount_usd - a.amount_usd),
    },
    gross_profit_usd: r2(grossProfit),
    net_profit_usd: r2(grossProfit - expensesTotal),
    wallet: {
      topups_usd: r2(wallet.topups_usd),
      topups_count: wallet.topups_count,
      refunds_usd: r2(wallet.refunds_usd),
      adjustments_usd: r2(wallet.adjustments_usd),
    },
    cash: {
      in_usd: r2(cash.in_usd),
      out_usd: r2(cash.out_usd),
      net_usd: r2(cash.in_usd - cash.out_usd),
      by_kind: cash.by_kind,
    },
    accounts,
    treasury_total_usd: r2(
      accounts.filter((a: any) => a.is_active).reduce((s: number, a: any) => s + a.balance_usd, 0),
    ),
    daily: Array.from(days.values()),
    by_game: Array.from(byGame.entries())
      .map(([game_id, v]) => ({
        game_id,
        orders: v.orders,
        revenue_usd: r2(v.revenue),
        profit_usd: r2(v.profit),
      }))
      .sort((a, b) => b.profit_usd - a.profit_usd),
    top_merchants: Array.from(byMerchant.entries())
      .map(([merchant_id, v]) => ({
        merchant_id,
        email: emails.get(merchant_id) ?? null,
        orders: v.orders,
        revenue_usd: r2(v.revenue),
        profit_usd: r2(v.profit),
      }))
      .sort((a, b) => b.revenue_usd - a.revenue_usd)
      .slice(0, 10),
  };
}

/** Called after a successful merchant credit: logs the incoming money on the chosen treasury account. */
export async function recordMerchantTopupTransfer(
  token: string,
  opts: { merchantId: string; amountUsd: number; accountId: unknown; note?: string | null },
) {
  const accountId = parseOptionalUuid(opts.accountId);
  if (!accountId) return null;
  const { user } = await requireAdmin(token);
  return insertTransfer(getAdminClient() as any, {
    kind: "merchant_topup",
    amount_usd: r2(opts.amountUsd),
    account_id: accountId,
    merchant_id: opts.merchantId,
    occurred_on: cairoDay(new Date()),
    note: cleanText(opts.note, 500),
    created_by: user.id,
  });
}
