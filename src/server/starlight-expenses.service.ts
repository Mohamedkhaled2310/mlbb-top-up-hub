import { getAdminClient, getUserEmailsMap, requireAdmin, requireUser } from "./store.service";
import { EXPENSE_CATEGORIES, STARLIGHT_PACKAGES, STARLIGHT_STATUSES } from "../lib/starlight";

const PACKAGE_TYPES = Object.keys(STARLIGHT_PACKAGES);
const STATUS_VALUES = STARLIGHT_STATUSES.map((s) => s.value as string);
const CATEGORY_VALUES = EXPENSE_CATEGORIES.map((c) => c.value as string);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanText(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return null;
  const s = String(value).trim().slice(0, max);
  return s ? s : null;
}

function parsePlayerId(value: unknown): string {
  const s = String(value ?? "")
    .replace(/\s+/g, "")
    .trim();
  if (!/^\d{3,32}$/.test(s)) throw new Error("ID اللاعب غير صحيح (أرقام فقط)");
  return s;
}

function parseZoneId(value: unknown): string | null {
  const s = String(value ?? "")
    .replace(/\s+/g, "")
    .trim();
  if (!s) return null;
  if (!/^\d{1,10}$/.test(s)) throw new Error("Zone ID غير صحيح (أرقام فقط)");
  return s;
}

function parseQuantity(value: unknown): number {
  const n = Math.floor(Number(value ?? 1));
  if (!Number.isFinite(n) || n < 1 || n > 100) throw new Error("الكمية يجب أن تكون بين 1 و 100");
  return n;
}

function parsePackageType(value: unknown): string {
  const s = String(value ?? "");
  if (!PACKAGE_TYPES.includes(s)) throw new Error("نوع الباقة غير صحيح");
  return s;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseOptionalUuid(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const s = String(value).trim();
  if (!UUID_RE.test(s)) throw new Error("معرف غير صحيح");
  return s;
}

function parseOptionalMoney(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error("السعر غير صحيح");
  return Math.round(n * 100) / 100;
}

// order_ref comes from the DB default: SL + zero-padded sequence (SL001, SL002, ...)
async function insertStarlightOrder(sb: any, row: Record<string, unknown>) {
  const { data, error } = await sb.from("starlight_orders").insert(row).select().single();
  if (error) throw new Error(error.message);
  return data;
}

/* ------------------------------------------------------------------ */
/* Star Light orders: merchant side                                     */
/* ------------------------------------------------------------------ */

async function requireActiveMerchant(token: string) {
  const { user } = await requireUser(token);
  const sb = getAdminClient() as any;
  const { data: merchant, error } = await sb
    .from("merchant_accounts")
    .select("id, is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!merchant) throw new Error("هذا الحساب ليس حساب تاجر");
  if (!merchant.is_active) throw new Error("حساب التاجر موقوف، تواصل مع الإدارة");
  return { user, merchant, sb };
}

export async function merchantCreateStarlightOrder(token: string, body: any) {
  const { user, merchant, sb } = await requireActiveMerchant(token);

  // Throttle accidental double-clicks / spam: max 20 open requests per merchant
  const { count } = await sb
    .from("starlight_orders")
    .select("id", { count: "exact", head: true })
    .eq("merchant_id", merchant.id)
    .eq("status", "awaiting_payment");
  if ((count ?? 0) >= 20) {
    throw new Error("لديك طلبات كثيرة لم يتم دفعها بعد، أكمل الدفع مع الإدارة أولاً");
  }

  const order = await insertStarlightOrder(sb, {
    package_type: parsePackageType(body?.package_type),
    merchant_id: merchant.id,
    player_id: parsePlayerId(body?.player_id),
    zone_id: parseZoneId(body?.zone_id),
    nickname: cleanText(body?.nickname, 64),
    quantity: parseQuantity(body?.quantity),
    merchant_note: cleanText(body?.merchant_note, 500),
    status: "awaiting_payment",
    created_by: user.id,
  });
  return { success: true, order, merchant_email: user.email ?? null };
}

export async function merchantListStarlightOrders(token: string) {
  const { merchant, sb } = await requireActiveMerchant(token);
  const { data, error } = await sb
    .from("starlight_orders")
    .select(
      "id, order_ref, package_type, player_id, zone_id, nickname, quantity, status, price_usd, merchant_note, created_at, delivered_at",
    )
    .eq("merchant_id", merchant.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return { orders: data || [] };
}

/* ------------------------------------------------------------------ */
/* Star Light orders: admin side                                        */
/* ------------------------------------------------------------------ */

export async function adminListStarlightOrders(
  token: string,
  opts: { status?: string | null; limit?: number },
) {
  await requireAdmin(token);
  const sb = getAdminClient() as any;
  const limit = Math.min(Math.max(Number(opts.limit) || 300, 1), 1000);
  let query = sb
    .from("starlight_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (opts.status && STATUS_VALUES.includes(opts.status)) query = query.eq("status", opts.status);
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const merchantIds = Array.from(
    new Set((data || []).map((o: any) => o.merchant_id).filter(Boolean)),
  );
  const merchantEmail = new Map<string, string>();
  if (merchantIds.length > 0) {
    const [{ data: merchants }, emails] = await Promise.all([
      sb.from("merchant_accounts").select("id, user_id").in("id", merchantIds),
      getUserEmailsMap(sb),
    ]);
    for (const m of merchants || []) {
      const email = emails.get(m.user_id);
      if (email) merchantEmail.set(m.id, email);
    }
  }

  const orders = (data || []).map((o: any) => ({
    ...o,
    merchant_email: o.merchant_id ? (merchantEmail.get(o.merchant_id) ?? null) : null,
  }));

  const counts: Record<string, number> = Object.fromEntries(STATUS_VALUES.map((s) => [s, 0]));
  let revenueUsd = 0;
  let costUsd = 0;
  for (const o of orders) {
    counts[o.status] = (counts[o.status] ?? 0) + 1;
    if (o.status !== "cancelled" && o.status !== "awaiting_payment") {
      revenueUsd += Number(o.price_usd || 0);
      costUsd += Number(o.cost_usd || 0);
    }
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    orders,
    counts,
    revenue_usd: r2(revenueUsd),
    cost_usd: r2(costUsd),
    profit_usd: r2(revenueUsd - costUsd),
  };
}

export async function adminCreateStarlightOrder(token: string, body: any) {
  const { user } = await requireAdmin(token);
  const sb = getAdminClient() as any;
  const merchantId = cleanText(body?.merchant_id, 64);
  const storeName = cleanText(body?.store_name, 120);
  if (!merchantId && !storeName) throw new Error("اختر التاجر أو اكتب اسم المتجر");
  const status = STATUS_VALUES.includes(body?.status) ? body.status : "awaiting_payment";
  const now = new Date().toISOString();
  const order = await insertStarlightOrder(sb, {
    package_type: parsePackageType(body?.package_type),
    merchant_id: merchantId,
    store_name: storeName,
    player_id: parsePlayerId(body?.player_id),
    zone_id: parseZoneId(body?.zone_id),
    nickname: cleanText(body?.nickname, 64),
    quantity: parseQuantity(body?.quantity),
    price_usd: parseOptionalMoney(body?.price_usd),
    cost_usd: parseOptionalMoney(body?.cost_usd),
    admin_note: cleanText(body?.admin_note, 1000),
    status,
    paid_at: ["paid", "processing", "delivered"].includes(status) ? now : null,
    delivered_at: status === "delivered" ? now : null,
    created_by: user.id,
  });
  return { success: true, order };
}

export async function adminUpdateStarlightOrder(token: string, body: any) {
  await requireAdmin(token);
  const id = cleanText(body?.id, 64);
  if (!id) throw new Error("معرف الطلب مطلوب");
  const sb = getAdminClient() as any;
  const { data: current, error: readErr } = await sb
    .from("starlight_orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (readErr) throw new Error(readErr.message);
  if (!current) throw new Error("الطلب غير موجود");

  const patch: Record<string, unknown> = {};
  const now = new Date().toISOString();
  if (body?.status !== undefined) {
    if (!STATUS_VALUES.includes(body.status)) throw new Error("حالة غير صحيحة");
    patch["status"] = body.status;
    if (["paid", "processing", "delivered"].includes(body.status) && !current.paid_at)
      patch["paid_at"] = now;
    if (body.status === "awaiting_payment") patch["paid_at"] = null;
    if (body.status === "delivered" && !current.delivered_at) patch["delivered_at"] = now;
    if (body.status !== "delivered") patch["delivered_at"] = null;
  }
  if (body?.price_usd !== undefined) patch["price_usd"] = parseOptionalMoney(body.price_usd);
  if (body?.cost_usd !== undefined) patch["cost_usd"] = parseOptionalMoney(body.cost_usd);
  if (body?.admin_note !== undefined) patch["admin_note"] = cleanText(body.admin_note, 1000);
  if (body?.store_name !== undefined) patch["store_name"] = cleanText(body.store_name, 120);
  if (body?.player_id !== undefined) patch["player_id"] = parsePlayerId(body.player_id);
  if (body?.zone_id !== undefined) patch["zone_id"] = parseZoneId(body.zone_id);
  if (body?.nickname !== undefined) patch["nickname"] = cleanText(body.nickname, 64);
  if (body?.quantity !== undefined) patch["quantity"] = parseQuantity(body.quantity);
  if (body?.package_type !== undefined) patch["package_type"] = parsePackageType(body.package_type);
  if (Object.keys(patch).length === 0) return { success: true, order: current };

  const { data, error } = await sb
    .from("starlight_orders")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { success: true, order: data };
}

export async function adminDeleteStarlightOrder(token: string, body: any) {
  await requireAdmin(token);
  const id = cleanText(body?.id, 64);
  if (!id) throw new Error("معرف الطلب مطلوب");
  const sb = getAdminClient() as any;
  const { error } = await sb.from("starlight_orders").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { success: true };
}

/* ------------------------------------------------------------------ */
/* Expenses (admin only)                                                */
/* ------------------------------------------------------------------ */

function parseExpenseInput(body: any, partial: boolean) {
  const row: Record<string, unknown> = {};
  if (!partial || body?.title !== undefined) {
    const title = cleanText(body?.title, 200);
    if (!title) throw new Error("اكتب وصف المصروف");
    row["title"] = title;
  }
  if (!partial || body?.amount_usd !== undefined) {
    const amount = Number(body?.amount_usd);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("المبلغ يجب أن يكون أكبر من صفر");
    row["amount_usd"] = Math.round(amount * 100) / 100;
  }
  if (!partial || body?.account_id !== undefined)
    row["account_id"] = parseOptionalUuid(body?.account_id);
  if (!partial || body?.category !== undefined) {
    const category = String(body?.category ?? "other");
    if (!CATEGORY_VALUES.includes(category)) throw new Error("تصنيف غير صحيح");
    row["category"] = category;
  }
  if (!partial || body?.expense_date !== undefined) {
    const date = String(body?.expense_date ?? "").trim();
    if (date && !DATE_RE.test(date)) throw new Error("التاريخ غير صحيح");
    row["expense_date"] = date || new Date().toISOString().slice(0, 10);
  }
  if (!partial || body?.payment_method !== undefined)
    row["payment_method"] = cleanText(body?.payment_method, 80);
  if (!partial || body?.notes !== undefined) row["notes"] = cleanText(body?.notes, 1000);
  return row;
}

export async function adminListExpenses(
  token: string,
  opts: { from?: string | null; to?: string | null },
) {
  await requireAdmin(token);
  const sb = getAdminClient() as any;
  let query = sb
    .from("expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(2000);
  if (opts.from && DATE_RE.test(opts.from)) query = query.gte("expense_date", opts.from);
  if (opts.to && DATE_RE.test(opts.to)) query = query.lte("expense_date", opts.to);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return { expenses: data || [] };
}

export async function adminCreateExpense(token: string, body: any) {
  const { user } = await requireAdmin(token);
  const sb = getAdminClient() as any;
  const { data, error } = await sb
    .from("expenses")
    .insert({ ...parseExpenseInput(body, false), created_by: user.id })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { success: true, expense: data };
}

export async function adminUpdateExpense(token: string, body: any) {
  await requireAdmin(token);
  const id = cleanText(body?.id, 64);
  if (!id) throw new Error("معرف المصروف مطلوب");
  const sb = getAdminClient() as any;
  const { data, error } = await sb
    .from("expenses")
    .update(parseExpenseInput(body, true))
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { success: true, expense: data };
}

export async function adminDeleteExpense(token: string, body: any) {
  await requireAdmin(token);
  const id = cleanText(body?.id, 64);
  if (!id) throw new Error("معرف المصروف مطلوب");
  const sb = getAdminClient() as any;
  const { error } = await sb.from("expenses").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { success: true };
}
