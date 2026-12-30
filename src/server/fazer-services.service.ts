import { calcMerchantBasePriceEgp, calcMerchantUnitPriceEgp, calcRetailPriceEgp, DEFAULT_EGP_RATE, DEFAULT_MERCHANT_MARKUP, DEFAULT_RETAIL_MARKUP, round3 } from "../lib/pricing";
import { getAdminClient, requireUser } from "./store.service";
import { translateUpstreamErrorToArabic } from "./fazercards.service";

function getFazerBaseUrl(): string {
  return (process.env["FAZER_API_BASE_URL"] || "https://api.fzr.cards/api/v2").replace(/\/+$/, "");
}

function getFazerOrigin(): string {
  try {
    return new URL(getFazerBaseUrl()).origin;
  } catch {
    return "https://api.fzr.cards";
  }
}

function resolveFazerImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const val = raw.trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith("//")) return `https:${val}`;
  if (val.startsWith("/")) return `${getFazerOrigin()}${val}`;
  return `${getFazerOrigin()}/api/v2/media/game-key-covers/${val}`;
}

function getApiKey(): string {
  return (process.env["FAZER_API_KEY"] || "").trim();
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    "X-API-Key": getApiKey(),
    "Content-Type": "application/json",
    Accept: "application/json",
    ...extra,
  };
}

async function fazerFetchJson(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown; extraHeaders?: Record<string, string> } = {},
): Promise<{ ok: boolean; status: number; data: any; error?: string }> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      data: null,
      error: "FAZER_API_KEY غير مُضاف في متغيرات البيئة على السيرفر",
    };
  }
  const url = `${getFazerBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const reqInit: RequestInit = {
      method: init.method || "GET",
      headers: headers(init.extraHeaders),
      signal: controller.signal,
    };
    if (init.body !== undefined) {
      reqInit.body = JSON.stringify(init.body);
    }
    const res = await fetch(url, reqInit);
    const data = (await res.json().catch(() => null)) as any;
    if (!res.ok || data?.ok === false || data?.success === false) {
      const msg =
        data?.message ||
        data?.error ||
        (res.status === 403
          ? "هذه الخدمة غير مفعّلة حالياً في خطة حساب FazerCards الخاص بك"
          : `FazerCards API error (${res.status})`);
      return {
        ok: false,
        status: res.status,
        data,
        error: translateUpstreamErrorToArabic(String(msg), `تعذر تنفيذ العملية (${res.status})`),
      };
    }
    return { ok: true, status: res.status, data };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 502,
      data: null,
      error: err instanceof Error ? err.message : "تعذر الاتصال بخادم FazerCards",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function getCurrentEgpRate(): Promise<number> {
  try {
    const sb = getAdminClient() as any;
    const { data } = await sb.from("store_settings").select("egp_rate").eq("id", 1).maybeSingle();
    const rate = Number(data?.egp_rate || 0);
    return rate > 0 ? rate : DEFAULT_EGP_RATE;
  } catch {
    return DEFAULT_EGP_RATE;
  }
}

// Simple TTL in-memory cache for catalog endpoints
const CACHE = new Map<string, { value: any; expiresAt: number }>();

function getCached<T>(key: string): T | null {
  const entry = CACHE.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.value as T;
  return null;
}

function setCached(key: string, value: any, ttlMs: number) {
  CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function enrichUsdPricing(usd: number, egpRate: number) {
  const costUsd = Number.isFinite(usd) && usd > 0 ? usd : 0;
  return {
    cost_usd: costUsd,
    retail_price_egp: costUsd > 0 ? calcRetailPriceEgp(costUsd, egpRate, DEFAULT_RETAIL_MARKUP) : 0,
    merchant_base_price_egp: costUsd > 0 ? calcMerchantBasePriceEgp(costUsd, egpRate, DEFAULT_MERCHANT_MARKUP) : 0,
  };
}

/** Paginates any cursor-based FazerCards v2 catalog endpoint (/giftcards, /gamekeys, /topups). */
async function fetchAllCursorPages(basePath: string, maxPages = 10): Promise<{ ok: boolean; items: any[]; error?: string | undefined }> {
  const all: any[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const sep = basePath.includes("?") ? "&" : "?";
    const path = cursor ? `${basePath}${sep}cursor=${encodeURIComponent(cursor)}` : basePath;
    const res = await fazerFetchJson(path);
    if (!res.ok) {
      if (page === 0) return { ok: false, items: [], ...(res.error ? { error: res.error } : {}) };
      break;
    }
    const items = Array.isArray(res.data?.items)
      ? res.data.items
      : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
    all.push(...items);
    const nextCursor = res.data?.meta?.next_cursor || res.data?.next_cursor || null;
    if (!nextCursor || items.length === 0) break;
    cursor = String(nextCursor);
  }
  return { ok: true, items: all };
}

export class FazerServicesService {
  // ==========================================
  // 1. GIFT CARDS (/api/v2/giftcards)
  // ==========================================
  static async listGiftCardCategories() {
    const cacheKey = "giftcards:categories";
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fetchAllCursorPages("/giftcards?limit=500&include_ui=1"),
      getCurrentEgpRate(),
    ]);
    const payload = {
      ok: res.ok,
      egp_rate: egpRate,
      items: res.items.map((it: any) => ({
        category_id: String(it.category_id || it.id || ""),
        name: String(it.name || it.title || it.category_id || ""),
        note: it.note ? String(it.note) : null,
        imageurl: resolveFazerImageUrl(it.imageurl),
      })),
      ...(res.error ? { error: res.error } : {}),
    };
    if (res.ok) setCached(cacheKey, payload, 5 * 60 * 1000);
    return payload;
  }

  static async listGiftCards(categoryId: string) {
    const cleanId = (categoryId || "").trim();
    if (!cleanId) return { ok: false, items: [], error: "معرف القسم مطلوب" };

    const cacheKey = `giftcards:cards:${cleanId}`;
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fazerFetchJson(`/giftcards/cards?category_id=${encodeURIComponent(cleanId)}&include_ui=1`),
      getCurrentEgpRate(),
    ]);
    if (!res.ok) {
      return { ok: false, category_id: cleanId, egp_rate: egpRate, offers: [], error: res.error };
    }
    const rawOffers = Array.isArray(res.data?.offers)
      ? res.data.offers
      : Array.isArray(res.data?.cards)
        ? res.data.cards
        : Array.isArray(res.data?.items)
          ? res.data.items
          : [];

    const offers = rawOffers.map((o: any) => {
      const usd = Number(o.price_usd ?? o.price ?? o.cost_usd ?? 0);
      return {
        card_id: String(o.card_id || o.id || o.offer_id || ""),
        name: String(o.name || o.title || o.denomination || o.card_id || ""),
        stock: o.stock != null ? Number(o.stock) : o.in_stock != null ? (o.in_stock ? 1 : 0) : null,
        currency: o.currency ? String(o.currency) : null,
        denomination: o.denomination != null ? String(o.denomination) : null,
        ...enrichUsdPricing(usd, egpRate),
      };
    });

    const payload = {
      ok: true,
      egp_rate: egpRate,
      category_id: String(res.data?.category_id || cleanId),
      name: String(res.data?.name || cleanId),
      note: res.data?.note ? String(res.data.note) : null,
      imageurl: resolveFazerImageUrl(res.data?.imageurl),
      offers,
    };
    setCached(cacheKey, payload, 2 * 60 * 1000);
    return payload;
  }

  // ==========================================
  // 2. GAME KEYS (/api/v2/gamekeys)
  // ==========================================
  static async listGameKeyCategories() {
    const cacheKey = "gamekeys:categories";
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fetchAllCursorPages("/gamekeys?limit=500&include_ui=1"),
      getCurrentEgpRate(),
    ]);
    const payload = {
      ok: res.ok,
      egp_rate: egpRate,
      items: res.items.map((it: any) => {
        const appid = it.appid != null && Number.isInteger(Number(it.appid)) && Number(it.appid) > 0 ? Number(it.appid) : null;
        const steamHeader = appid
          ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`
          : null;
        return {
          game_id: String(it.game_id || it.id || ""),
          name: String(it.name || it.title || it.game_id || ""),
          region: it.region ? String(it.region) : "GLOBAL",
          platform: it.platform ? String(it.platform) : "pc",
          region_restriction: Boolean(it.region_restriction),
          appid,
          imageurl: resolveFazerImageUrl(it.imageurl) || steamHeader,
        };
      }),
      ...(res.error ? { error: res.error } : {}),
    };
    if (res.ok) setCached(cacheKey, payload, 5 * 60 * 1000);
    return payload;
  }

  static async listGameKeys(gameId: string) {
    const cleanId = (gameId || "").trim();
    if (!cleanId) return { ok: false, offers: [], error: "معرف اللعبة مطلوب" };

    const cacheKey = `gamekeys:keys:${cleanId}`;
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fazerFetchJson(`/gamekeys/keys?game_id=${encodeURIComponent(cleanId)}&include_ui=1`),
      getCurrentEgpRate(),
    ]);
    if (!res.ok) {
      return { ok: false, game_id: cleanId, egp_rate: egpRate, offers: [], error: res.error };
    }

    let regionRestriction: any = null;
    if (res.data?.region_restriction) {
      const rr = await fazerFetchJson(`/gamekeys/region-restriction?game_id=${encodeURIComponent(cleanId)}`);
      if (rr.ok) regionRestriction = rr.data;
    }

    const rawOffers = Array.isArray(res.data?.offers)
      ? res.data.offers
      : Array.isArray(res.data?.keys)
        ? res.data.keys
        : Array.isArray(res.data?.items)
          ? res.data.items
          : [];

    const offers = rawOffers.map((o: any) => {
      const usd = Number(o.price_usd ?? o.price ?? o.cost_usd ?? 0);
      return {
        key_id: String(o.key_id || o.id || o.offer_id || ""),
        name: String(o.name || o.title || res.data?.GameName || o.key_id || ""),
        stock: o.stock != null ? Number(o.stock) : null,
        ...enrichUsdPricing(usd, egpRate),
      };
    });

    const appid =
      res.data?.appid != null && Number.isInteger(Number(res.data.appid)) && Number(res.data.appid) > 0
        ? Number(res.data.appid)
        : null;
    const steamHeader = appid
      ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`
      : null;

    const payload = {
      ok: true,
      egp_rate: egpRate,
      game_id: String(res.data?.game_id || cleanId),
      name: String(res.data?.GameName || res.data?.name || cleanId),
      region: res.data?.region ? String(res.data.region) : "GLOBAL",
      platform: res.data?.platform ? String(res.data.platform) : "pc",
      region_restriction: Boolean(res.data?.region_restriction),
      region_restriction_details: regionRestriction,
      appid,
      imageurl: resolveFazerImageUrl(res.data?.imageurl) || steamHeader,
      offers,
    };
    setCached(cacheKey, payload, 2 * 60 * 1000);
    return payload;
  }

  // ==========================================
  // 3. STEAM TOP-UP (/api/v2/steam-topup)
  // ==========================================
  static async getSteamTopupRates() {
    const cacheKey = "steam-topup:rates";
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([fazerFetchJson("/steam-topup/rates"), getCurrentEgpRate()]);
    const payload = {
      ok: res.ok,
      egp_rate: egpRate,
      retail_markup_percent: DEFAULT_RETAIL_MARKUP,
      base: res.data?.base || "USD",
      rates: res.data?.rates || { USD: 1, RUB: 0, UAH: 0, KZT: 0 },
      updated_at: res.data?.updated_at || null,
      ...(res.error ? { error: res.error } : {}),
    };
    if (res.ok) setCached(cacheKey, payload, 60 * 1000);
    return payload;
  }

  static async checkSteamLogin(steamLogin: string) {
    const clean = (steamLogin || "").trim();
    if (!clean) return { ok: false, can_refill: false, error: "أدخل اسم حساب ستيم (Steam Login)" };
    const res = await fazerFetchJson("/steam-topup/check-login", {
      method: "POST",
      body: { steamLogin: clean },
    });
    if (!res.ok) return { ok: false, can_refill: false, error: res.error };
    return {
      ok: true,
      can_refill: Boolean(res.data?.can_refill),
      unverified: Boolean(res.data?.unverified),
    };
  }

  // ==========================================
  // 4. STEAM GIFTS (/api/v2/steam-gifts)
  // ==========================================
  static async listSteamGiftGames(query = "", limit = 60) {
    const cacheKey = "steam-gifts:all-games";
    let allGames = getCached<Array<{ name: string; appid: number }>>(cacheKey);
    const egpRate = await getCurrentEgpRate();

    if (!allGames) {
      const res = await fazerFetchJson("/steam-gifts/games");
      if (!res.ok) {
        return { ok: false, egp_rate: egpRate, total: 0, games: [], error: res.error };
      }
      allGames = Array.isArray(res.data?.games)
        ? res.data.games.map((g: any) => ({ name: String(g.name || ""), appid: Number(g.appid || 0) }))
        : [];
      setCached(cacheKey, allGames, 10 * 60 * 1000);
    }

    const gamesList = allGames ?? [];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? gamesList.filter((g) => g.name.toLowerCase().includes(q) || String(g.appid).includes(q))
      : gamesList;
    const safeLimit = Math.min(200, Math.max(1, limit || 60));

    return {
      ok: true,
      egp_rate: egpRate,
      total: filtered.length,
      catalog_total: gamesList.length,
      games: filtered.slice(0, safeLimit).map((g) => ({
        ...g,
        imageurl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/header.jpg`,
      })),
    };
  }

  static async getSteamGiftGameOffers(appid: number | string) {
    const idNum = Number(appid);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return { ok: false, offers: [], error: "معرف اللعبة (AppID) غير صالح" };
    }
    const cacheKey = `steam-gifts:game:${idNum}`;
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fazerFetchJson(`/steam-gifts/games/${idNum}`),
      getCurrentEgpRate(),
    ]);
    if (!res.ok) {
      return { ok: false, appid: idNum, egp_rate: egpRate, offers: [], error: res.error };
    }

    const offers = (Array.isArray(res.data?.offers) ? res.data.offers : []).map((o: any) => ({
      sub_id: Number(o.sub_id || 0),
      name: String(o.name || `Edition #${o.sub_id}`),
      regions: (Array.isArray(o.regions) ? o.regions : []).map((r: any) => {
        const usd = Number(r.price ?? r.price_usd ?? 0);
        return {
          region: String(r.region || "US"),
          ...enrichUsdPricing(usd, egpRate),
        };
      }),
    }));

    const payload = {
      ok: true,
      egp_rate: egpRate,
      appid: idNum,
      imageurl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${idNum}/header.jpg`,
      offers,
    };
    setCached(cacheKey, payload, 2 * 60 * 1000);
    return payload;
  }

  // ==========================================
  // 5. TELEGRAM (/api/v2/telegram)
  // ==========================================
  static async getTelegramQuotes() {
    const cacheKey = "telegram:quotes";
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [starsRes, premRes, egpRate] = await Promise.all([
      fazerFetchJson("/telegram/stars"),
      fazerFetchJson("/telegram/premium"),
      getCurrentEgpRate(),
    ]);

    const pricePerStar = Number(starsRes.data?.price_per_star || 0);
    const stars = starsRes.ok
      ? {
          ok: true,
          price_per_star_usd: pricePerStar,
          min_amount: Number(starsRes.data?.min_amount || 50),
          max_amount: Number(starsRes.data?.max_amount || 100000),
          rates_updated_at: starsRes.data?.rates_updated_at || null,
          presets: [50, 100, 250, 500, 1000, 2500, 5000].map((qty) => ({
            quantity: qty,
            ...enrichUsdPricing(round3(pricePerStar * qty), egpRate),
          })),
        }
      : { ok: false, error: starsRes.error };

    const premium = premRes.ok
      ? {
          ok: true,
          rates_updated_at: premRes.data?.rates_updated_at || null,
          plans: (Array.isArray(premRes.data?.plans) ? premRes.data.plans : []).map((pl: any) => {
            const usd = Number(pl.price_usd || 0);
            return {
              months: Number(pl.months || 3),
              ...enrichUsdPricing(usd, egpRate),
            };
          }),
        }
      : { ok: false, error: premRes.error };

    const payload = {
      ok: starsRes.ok || premRes.ok,
      egp_rate: egpRate,
      retail_markup_percent: DEFAULT_RETAIL_MARKUP,
      stars,
      premium,
      ...(!starsRes.ok && !premRes.ok ? { error: starsRes.error || premRes.error } : {}),
    };
    if (payload.ok) setCached(cacheKey, payload, 2 * 60 * 1000);
    return payload;
  }

  // ==========================================
  // 6. MANUAL SERVICES (/api/v2/manual-services)
  // ==========================================
  static async listManualServices() {
    const cacheKey = "manual-services:list";
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fazerFetchJson("/manual-services?include_ui=1"),
      getCurrentEgpRate(),
    ]);
    const items = (Array.isArray(res.data?.items) ? res.data.items : []).map((it: any) => ({
      id: String(it.id || ""),
      name: String(it.name || it.id || ""),
      kind: String(it.kind || "manual_replenishment"),
      chat: Boolean(it.chat),
      imageurl: resolveFazerImageUrl(it.imageurl),
    }));
    const payload = {
      ok: res.ok,
      egp_rate: egpRate,
      items,
      ...(res.error ? { error: res.error } : {}),
    };
    if (res.ok) setCached(cacheKey, payload, 5 * 60 * 1000);
    return payload;
  }

  static async listManualServiceOffers(manualServiceId: string) {
    const cleanId = (manualServiceId || "").trim();
    if (!cleanId) return { ok: false, items: [], error: "معرف الخدمة مطلوب" };

    const cacheKey = `manual-services:offers:${cleanId}`;
    const cached = getCached<any>(cacheKey);
    if (cached) return cached;

    const [res, egpRate] = await Promise.all([
      fazerFetchJson(`/manual-services/${encodeURIComponent(cleanId)}/offers?include_ui=1`),
      getCurrentEgpRate(),
    ]);
    if (!res.ok) {
      return { ok: false, manual_service_id: cleanId, egp_rate: egpRate, items: [], error: res.error };
    }
    const items = (Array.isArray(res.data?.items) ? res.data.items : []).map((it: any) => {
      const usd = Number(it.price_usd ?? it.price ?? 0);
      return {
        id: String(it.id || ""),
        name: String(it.name || it.id || ""),
        fields: Array.isArray(it.fields) ? it.fields : null,
        ...enrichUsdPricing(usd, egpRate),
      };
    });
    const payload = {
      ok: true,
      egp_rate: egpRate,
      manual_service_id: cleanId,
      category: res.data?.category || { id: cleanId, name: cleanId, kind: "manual_replenishment", chat: false },
      fields: Array.isArray(res.data?.fields) ? res.data.fields : null,
      imageurl: resolveFazerImageUrl(res.data?.imageurl),
      items,
    };
    setCached(cacheKey, payload, 2 * 60 * 1000);
    return payload;
  }

  static async getManualServiceChat(token: string, orderId: string) {
    await requireUser(token);
    const clean = (orderId || "").trim();
    if (!/^ord-[0-9]+$/.test(clean)) {
      return { ok: false, error: "رقم الطلب غير صالح (يجب أن يبدأ بـ ord-)" };
    }
    const res = await fazerFetchJson(`/manual-services/orders/${encodeURIComponent(clean)}/chat`);
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, ...res.data };
  }

  static async sendManualServiceChat(token: string, orderId: string, bodyText: string) {
    await requireUser(token);
    const clean = (orderId || "").trim();
    if (!/^ord-[0-9]+$/.test(clean)) {
      return { ok: false, error: "رقم الطلب غير صالح" };
    }
    const text = (bodyText || "").trim();
    if (!text) return { ok: false, error: "اكتب رسالتك أولاً" };

    const apiKey = getApiKey();
    if (!apiKey) return { ok: false, error: "FAZER_API_KEY غير مُضاف" };

    const form = new FormData();
    form.set("body", text);
    const res = await fetch(`${getFazerBaseUrl()}/manual-services/orders/${encodeURIComponent(clean)}/chat`, {
      method: "POST",
      headers: { "X-API-Key": apiKey, Accept: "application/json" },
      body: form,
    });
    const data = (await res.json().catch(() => null)) as any;
    if (!res.ok || data?.ok === false) {
      return { ok: false, error: data?.message || data?.error || `Chat error (${res.status})` };
    }
    return { ok: true, message: data?.message || data };
  }

  // ==========================================
  // 7. UNIFIED SERVICE ORDER EXECUTION (MERCHANT WALLET ATOMIC DEBIT + AUTO-REFUND)
  // ==========================================
  static async submitServiceOrder(body: any, token?: string | null) {
    const serviceType = String(body?.serviceType || "").trim();
    const payload = (body?.payload && typeof body.payload === "object" ? body.payload : {}) as Record<string, any>;
    const validTypes = [
      "giftcard",
      "gamekey",
      "steam_topup",
      "steam_gift",
      "telegram_stars",
      "telegram_premium",
      "manual_service",
    ];
    if (!validTypes.includes(serviceType)) {
      return { success: false, error: "نوع الخدمة غير مدعوم" };
    }

    if (!token) {
      return {
        success: false,
        error: "التنفيذ الآلي المباشر لهذه الخدمة متاح لحسابات التجار المسجلين. للزبائن يمكنك الطلب عبر واتساب.",
      };
    }

    const sb = getAdminClient() as any;
    let userId: string;
    let merchant: any;
    try {
      const { user } = await requireUser(token);
      userId = user.id;
      const { data: m } = await sb
        .from("merchant_accounts")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();
      merchant = m;
    } catch {
      return { success: false, error: "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى" };
    }
    if (!merchant) {
      return { success: false, error: "حساب التاجر غير موجود أو موقوف" };
    }

    const egpRate = await getCurrentEgpRate();
    const merchantMargin = Number(merchant.margin_percent || 0);

    // Resolve live costUsd, Fazer endpoint, Fazer request body, and order description
    let fazerPath = "";
    let fazerBody: Record<string, unknown> = {};
    let costUsd = 0;
    let itemName = "";
    let targetIdentifier = "";
    let quantity = 1;

    if (serviceType === "giftcard") {
      const categoryId = String(payload["category_id"] || "").trim();
      const cardId = String(payload["card_id"] || "").trim();
      quantity = Math.min(100, Math.max(1, Math.floor(Number(payload["quantity"] || 1))));
      if (!categoryId || !cardId) return { success: false, error: "بيانات البطاقة ناقصة" };
      const catalog = await this.listGiftCards(categoryId);
      const offer = (catalog.offers || []).find((o: any) => o.card_id === cardId);
      if (!offer || !offer.cost_usd) return { success: false, error: "البطاقة غير متاحة حالياً" };
      costUsd = round3(offer.cost_usd * quantity);
      fazerPath = "/giftcards/order";
      fazerBody = { category_id: categoryId, card_id: cardId, quantity };
      itemName = `${catalog.name} - ${offer.name}`;
      targetIdentifier = `${categoryId}:${cardId}`;
    } else if (serviceType === "gamekey") {
      const gameId = String(payload["game_id"] || "").trim();
      const keyId = String(payload["key_id"] || "").trim();
      quantity = Math.min(100, Math.max(1, Math.floor(Number(payload["quantity"] || 1))));
      if (!gameId || !keyId) return { success: false, error: "بيانات المفتاح ناقصة" };
      const catalog = await this.listGameKeys(gameId);
      const offer = (catalog.offers || []).find((o: any) => o.key_id === keyId);
      if (!offer || !offer.cost_usd) return { success: false, error: "المفتاح غير متاح حالياً" };
      costUsd = round3(offer.cost_usd * quantity);
      fazerPath = "/gamekeys/order";
      fazerBody = { game_id: gameId, key_id: keyId, quantity };
      itemName = `${catalog.name} - ${offer.name}`;
      targetIdentifier = `${gameId}:${keyId}`;
    } else if (serviceType === "steam_topup") {
      const steamLogin = String(payload["steamLogin"] || "").trim();
      const currency = String(payload["currency"] || "USD").toUpperCase();
      const amount = Number(payload["amount"] || 0);
      if (!steamLogin) return { success: false, error: "أدخل اسم حساب ستيم (Steam Login)" };
      if (!["USD", "RUB", "UAH", "KZT"].includes(currency)) return { success: false, error: "العملة غير مدعومة" };
      if (!Number.isFinite(amount) || amount <= 0) return { success: false, error: "أدخل مبلغاً صحيحاً" };
      const ratesRes = await this.getSteamTopupRates();
      const rate = Number(ratesRes.rates?.[currency] || 0);
      if (!rate || rate <= 0) return { success: false, error: "تعذر جلب سعر الصرف لهذه العملة" };
      costUsd = round3(currency === "USD" ? amount : amount / rate);
      const formattedAmount = currency === "USD" ? Number(amount.toFixed(2)) : Number(amount.toFixed(4));
      fazerPath = "/steam-topup/order";
      fazerBody = { steamLogin, currency, amount: formattedAmount };
      itemName = `Steam Top-Up ${formattedAmount} ${currency}`;
      targetIdentifier = steamLogin;
    } else if (serviceType === "steam_gift") {
      const inviteUrl = String(payload["invite_url"] || "").trim();
      const appId = Number(payload["app_id"] || 0);
      const subId = Number(payload["sub_id"] || 0);
      const region = String(payload["region"] || "").trim();
      if (!inviteUrl || !appId || !subId || !region) {
        return { success: false, error: "أدخل رابط الدعوة واختر النسخة والمنطقة" };
      }
      const gameOffers = await this.getSteamGiftGameOffers(appId);
      const offer = (gameOffers.offers || []).find((o: any) => o.sub_id === subId);
      const regEntry = offer?.regions?.find((r: any) => r.region === region);
      if (!regEntry || !regEntry.cost_usd) return { success: false, error: "العرض غير متاح لهذه المنطقة" };
      costUsd = round3(regEntry.cost_usd);
      fazerPath = "/steam-gifts/order";
      fazerBody = { invite_url: inviteUrl, sub_id: subId, app_id: appId, region };
      itemName = `Steam Gift: ${offer.name} (${region})`;
      targetIdentifier = inviteUrl.slice(0, 80);
    } else if (serviceType === "telegram_stars") {
      const username = String(payload["telegram_username"] || "").trim().replace(/^@/, "");
      const qty = Math.floor(Number(payload["quantity"] || 0));
      if (!username) return { success: false, error: "أدخل يوزرنيم تليجرام" };
      const quotes = await this.getTelegramQuotes();
      const minA = quotes.stars?.min_amount || 50;
      const maxA = quotes.stars?.max_amount || 100000;
      if (!Number.isInteger(qty) || qty < minA || qty > maxA) {
        return { success: false, error: `الكمية يجب أن تكون بين ${minA} و ${maxA} نجمة` };
      }
      const perStar = Number(quotes.stars?.price_per_star_usd || 0);
      if (perStar <= 0) return { success: false, error: "تعذر جلب سعر نجوم تليجرام" };
      costUsd = round3(perStar * qty);
      quantity = qty;
      fazerPath = "/telegram/stars/buy";
      fazerBody = { telegram_username: username, quantity: qty };
      itemName = `Telegram Stars ×${qty}`;
      targetIdentifier = `@${username}`;
    } else if (serviceType === "telegram_premium") {
      const username = String(payload["telegram_username"] || "").trim().replace(/^@/, "");
      const months = Number(payload["months"] || 0);
      if (!username) return { success: false, error: "أدخل يوزرنيم تليجرام" };
      if (![3, 6, 12].includes(months)) return { success: false, error: "المدة يجب أن تكون 3 أو 6 أو 12 شهر" };
      const quotes = await this.getTelegramQuotes();
      const plan = (quotes.premium?.plans || []).find((p: any) => p.months === months);
      if (!plan || !plan.cost_usd) return { success: false, error: "الباقة غير متاحة حالياً" };
      costUsd = round3(plan.cost_usd);
      fazerPath = "/telegram/premium/buy";
      fazerBody = { telegram_username: username, months };
      itemName = `Telegram Premium (${months} أشهر)`;
      targetIdentifier = `@${username}`;
    } else if (serviceType === "manual_service") {
      const manualServiceId = String(payload["manual_service_id"] || "").trim();
      const productId = String(payload["product_id"] || "").trim();
      const fields = payload["fields"] && typeof payload["fields"] === "object" ? payload["fields"] : undefined;
      if (!manualServiceId || !productId) return { success: false, error: "اختر الخدمة والباقة أولاً" };
      const offersRes = await this.listManualServiceOffers(manualServiceId);
      const offer = (offersRes.items || []).find((it: any) => it.id === productId);
      if (!offer || !offer.cost_usd) return { success: false, error: "الباقة غير متاحة حالياً" };
      costUsd = round3(offer.cost_usd);
      fazerPath = "/manual-services/order";
      fazerBody = {
        manual_service_id: manualServiceId,
        product_id: productId,
        ...(fields && Object.keys(fields).length ? { fields } : {}),
      };
      itemName = `${offersRes.category?.name || manualServiceId} - ${offer.name}`;
      targetIdentifier = fields ? Object.values(fields).join(" / ").slice(0, 80) : productId;
    }

    if (!Number.isFinite(costUsd) || costUsd <= 0) {
      return { success: false, error: "تعذر حساب تكلفة الطلب" };
    }

    const merchantBaseEgp = calcMerchantBasePriceEgp(costUsd, egpRate, DEFAULT_MERCHANT_MARKUP);
    const merchantTotalEgp = calcMerchantUnitPriceEgp(merchantBaseEgp, merchantMargin, costUsd, egpRate, DEFAULT_MERCHANT_MARKUP);
    const merchantTotalUsd = round3(merchantTotalEgp / egpRate);

    const curBal = Number(merchant.balance_egp || 0);
    if (curBal < merchantTotalUsd) {
      return {
        success: false,
        error: `رصيد المحفظة ($${curBal.toFixed(2)} USD) غير كافٍ لإتمام الطلب ($${merchantTotalUsd.toFixed(2)} USD).`,
      };
    }

    const orderRef = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const { data: order, error: oerr } = await sb
      .from("orders")
      .insert({
        order_ref: orderRef,
        user_id: userId,
        merchant_id: merchant.id,
        player_id: targetIdentifier || serviceType,
        zone_id: null,
        game_id: serviceType,
        region: String(payload["region"] || "global"),
        status: "processing",
        total_egp: merchantTotalEgp,
        items: [
          {
            package_id: `${serviceType}:${targetIdentifier}`,
            fazer_offer_id: targetIdentifier,
            name: itemName,
            qty: quantity,
            unit_price_egp: round3(merchantTotalEgp / Math.max(1, quantity)),
            unit_price_usd: round3(merchantTotalUsd / Math.max(1, quantity)),
            unit_cost_usd: round3(costUsd / Math.max(1, quantity)),
            total_usd: merchantTotalUsd,
            game_id: serviceType,
          },
        ],
      })
      .select()
      .single();
    if (oerr) return { success: false, error: oerr.message };

    // Atomically debit merchant wallet
    let updatedBalance: number | undefined;
    const { data: dData, error: derr } = await sb.rpc("debit_merchant_for_order", {
      p_merchant_id: merchant.id,
      p_amount: merchantTotalUsd,
      p_order_ref: orderRef,
      p_note: `خصم طلب ${itemName} (${orderRef})`,
    });
    if (derr) {
      await sb.from("orders").update({ status: "failed", error_message: derr.message }).eq("id", order.id);
      return {
        success: false,
        error: derr.message === "insufficient_balance" ? "رصيد المحفظة غير كافٍ" : derr.message,
        order_ref: orderRef,
      };
    }
    if (Array.isArray(dData) && dData[0]?.new_balance != null) {
      updatedBalance = Number(dData[0].new_balance);
    }

    // Call FazerCards API v2
    const fzrRes = await fazerFetchJson(fazerPath, {
      method: "POST",
      body: fazerBody,
      extraHeaders: { "Idempotency-Key": orderRef },
    });

    if (!fzrRes.ok) {
      // Automatic refund on failure
      const { data: rData } = await sb.rpc("refund_merchant_for_order", {
        p_merchant_id: merchant.id,
        p_amount: merchantTotalUsd,
        p_order_ref: orderRef,
        p_note: `استرداد تلقائي لفشل طلب ${orderRef}`,
      });
      if (Array.isArray(rData) && rData[0]?.new_balance != null) {
        updatedBalance = Number(rData[0].new_balance);
      }
      await sb
        .from("orders")
        .update({
          status: "failed",
          error_message: fzrRes.error || "فشل التنفيذ من المزود",
          fazer_response: fzrRes.data,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);
      return {
        success: false,
        order_ref: orderRef,
        status: "failed",
        balance_egp: updatedBalance,
        error: fzrRes.error || "فشل تنفيذ الطلب وتم استرداد الرصيد تلقائياً",
      };
    }

    const fazerOrder = fzrRes.data?.order || fzrRes.data;
    const fazerOrderId = String(fazerOrder?.id || fazerOrder?.order_id || fzrRes.data?.order_id || orderRef);
    const fazerStatus = String(fazerOrder?.status || fzrRes.data?.status || "completed").toLowerCase();
    const mappedStatus =
      fazerStatus === "completed" || fazerStatus === "success" || fazerStatus === "delivered"
        ? "success"
        : "processing";

    await sb
      .from("orders")
      .update({
        status: mappedStatus,
        fazer_transaction_id: fazerOrderId,
        fazer_response: fazerOrder,
        delivered_at: mappedStatus === "success" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    return {
      success: true,
      order_ref: orderRef,
      fazer_order_id: fazerOrderId,
      status: mappedStatus,
      total_usd: merchantTotalUsd,
      total_egp: merchantTotalEgp,
      balance_egp: updatedBalance,
      order: fazerOrder,
      message:
        mappedStatus === "success"
          ? "تم تنفيذ الطلب بنجاح! 🎉"
          : "تم تسجيل الطلب بنجاح وجارٍ التنفيذ ⏳",
    };
  }
}
