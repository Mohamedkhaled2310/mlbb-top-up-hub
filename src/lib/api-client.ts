import type { FazerTopUpResponse, PlayerValidationResult } from "../types/store";

export async function loginWithPasswordApi(email: string, password: string): Promise<any> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return await res.json();
}

export async function registerCustomerApi(body: {
  fullName: string;
  email: string;
  phone?: string | undefined;
  password: string;
}): Promise<any> {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function getCustomerAccountApi(token: string): Promise<any> {
  const res = await fetch("/api/customer/account", {
    method: "GET",
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  return await res.json();
}

export async function createDepositRequestApi(
  token: string,
  body: { method: string; amount_egp: number; reference: string; note?: string | undefined },
): Promise<any> {
  const res = await fetch("/api/customer/deposit-requests", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminGetDepositRequestsApi(token: string): Promise<any> {
  const res = await fetch("/api/admin/deposit-requests", {
    method: "GET",
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  return await res.json();
}

export async function adminReviewDepositRequestApi(
  token: string,
  body: {
    requestId: string;
    action: "approve" | "reject";
    approvedAmountEgp?: number | undefined;
    adminNote?: string | undefined;
  },
): Promise<any> {
  const res = await fetch("/api/admin/deposit-requests/review", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminCreditCustomerWalletApi(
  token: string,
  body: { userId: string; amountEgp: number; note?: string },
): Promise<any> {
  const res = await fetch("/api/admin/customer-wallet/credit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function refreshSessionApi(refreshToken: string): Promise<any> {
  const res = await fetch("/api/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  return await res.json();
}

const inFlightStoreRequests = new Map<string, Promise<any>>();

export async function getStoreApi(gameId?: string, refresh?: boolean): Promise<any> {
  const params = new URLSearchParams();
  if (gameId) params.set("gameId", gameId);
  if (refresh) params.set("refresh", "1");
  const qs = params.toString() ? `?${params.toString()}` : "";
  const reqKey = `/api/store${qs}`;

  if (!refresh) {
    const existing = inFlightStoreRequests.get(reqKey);
    if (existing) return existing;
  }

  const p = fetch(reqKey, {
    method: "GET",
    cache: refresh ? "no-store" : "default",
  })
    .then((res) => res.json())
    .finally(() => {
      if (inFlightStoreRequests.get(reqKey) === p) {
        inFlightStoreRequests.delete(reqKey);
      }
    });

  if (!refresh) {
    inFlightStoreRequests.set(reqKey, p);
  }
  return p;
}

/** Lightweight homepage loader: ONLY games metadata, package counts, and 6 hot deals (~5-12 KB). */
export async function getStoreGamesApi(): Promise<any> {
  const reqKey = "/api/store/games";
  const existing = inFlightStoreRequests.get(reqKey);
  if (existing) return existing;
  const p = fetch(reqKey, { method: "GET", cache: "default" })
    .then((res) => res.json())
    .finally(() => {
      if (inFlightStoreRequests.get(reqKey) === p) inFlightStoreRequests.delete(reqKey);
    });
  inFlightStoreRequests.set(reqKey, p);
  return p;
}

/** Lightweight game-regions loader (< 1 KB for multi-region games; includes packages inline for 1-region games). */
export async function getStoreGameRegionsApi(gameId: string): Promise<any> {
  const reqKey = `/api/store/regions?gameId=${encodeURIComponent(gameId)}`;
  const existing = inFlightStoreRequests.get(reqKey);
  if (existing) return existing;
  const p = fetch(reqKey, { method: "GET", cache: "default" })
    .then((res) => res.json())
    .finally(() => {
      if (inFlightStoreRequests.get(reqKey) === p) inFlightStoreRequests.delete(reqKey);
    });
  inFlightStoreRequests.set(reqKey, p);
  return p;
}

/** Lightweight game+region packages loader (~3-20 KB). */
export async function getStoreGamePackagesApi(gameId: string, region?: string): Promise<any> {
  const sp = new URLSearchParams({ gameId });
  if (region) sp.set("region", region);
  const reqKey = `/api/store/packages?${sp.toString()}`;
  const existing = inFlightStoreRequests.get(reqKey);
  if (existing) return existing;
  const p = fetch(reqKey, { method: "GET", cache: "default" })
    .then((res) => res.json())
    .finally(() => {
      if (inFlightStoreRequests.get(reqKey) === p) inFlightStoreRequests.delete(reqKey);
    });
  inFlightStoreRequests.set(reqKey, p);
  return p;
}

/** Lightweight search endpoint returning max 6 matching packages. */
export async function searchStorePackagesApi(q: string, limit = 6, signal?: AbortSignal): Promise<any> {
  const sp = new URLSearchParams({ q, limit: String(limit) });
  const init: RequestInit = { method: "GET", cache: "default" };
  if (signal) init.signal = signal;
  const res = await fetch(`/api/store/search?${sp.toString()}`, init);
  return await res.json();
}

export async function validatePlayerApi(
  userId: string,
  zoneId?: string,
  gameId?: string,
  region?: string,
  fazerCategoryId?: string,
): Promise<PlayerValidationResult & { accountRegion?: string | null; region?: string | null }> {
  const res = await fetch("/api/fzr/validate-id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId,
      zoneId: zoneId || "",
      gameId: gameId || "mlbb",
      region,
      fazerCategoryId,
    }),
  });
  return await res.json();
}

export async function executeTopUpApi(data: {
  offerId: string;
  playerId: string;
  zoneId?: string;
  gameId?: string;
  fazerCategoryId?: string;
  region?: string;
  idempotencyKey?: string;
}): Promise<FazerTopUpResponse> {
  const res = await fetch("/api/fzr/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return await res.json();
}

export async function submitOrderApi(data: any, token?: string | null): Promise<any> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch("/api/orders/submit", { method: "POST", headers, body: JSON.stringify(data) });
  return await res.json();
}

export async function getOrderStatusApi(orderRefOrId: string, token?: string | null): Promise<any> {
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`/api/orders/status?order_ref=${encodeURIComponent(orderRefOrId)}`, {
    method: "GET",
    headers,
    cache: "no-store",
  });
  return await res.json().catch(() => ({ found: false }));
}

export async function getMerchantDashboardApi(token: string): Promise<any> {
  const res = await fetch("/api/merchant/dashboard", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return await res.json();
}

export async function adminListMerchantsApi(
  token: string,
  params: { page?: number; limit?: number; q?: string } = {},
): Promise<any> {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  if (params.q) sp.set("q", params.q);
  const res = await fetch(`/api/admin/merchants?${sp.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return await res.json();
}

export async function adminCreateMerchantApi(
  token: string,
  body: {
    email: string;
    password: string;
    fullName?: string;
    phone?: string;
    region?: string;
    country?: string;
    marginPercent?: number;
    initialBalanceEgp?: number;
    initialBalanceUsd?: number;
  },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/create", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminSetMerchantRegionApi(
  token: string,
  body: { merchant_id?: string; user_id?: string; region: string },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/region", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function updateMyNationalityApi(token: string, region: string): Promise<any> {
  const res = await fetch("/api/merchant/nationality", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ region }),
  });
  return await res.json();
}

export async function adminToggleMerchantApi(
  token: string,
  body: { merchant_id: string; is_active: boolean },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/toggle", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminListOrdersApi(token: string, limit = 30): Promise<any> {
  const res = await fetch(`/api/admin/orders?limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return await res.json();
}

export async function adminSyncOrderWithFazerApi(
  token: string,
  body: { order_id?: string; order_ref?: string },
): Promise<any> {
  const res = await fetch("/api/admin/orders/sync-fazer", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function merchantSyncOrderWithFazerApi(
  token: string,
  body: { order_id?: string; order_ref?: string },
): Promise<any> {
  const res = await fetch("/api/merchant/orders/sync-fazer", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminCreditMerchantApi(
  token: string,
  body: { merchant_id: string; amount?: number; amount_usd?: number; note?: string | undefined; account_id?: string | undefined },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/credit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminSetMerchantBalanceApi(
  token: string,
  body: { merchant_id: string; balance_usd?: number; balance_egp?: number; note?: string | undefined },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/balance", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminDeleteMerchantApi(
  token: string,
  merchantIdOrBody: string | { merchant_id?: string; merchantId?: string },
): Promise<any> {
  const merchantId = typeof merchantIdOrBody === "string" ? merchantIdOrBody : merchantIdOrBody.merchant_id || merchantIdOrBody.merchantId;
  const res = await fetch("/api/admin/merchants/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ merchant_id: merchantId }),
  });
  return await res.json();
}

export async function adminGetMerchantDetailsApi(
  token: string,
  merchantId: string,
): Promise<any> {
  const res = await fetch(`/api/admin/merchants/details?merchant_id=${encodeURIComponent(merchantId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return await res.json();
}

export async function adminSetMarginApi(
  token: string,
  body: { merchant_id: string; margin_percent: number },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/margin", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminSetMerchantPackagePriceApi(
  token: string,
  body: { merchant_id: string; offer_id: string; price_usd?: number | null; price_egp?: number | null },
): Promise<any> {
  const res = await fetch("/api/admin/merchants/package-price", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminResetMerchantCustomPricesApi(
  token: string,
  merchantId: string,
): Promise<any> {
  const res = await fetch("/api/admin/merchants/reset-custom-prices", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ merchant_id: merchantId }),
  });
  return await res.json();
}

export async function adminUpdateEgpRateApi(
  token: string,
  rateOrParams: number | { egp_rate: number; mode?: "manual" | "binance_auto" },
): Promise<any> {
  const body =
    typeof rateOrParams === "number"
      ? { egp_rate: rateOrParams, mode: "manual" }
      : { egp_rate: rateOrParams.egp_rate, mode: rateOrParams.mode || "manual" };
  const res = await fetch("/api/admin/settings/egp-rate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminSyncBinanceRateApi(token: string): Promise<any> {
  const res = await fetch("/api/admin/settings/sync-binance", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  return await res.json();
}

export async function adminUpdatePackagePriceApi(
  token: string,
  body: { offerId: string; costUsd: number; name?: string | undefined; active?: boolean | undefined },
): Promise<any> {
  const res = await fetch("/api/admin/packages/price", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function adminSyncFazerApi(token?: string, secret?: string): Promise<any> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (secret) headers["x-cron-secret"] = secret;
  const res = await fetch("/api/admin/sync-fazer", { method: "POST", headers });
  return await res.json();
}

export async function adminExploreFazerTopupsApi(token: string): Promise<any> {
  const res = await fetch("/api/admin/fazer-topups", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return await res.json();
}

export async function getMyProfileApi(token: string): Promise<any> {
  const res = await fetch("/api/me", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return await res.json();
}

export async function adminCancelAndRefundOrderApi(
  token: string,
  body: { orderId: string; reason?: string },
): Promise<any> {
  const res = await fetch("/api/admin/orders/cancel-refund", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function checkSystemStatusApi(): Promise<any> {
  const res = await fetch("/api/status", { method: "GET", cache: "no-store" });
  return await res.json();
}

// ---------- Star Light gift orders & admin expenses ----------

async function authedGet(path: string, token: string): Promise<any> {
  const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  return await res.json();
}

async function authedPost(path: string, token: string, body: unknown): Promise<any> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body ?? {}),
  });
  return await res.json();
}

export const merchantListStarlightOrdersApi = (token: string) => authedGet("/api/merchant/starlight-orders", token);
export const merchantCreateStarlightOrderApi = (
  token: string,
  body: { package_type: string; player_id: string; zone_id?: string | undefined; nickname?: string | undefined; quantity: number; merchant_note?: string | undefined },
) => authedPost("/api/merchant/starlight-orders/create", token, body);

export const adminListStarlightOrdersApi = (token: string, status?: string) =>
  authedGet(`/api/admin/starlight-orders${status ? `?status=${encodeURIComponent(status)}` : ""}`, token);
export const adminCreateStarlightOrderApi = (token: string, body: Record<string, unknown>) =>
  authedPost("/api/admin/starlight-orders/create", token, body);
export const adminUpdateStarlightOrderApi = (token: string, body: Record<string, unknown> & { id: string }) =>
  authedPost("/api/admin/starlight-orders/update", token, body);
export const adminDeleteStarlightOrderApi = (token: string, id: string) =>
  authedPost("/api/admin/starlight-orders/delete", token, { id });

export const adminListExpensesApi = (token: string, range: { from?: string; to?: string }) => {
  const qs = new URLSearchParams();
  if (range.from) qs.set("from", range.from);
  if (range.to) qs.set("to", range.to);
  const q = qs.toString();
  return authedGet(`/api/admin/expenses${q ? `?${q}` : ""}`, token);
};
export const adminCreateExpenseApi = (token: string, body: Record<string, unknown>) =>
  authedPost("/api/admin/expenses/create", token, body);
export const adminUpdateExpenseApi = (token: string, body: Record<string, unknown> & { id: string }) =>
  authedPost("/api/admin/expenses/update", token, body);
export const adminDeleteExpenseApi = (token: string, id: string) => authedPost("/api/admin/expenses/delete", token, { id });

// ---------- Finance (USD) ----------
const rangeQs = (range: { from?: string; to?: string }) => {
  const qs = new URLSearchParams();
  if (range.from) qs.set("from", range.from);
  if (range.to) qs.set("to", range.to);
  const q = qs.toString();
  return q ? `?${q}` : "";
};
export const adminFinanceOverviewApi = (token: string, range: { from?: string; to?: string }) =>
  authedGet(`/api/admin/finance/overview${rangeQs(range)}`, token);
export const adminListFinanceAccountsApi = (token: string) => authedGet("/api/admin/finance/accounts", token);
export const adminCreateFinanceAccountApi = (token: string, body: Record<string, unknown>) =>
  authedPost("/api/admin/finance/accounts/create", token, body);
export const adminUpdateFinanceAccountApi = (token: string, body: Record<string, unknown> & { id: string }) =>
  authedPost("/api/admin/finance/accounts/update", token, body);
export const adminDeleteFinanceAccountApi = (token: string, id: string) =>
  authedPost("/api/admin/finance/accounts/delete", token, { id });
export const adminListTransfersApi = (token: string, range: { from?: string; to?: string }) =>
  authedGet(`/api/admin/finance/transfers${rangeQs(range)}`, token);
export const adminCreateTransferApi = (token: string, body: Record<string, unknown>) =>
  authedPost("/api/admin/finance/transfers/create", token, body);
export const adminDeleteTransferApi = (token: string, id: string) =>
  authedPost("/api/admin/finance/transfers/delete", token, { id });

// ---------- FazerCards API v2 Additional Services ----------
export async function getGiftCardCategoriesApi(): Promise<any> {
  const res = await fetch("/api/services/giftcards", { cache: "no-store" });
  return await res.json();
}
export async function getGiftCardsByCategoryApi(categoryId: string): Promise<any> {
  const res = await fetch(`/api/services/giftcards/cards?category_id=${encodeURIComponent(categoryId)}`, {
    cache: "no-store",
  });
  return await res.json();
}
export async function getGameKeyCategoriesApi(): Promise<any> {
  const res = await fetch("/api/services/gamekeys", { cache: "no-store" });
  return await res.json();
}
export async function getGameKeysByGameApi(gameId: string): Promise<any> {
  const res = await fetch(`/api/services/gamekeys/keys?game_id=${encodeURIComponent(gameId)}`, {
    cache: "no-store",
  });
  return await res.json();
}
export async function getSteamTopupRatesApi(): Promise<any> {
  const res = await fetch("/api/services/steam-topup/rates", { cache: "no-store" });
  return await res.json();
}
export async function checkSteamLoginApi(steamLogin: string): Promise<any> {
  const res = await fetch("/api/services/steam-topup/check-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ steamLogin }),
  });
  return await res.json();
}
export async function listSteamGiftGamesApi(q = "", limit = 60): Promise<any> {
  const sp = new URLSearchParams();
  if (q.trim()) sp.set("q", q.trim());
  sp.set("limit", String(limit));
  const res = await fetch(`/api/services/steam-gifts/games?${sp.toString()}`, { cache: "no-store" });
  return await res.json();
}
export async function getSteamGiftOffersApi(appid: number): Promise<any> {
  const res = await fetch(`/api/services/steam-gifts/offers?appid=${encodeURIComponent(String(appid))}`, {
    cache: "no-store",
  });
  return await res.json();
}
export async function getTelegramQuotesApi(): Promise<any> {
  const res = await fetch("/api/services/telegram/quotes", { cache: "no-store" });
  return await res.json();
}
export async function listManualServicesApi(): Promise<any> {
  const res = await fetch("/api/services/manual-services", { cache: "no-store" });
  return await res.json();
}
export async function getManualServiceOffersApi(id: string): Promise<any> {
  const res = await fetch(`/api/services/manual-services/offers?id=${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  return await res.json();
}
export async function submitServiceOrderApi(
  serviceType: string,
  payload: Record<string, unknown>,
  token?: string | null,
): Promise<any> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch("/api/services/order", {
    method: "POST",
    headers,
    body: JSON.stringify({ serviceType, payload }),
  });
  return await res.json();
}
