import { FazerCardsService } from "./fazercards.service";
import { FazerServicesService } from "./fazer-services.service";
import { checkRateLimit, getClientIp, rateLimitResponse } from "./rate-limit";
import {
  adminCreditCustomerWalletServer,
  adminGetDepositRequestsServer,
  adminReviewDepositRequestServer,
  createDepositRequestServer,
  getCustomerAccountServer,
  registerCustomerServer,
} from "./customer-wallet.service";
import {
  adminCancelAndRefundOrder,
  adminCreateMerchant,
  adminCreditMerchant,
  adminDeleteMerchant,
  adminGetMerchantDetails,
  adminListMerchants,
  adminListRecentOrders,
  adminSetMerchantBalance,
  adminSetMerchantMargin,
  adminSetMerchantPackagePrice,
  adminResetMerchantCustomPrices,
  adminSetMerchantRegion,
  adminToggleMerchantStatus,
  adminUpdateEgpRate,
  adminSyncBinanceRate,
  adminUpdatePackagePrice,
  getMerchantDashboard,
  getMyProfile,
  getOrderStatus,
  getPublicAuthConfig,
  getStoreData,
  getStoreGamePackages,
  getStoreGameRegions,
  getStoreGamesSummary,
  loginWithPasswordServer,
  persistFazerAccountBalance,
  refreshSessionServer,
  requireAdmin,
  searchStorePackages,
  submitCustomerOrder,
  syncFazerPackagesAndBalance,
  syncOrderWithFazer,
  updateMyNationality,
} from "./store.service";
import {
  adminCreateExpense,
  adminCreateStarlightOrder,
  adminDeleteExpense,
  adminDeleteStarlightOrder,
  adminListExpenses,
  adminListStarlightOrders,
  adminUpdateExpense,
  adminUpdateStarlightOrder,
  merchantCreateStarlightOrder,
  merchantListStarlightOrders,
} from "./starlight-expenses.service";
import {
  adminCreateFinanceAccount,
  adminCreateTransfer,
  adminDeleteFinanceAccount,
  adminDeleteTransfer,
  adminFinanceOverview,
  adminListFinanceAccounts,
  adminListTransfers,
  adminUpdateFinanceAccount,
  recordMerchantTopupTransfer,
} from "./finance.service";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Cron-Secret",
    },
  });
}

function getAuthToken(request: Request): string | null {
  const h = request.headers.get("authorization") || request.headers.get("Authorization");
  if (!h) return null;
  if (h.startsWith("Bearer ")) return h.slice(7).trim();
  return null;
}

export async function handleApiRoute(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Cron-Secret",
      },
    });
  }

  // Runtime Supabase public config & server-assisted authentication
  if (path === "/api/auth/config" && request.method === "GET") {
    return json(getPublicAuthConfig());
  }

  if (path === "/api/auth/login" && request.method === "POST") {
    if (!process.env["VITEST"]) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`auth:${ip}`, 30, 60_000);
      if (!rl.allowed) {
        return rateLimitResponse(rl.retryAfterSeconds, "محاولات تسجيل دخول كثيرة، يرجى الانتظار دقيقة والمحاولة ثانية.");
      }
    }
    try {
      const body = (await request.json()) as { email?: string; password?: string };
      const session = await loginWithPasswordServer(body.email || "", body.password || "");
      return json({ success: true, ...session });
    } catch (e: any) {
      return json({ success: false, error: e?.message || "بيانات الدخول غير صحيحة" }, 401);
    }
  }

  if (path === "/api/auth/register" && request.method === "POST") {
    if (!process.env["VITEST"]) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`reg:${ip}`, 15, 60_000);
      if (!rl.allowed) {
        return rateLimitResponse(rl.retryAfterSeconds, "محاولات تسجيل كثيرة، يرجى الانتظار دقيقة والمحاولة ثانية.");
      }
    }
    try {
      const body = (await request.json()) as { fullName?: string; email?: string; phone?: string; password?: string };
      const session = await registerCustomerServer(body);
      return json({ success: true, ...session });
    } catch (e: any) {
      return json({ success: false, error: e?.message || "تعذر إنشاء الحساب" }, 400);
    }
  }

  if (path === "/api/customer/account" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ success: false, error: "unauthorized" }, 401);
      const data = await getCustomerAccountServer(token);
      return json({ success: true, ...data });
    } catch (e: any) {
      return json({ success: false, error: e?.message || "unauthorized" }, e?.message === "unauthorized" ? 401 : 400);
    }
  }

  if (path === "/api/customer/deposit-requests" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ success: false, error: "يرجى تسجيل الدخول أولاً" }, 401);
      const body = (await request.json()) as any;
      const res = await createDepositRequestServer(token, body);
      return json({ success: true, ...res });
    } catch (e: any) {
      return json({ success: false, error: e?.message || "تعذر إرسال طلب إضافة الرصيد" }, e?.message === "unauthorized" ? 401 : 400);
    }
  }

  if (path === "/api/admin/deposit-requests" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ ok: false, error: "unauthorized" }, 401);
      const data = await adminGetDepositRequestsServer(token);
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ ok: false, error: msg }, msg.includes("forbidden") ? 403 : msg.includes("unauthorized") ? 401 : 500);
    }
  }

  if (path === "/api/admin/deposit-requests/review" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ ok: false, error: "unauthorized" }, 401);
      const body = (await request.json()) as any;
      const data = await adminReviewDepositRequestServer(token, body);
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ ok: false, error: msg }, msg.includes("forbidden") ? 403 : msg.includes("unauthorized") ? 401 : 400);
    }
  }

  if (path === "/api/admin/customer-wallet/credit" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ ok: false, error: "unauthorized" }, 401);
      const body = (await request.json()) as any;
      const data = await adminCreditCustomerWalletServer(token, body);
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ ok: false, error: msg }, msg.includes("forbidden") ? 403 : msg.includes("unauthorized") ? 401 : 400);
    }
  }

  if (path === "/api/auth/refresh" && request.method === "POST") {
    try {
      const body = (await request.json()) as { refreshToken?: string };
      const session = await refreshSessionServer(body.refreshToken || "");
      return json({ success: true, ...session });
    } catch (e: any) {
      return json({ success: false, error: e?.message || "انتهت صلاحية الجلسة" }, 401);
    }
  }

  // Lightweight per-page store endpoints (games only, game regions only, game+region packages only, live search)
  if (path === "/api/store/games" && request.method === "GET") {
    try {
      const data = await getStoreGamesSummary();
      const response = json(data);
      response.headers.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      return response;
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Failed to load games" }, 500);
    }
  }

  if (path === "/api/store/regions" && request.method === "GET") {
    try {
      const gameId = url.searchParams.get("gameId") || url.searchParams.get("game_id") || "";
      const data = await getStoreGameRegions(gameId);
      const response = json(data, data.success ? 200 : 400);
      if (data.success) {
        response.headers.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      }
      return response;
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Failed to load game regions" }, 500);
    }
  }

  if (path === "/api/store/packages" && request.method === "GET") {
    try {
      const gameId = url.searchParams.get("gameId") || url.searchParams.get("game_id") || "";
      const region = url.searchParams.get("region") || undefined;
      const data = await getStoreGamePackages(gameId, region);
      const response = json(data, data.success ? 200 : 400);
      if (data.success) {
        response.headers.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      }
      return response;
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Failed to load packages" }, 500);
    }
  }

  if (path === "/api/store/search" && request.method === "GET") {
    try {
      const q = url.searchParams.get("q") || "";
      const limit = Number(url.searchParams.get("limit") || 6);
      const data = await searchStorePackages(q, Number.isFinite(limit) ? limit : 6);
      const response = json(data);
      response.headers.set("Cache-Control", "public, max-age=15, s-maxage=30, stale-while-revalidate=120");
      return response;
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Search failed" }, 500);
    }
  }

  // Public store data (packages from Fazer cache + egp rate) with no-store to guarantee live prices for all users
  if (path === "/api/store" && request.method === "GET") {
    try {
      const gameId = url.searchParams.get("gameId") || url.searchParams.get("game_id") || undefined;
      const forceRefresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("force") === "1";
      const data = await getStoreData(gameId, forceRefresh);
      const response = json(data);
      if (forceRefresh) {
        response.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
      } else {
        response.headers.set("Cache-Control", "public, max-age=15, s-maxage=60, stale-while-revalidate=300");
      }
      return response;
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Failed to load store" }, 500);
    }
  }

  // Sync Fazer catalog + balance (server-side, can be called by admin or cron/Vercel)
  if (path === "/api/admin/sync-fazer" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      const secret = url.searchParams.get("secret") || request.headers.get("x-cron-secret");
      const result = await syncFazerPackagesAndBalance({ token, secret });
      return json(result, result.ok ? 200 : 400);
    } catch (e: any) {
      return json({ ok: false, error: e?.message || "sync failed" }, 500);
    }
  }

  // Admin: Explore ALL live top-up game categories available in FazerCards API
  if (path === "/api/admin/fazer-topups" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ ok: false, error: "unauthorized" }, 401);
      await requireAdmin(token);
      const result = await FazerCardsService.discoverAllTopupCategories();
      return json(result, result.ok ? 200 : 400);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ ok: false, error: msg }, msg.includes("forbidden") ? 403 : msg.includes("unauthorized") ? 401 : 500);
    }
  }

  // Fazer routes
  if (path === "/api/fzr/me" && request.method === "GET") {
    const fazer = await FazerCardsService.checkAccount();
    await persistFazerAccountBalance(fazer);
    return json(fazer);
  }

  if (path === "/api/fzr/validate-id" && request.method === "POST") {
    if (!process.env["VITEST"]) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`val:${ip}`, 30, 60_000);
      if (!rl.allowed) {
        return rateLimitResponse(rl.retryAfterSeconds, "تجاوزت الحد المسموح لمحاولات التحقق، يرجى الانتظار دقيقة.");
      }
    }
    try {
      const body = (await request.json()) as Record<string, any>;
      const result = await FazerCardsService.validatePlayer(
        body["userId"] || body["player_id"] || "",
        body["zoneId"] || body["zone_id"],
        body["gameId"] || body["game_id"] || "mlbb",
        body["region"],
        body["fazerCategoryId"] || body["category_id"],
      );
      const reqRegion = String(body["region"] || "").trim().toLowerCase();
      const accRegion = String(result.accountRegion || "").trim().toLowerCase();
      const gameId = String(body["gameId"] || body["game_id"] || "mlbb").toLowerCase();
      const isMlbbCross =
        gameId === "mlbb" &&
        (accRegion === "global" || accRegion === "br" || !accRegion) &&
        (reqRegion === "global" || reqRegion === "br" || !reqRegion);

      if (!isMlbbCross && reqRegion && reqRegion !== "global" && accRegion && reqRegion !== accRegion) {
        return json({
          ...result,
          valid: false,
          error: `منطقة الحساب (${result.accountRegion}) لا تطابق المنطقة المختارة (${body["region"]}).`,
        });
      }
      return json(result);
    } catch {
      return json({ valid: false, error: "Invalid JSON body" }, 400);
    }
  }

  if (path === "/api/fzr/order" && request.method === "POST") {
    try {
      const body = (await request.json()) as Record<string, any>;
      const result = await FazerCardsService.executeTopUp({
        offerId: String(body["offerId"] || body["offer_id"] || ""),
        playerId: String(body["playerId"] || body["player_id"] || ""),
        zoneId: body["zoneId"] || body["zone_id"],
        gameId: body["gameId"] || body["game_id"] || "mlbb",
        fazerCategoryId: body["fazerCategoryId"] || body["category_id"],
        region: body["region"],
        idempotencyKey: body["idempotencyKey"],
      });
      return json(result);
    } catch {
      return json({ success: false, error: "Invalid JSON body" }, 400);
    }
  }

  // Customer/merchant order submission (cart, multi-package). Merchant flow debits wallet atomically server-side + refunds failed units.
  if (path === "/api/orders/submit" && request.method === "POST") {
    if (!process.env["VITEST"]) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`order:${ip}`, 15, 60_000);
      if (!rl.allowed) {
        return rateLimitResponse(rl.retryAfterSeconds, "تم استقبال عدة طلبات متتالية، يرجى الانتظار لحظات لتجنب التكرار.");
      }
    }
    try {
      const token = getAuthToken(request);
      const body = await request.json();
      const result = await submitCustomerOrder(body, token);
      return json(result, result.success ? 200 : 400);
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Order failed" }, 500);
    }
  }

  // Order status check (polling & network recovery)
  if (path === "/api/orders/status" && request.method === "GET") {
    try {
      const target = url.searchParams.get("order_ref") || url.searchParams.get("id");
      if (!target) return json({ found: false, error: "معرف الطلب مطلوب" }, 400);
      const data = await getOrderStatus(target);
      return json(data);
    } catch (e: any) {
      return json({ found: false, error: e?.message || "Order not found" }, 404);
    }
  }

  // Merchant dashboard (profile, wallet, orders, stats) - requires auth
  if (path === "/api/merchant/dashboard" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const data = await getMerchantDashboard(token);
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ error: msg }, msg.includes("forbidden") ? 403 : msg.includes("unauthorized") ? 401 : 500);
    }
  }

  // Admin: merchants list (pagination) + stats
  if (path === "/api/admin/merchants" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const page = parseInt(url.searchParams.get("page") || "1", 10);
      const limit = parseInt(url.searchParams.get("limit") || "10", 10);
      const q = url.searchParams.get("q") || "";
      const data = await adminListMerchants(token, { page, limit, q });
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ error: msg }, msg.includes("forbidden") ? 403 : msg.includes("unauthorized") ? 401 : 500);
    }
  }

  if (path === "/api/admin/merchants/create" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json()) as Record<string, any>;
      const data = await adminCreateMerchant(token, {
        email: String(body["email"] || ""),
        password: String(body["password"] || ""),
        fullName: body["fullName"] || body["full_name"],
        phone: body["phone"],
        region: body["region"] || body["country"],
        marginPercent: body["marginPercent"] ?? body["margin_percent"],
        initialBalanceEgp: body["initialBalanceEgp"] ?? body["initial_balance_egp"],
        initialBalanceUsd: body["initialBalanceUsd"] ?? body["initial_balance_usd"],
      });
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "فشل إنشاء حساب التاجر" }, 400);
    }
  }

  if (path === "/api/admin/merchants/region" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json()) as Record<string, any>;
      const data = await adminSetMerchantRegion(token, {
        merchantId: body["merchant_id"] || body["merchantId"],
        userId: body["user_id"] || body["userId"],
        region: String(body["region"] || body["country"] || "EG"),
      });
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "فشل تحديث جنسية التاجر" }, 400);
    }
  }

  if (path === "/api/merchant/nationality" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json()) as Record<string, any>;
      const data = await updateMyNationality(token, String(body["region"] || body["country"] || "EG"));
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "فشل تحديث الجنسية" }, 400);
    }
  }

  if (path === "/api/admin/merchants/toggle" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json()) as Record<string, any>;
      const data = await adminToggleMerchantStatus(
        token,
        String(body["merchant_id"] || body["merchantId"] || ""),
        Boolean(body["is_active"] ?? body["isActive"]),
      );
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "فشل تحديث حالة التاجر" }, 400);
    }
  }

  if (path === "/api/admin/merchants/credit" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const data = await adminCreditMerchant(token, body);
      // Link the incoming money to a treasury account (optional); the credit itself already succeeded.
      let transfer_error: string | undefined;
      if (body?.account_id) {
        try {
          await recordMerchantTopupTransfer(token, {
            merchantId: String(body.merchant_id || body.merchantId),
            amountUsd: Number(data.amount_usd),
            accountId: body.account_id,
            note: body.note,
          });
        } catch (err: any) {
          transfer_error = err?.message || "تعذر تسجيل الحركة في الخزنة";
        }
      }
      return json(transfer_error ? { ...data, transfer_error } : data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/merchants/margin" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const data = await adminSetMerchantMargin(token, body);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/merchants/balance" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const data = await adminSetMerchantBalance(token, body);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/merchants/delete" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const data = await adminDeleteMerchant(token, body);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/merchants/details" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const merchantId = url.searchParams.get("merchant_id") || url.searchParams.get("merchantId");
      if (!merchantId) return json({ error: "معرف التاجر مطلوب" }, 400);
      const data = await adminGetMerchantDetails(token, merchantId);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/orders" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const limit = parseInt(url.searchParams.get("limit") || "30", 10);
      const data = await adminListRecentOrders(token, limit);
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ error: msg }, msg.includes("forbidden") ? 403 : 400);
    }
  }

  if ((path === "/api/admin/orders/sync-fazer" || path === "/api/merchant/orders/sync-fazer") && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json().catch(() => ({}))) as { order_id?: string; order_ref?: string };
      const data = await syncOrderWithFazer(token, body);
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ error: msg }, msg.includes("forbidden") ? 403 : 400);
    }
  }

  if (path === "/api/admin/orders/cancel-refund" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json().catch(() => ({}))) as { orderId?: string; order_id?: string; reason?: string };
      const data = await adminCancelAndRefundOrder(token, {
        orderId: body.orderId || body.order_id || "",
        reason: body.reason,
      });
      return json(data);
    } catch (e: any) {
      const msg = e?.message || "failed";
      return json({ error: msg }, msg.includes("forbidden") ? 403 : 400);
    }
  }

  if (path === "/api/admin/settings/egp-rate" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = (await request.json()) as { egp_rate?: number; egpRate?: number; mode?: "manual" | "binance_auto" };
      const data = await adminUpdateEgpRate(token, {
        egpRate: Number(body.egp_rate ?? body.egpRate),
        mode: body.mode || "manual",
      });
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/settings/sync-binance" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const data = await adminSyncBinanceRate(token);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/merchants/package-price" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const data = await adminSetMerchantPackagePrice(token, body);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/merchants/reset-custom-prices" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const merchantId = body.merchant_id || body.merchantId;
      const data = await adminResetMerchantCustomPrices(token, merchantId);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  if (path === "/api/admin/packages/price" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const body = await request.json();
      const data = await adminUpdatePackagePrice(token, body);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 400);
    }
  }

  // Star Light gift orders (WhatsApp-handled) & admin expenses
  {
    type Handler = (token: string, body: any) => Promise<unknown>;
    const postRoutes: Record<string, Handler> = {
      "/api/merchant/starlight-orders/create": merchantCreateStarlightOrder,
      "/api/admin/starlight-orders/create": adminCreateStarlightOrder,
      "/api/admin/starlight-orders/update": adminUpdateStarlightOrder,
      "/api/admin/starlight-orders/delete": adminDeleteStarlightOrder,
      "/api/admin/expenses/create": adminCreateExpense,
      "/api/admin/expenses/update": adminUpdateExpense,
      "/api/admin/expenses/delete": adminDeleteExpense,
      "/api/admin/finance/accounts/create": adminCreateFinanceAccount,
      "/api/admin/finance/accounts/update": adminUpdateFinanceAccount,
      "/api/admin/finance/accounts/delete": adminDeleteFinanceAccount,
      "/api/admin/finance/transfers/create": adminCreateTransfer,
      "/api/admin/finance/transfers/delete": adminDeleteTransfer,
    };
    const getRoutes: Record<string, Handler> = {
      "/api/merchant/starlight-orders": (token) => merchantListStarlightOrders(token),
      "/api/admin/starlight-orders": (token) =>
        adminListStarlightOrders(token, {
          status: url.searchParams.get("status"),
          limit: Number(url.searchParams.get("limit") || 300),
        }),
      "/api/admin/finance/overview": (token) =>
        adminFinanceOverview(token, { from: url.searchParams.get("from"), to: url.searchParams.get("to") }),
      "/api/admin/finance/accounts": (token) => adminListFinanceAccounts(token),
      "/api/admin/finance/transfers": (token) =>
        adminListTransfers(token, { from: url.searchParams.get("from"), to: url.searchParams.get("to") }),
      "/api/admin/expenses": (token) =>
        adminListExpenses(token, { from: url.searchParams.get("from"), to: url.searchParams.get("to") }),
    };
    const handler =
      request.method === "POST" ? postRoutes[path] : request.method === "GET" ? getRoutes[path] : undefined;
    if (handler) {
      try {
        const token = getAuthToken(request);
        if (!token) return json({ error: "unauthorized" }, 401);
        if (request.method === "POST" && path === "/api/merchant/starlight-orders/create" && !process.env["VITEST"]) {
          const rl = checkRateLimit(`starlight:${getClientIp(request)}`, 10, 60_000);
          if (!rl.allowed) return rateLimitResponse(rl.retryAfterSeconds, "طلبات كثيرة، انتظر دقيقة وحاول مرة أخرى.");
        }
        const body = request.method === "POST" ? await request.json().catch(() => ({})) : undefined;
        return json(await handler(token, body));
      } catch (e: any) {
        const msg = e?.message || "failed";
        const status = msg === "unauthorized" ? 401 : msg === "forbidden" ? 403 : 400;
        return json({ error: msg }, status);
      }
    }
  }

  // Additional FazerCards API v2 Services (Gift Cards, Game Keys, Steam Top-Up, Steam Gifts, Telegram, Manual Services)
  if (path === "/api/services/giftcards" && request.method === "GET") {
    return json(await FazerServicesService.listGiftCardCategories());
  }
  if (path === "/api/services/giftcards/cards" && request.method === "GET") {
    const categoryId = url.searchParams.get("category_id") || "";
    return json(await FazerServicesService.listGiftCards(categoryId));
  }
  if (path === "/api/services/gamekeys" && request.method === "GET") {
    return json(await FazerServicesService.listGameKeyCategories());
  }
  if (path === "/api/services/gamekeys/keys" && request.method === "GET") {
    const gameId = url.searchParams.get("game_id") || "";
    return json(await FazerServicesService.listGameKeys(gameId));
  }
  if (path === "/api/services/steam-topup/rates" && request.method === "GET") {
    return json(await FazerServicesService.getSteamTopupRates());
  }
  if (path === "/api/services/steam-topup/check-login" && request.method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { steamLogin?: string };
    return json(await FazerServicesService.checkSteamLogin(body.steamLogin || ""));
  }
  if (path === "/api/services/steam-gifts/games" && request.method === "GET") {
    const q = url.searchParams.get("q") || "";
    const limit = parseInt(url.searchParams.get("limit") || "60", 10);
    return json(await FazerServicesService.listSteamGiftGames(q, limit));
  }
  if (path === "/api/services/steam-gifts/offers" && request.method === "GET") {
    const appid = url.searchParams.get("appid") || "";
    return json(await FazerServicesService.getSteamGiftGameOffers(appid));
  }
  if (path === "/api/services/telegram/quotes" && request.method === "GET") {
    return json(await FazerServicesService.getTelegramQuotes());
  }
  if (path === "/api/services/manual-services" && request.method === "GET") {
    return json(await FazerServicesService.listManualServices());
  }
  if (path === "/api/services/manual-services/offers" && request.method === "GET") {
    const id = url.searchParams.get("id") || url.searchParams.get("manual_service_id") || "";
    return json(await FazerServicesService.listManualServiceOffers(id));
  }
  if (path === "/api/services/manual-services/chat" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ ok: false, error: "unauthorized" }, 401);
      const orderId = url.searchParams.get("order_id") || "";
      return json(await FazerServicesService.getManualServiceChat(token, orderId));
    } catch (e: any) {
      return json({ ok: false, error: e?.message || "unauthorized" }, 401);
    }
  }
  if (path === "/api/services/manual-services/chat" && request.method === "POST") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ ok: false, error: "unauthorized" }, 401);
      const body = (await request.json().catch(() => ({}))) as { order_id?: string; body?: string };
      return json(await FazerServicesService.sendManualServiceChat(token, body.order_id || "", body.body || ""));
    } catch (e: any) {
      return json({ ok: false, error: e?.message || "unauthorized" }, 401);
    }
  }
  if (path === "/api/services/order" && request.method === "POST") {
    if (!process.env["VITEST"]) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`svc-order:${ip}`, 15, 60_000);
      if (!rl.allowed) {
        return rateLimitResponse(rl.retryAfterSeconds, "تم استقبال عدة طلبات متتالية، يرجى الانتظار لحظات.");
      }
    }
    try {
      const token = getAuthToken(request);
      const body = await request.json();
      const result = await FazerServicesService.submitServiceOrder(body, token);
      return json(result, result.success ? 200 : 400);
    } catch (e: any) {
      return json({ success: false, error: e?.message || "Service order failed" }, 500);
    }
  }

  if (path === "/api/me" && request.method === "GET") {
    try {
      const token = getAuthToken(request);
      if (!token) return json({ error: "unauthorized" }, 401);
      const data = await getMyProfile(token);
      return json(data);
    } catch (e: any) {
      return json({ error: e?.message || "failed" }, 401);
    }
  }

  if (path === "/api/status" && request.method === "GET") {
    const [fazer, store] = await Promise.all([
      FazerCardsService.checkAccount(),
      getStoreData().catch(() => null),
    ]);
    await persistFazerAccountBalance(fazer);
    const resp = json({
      fazer,
      fazer_balance: fazer.connected ? (fazer.balance ?? store?.settings?.fazer_balance ?? null) : (store?.settings?.fazer_balance ?? null),
      fazer_balance_currency: fazer.currency ?? store?.settings?.fazer_balance_currency ?? "USD",
      egp_rate: store?.settings?.egp_rate,
      fx_rates: store?.settings?.fx_rates,
      fx_updated_at: store?.settings?.fx_updated_at ?? null,
      packages_synced_at: store?.settings?.packages_synced_at,
      fazer_balance_updated_at: fazer.connected
        ? new Date().toISOString()
        : (store?.settings?.fazer_balance_updated_at ?? null),
    });
    resp.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    return resp;
  }

  return null;
}
