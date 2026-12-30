import type { FazerTopUpResponse, PlayerValidationResult, SerializablePrimitive } from "../types/store";

function getFazerBaseUrl(): string {
  return (process.env["FAZER_API_BASE_URL"] || "https://api.fzr.cards/api/v2").replace(/\/+$/, "");
}

const GAME_CATEGORY_IDS: Record<string, string> = {
  mlbb: "mobile_legends_global",
  pubg: "pubg_mobile_auto",
  freefire: "free_fire_mena",
  hok: "honor_of_kings",
};

const VALIDATE_GAME_CONFIG: Record<string, { categoryId: string; zoneFieldKey?: string } | null> = {
  mlbb: { categoryId: "mobile_legends", zoneFieldKey: "zone_id" },
  pubg: { categoryId: "pubg_mobile" },
  freefire: { categoryId: "free_fire" },
  hok: null,
};

const REGION_FROM_CATEGORY_SUFFIX: Record<string, string> = {
  global: "global",
  mena: "mena",
  eu: "eu",
  europe: "eu",
  bd: "bd",
  br: "br",
  brazil: "br",
  cis: "cis",
  id: "id",
  indonesia: "id",
  latam: "latam",
  my: "my",
  malaysia: "my",
  my_sg: "my_sg",
  ph: "ph",
  philippines: "ph",
  ru: "ru",
  sg: "sg",
  singapore: "sg",
  th: "th",
  thailand: "th",
  tr: "tr",
  turkey: "tr",
  tw: "tw",
  taiwan: "tw",
  united_states: "us",
  us: "us",
  vn: "vn",
  vietnam: "vn",
  auto: "global",
};

const KNOWN_GAME_TARGETS: Array<{ categoryId: string; gameHint: "mlbb" | "pubg" | "freefire" | "hok" }> = [
  // MLBB Canonical Servers
  { categoryId: "mobile_legends_global", gameHint: "mlbb" },
  { categoryId: "mobile_legends_brazil", gameHint: "mlbb" },
  { categoryId: "mobile_legends_turkey", gameHint: "mlbb" },
  { categoryId: "mobile_legends_indonesia", gameHint: "mlbb" },
  { categoryId: "mobile_legends_malaysia", gameHint: "mlbb" },
  { categoryId: "mobile_legends_philippines", gameHint: "mlbb" },
  { categoryId: "mobile_legends_ru", gameHint: "mlbb" },
  { categoryId: "mobile_legends_singapore", gameHint: "mlbb" },
  { categoryId: "mobile_legends_united_states", gameHint: "mlbb" },
  // PUBG Mobile
  { categoryId: "pubg_mobile_auto", gameHint: "pubg" },
  { categoryId: "pubg_mobile_krjp", gameHint: "pubg" },
  { categoryId: "pubg_mobile_tw", gameHint: "pubg" },
  { categoryId: "pubg_mobile_vn", gameHint: "pubg" },
  { categoryId: "pubg_mobile_mena", gameHint: "pubg" },
  // Free Fire
  { categoryId: "free_fire_mena", gameHint: "freefire" },
  { categoryId: "free_fire_global", gameHint: "freefire" },
  { categoryId: "free_fire_brazil", gameHint: "freefire" },
  { categoryId: "free_fire_indonesia", gameHint: "freefire" },
  { categoryId: "free_fire_europe", gameHint: "freefire" },
  { categoryId: "free_fire_thailand", gameHint: "freefire" },
  { categoryId: "free_fire_my_sg", gameHint: "freefire" },
  { categoryId: "free_fire_philippines", gameHint: "freefire" },
  { categoryId: "free_fire_singapore", gameHint: "freefire" },
  { categoryId: "free_fire_taiwan", gameHint: "freefire" },
  { categoryId: "free_fire_vietnam", gameHint: "freefire" },
  { categoryId: "free_fire_cis", gameHint: "freefire" },
  // Honor of Kings
  { categoryId: "honor_of_kings", gameHint: "hok" },
  { categoryId: "honor_of_kings_brazil", gameHint: "hok" },
  { categoryId: "honor_of_kings_turkey", gameHint: "hok" },
  { categoryId: "honor_of_kings_mena", gameHint: "hok" },
];

export interface FazerCatalogProduct {
  offer_id: string;
  game_id: string;
  fazer_category_id?: string | null | undefined;
  category?: string | null | undefined;
  name: string;
  diamonds?: number | undefined;
  bonus_diamonds?: number | undefined;
  currency_name?: string | null | undefined;
  cost_usd?: number | null | undefined;
  regions?: string[] | null | undefined;
  active?: boolean | undefined;
  raw?: Record<string, SerializablePrimitive> | null | undefined;
}

// In-memory memory cache for validated players (24 hours TTL)
const PLAYER_VALIDATION_CACHE = new Map<string, { result: any; expiresAt: number }>();

const CYRILLIC_RE = /[\u0400-\u04FF]/;

const RUSSIAN_ERROR_PHRASE_RE =
  /(ошибк|не\s*удалос|попробуйт|позже|слишком\s*много|временн|недоступ|тайм[-\s]?аут|занят|сервер\s*не|не\s*найден|неверн|некоррект|несуществующ|запрос|лимит|ожидани|проверьт|истек|доступ\s*запрещ|недостаточн)/i;

const TEMPORARY_ERROR_RE =
  /(could\s*not\s*validate|try\s*again|gateway|timeout|timed?\s*out|unavailable|busy|rate\s*limit|too\s*many\s*requests|temporar|overloaded|internal\s*error|ошибк|не\s*удалос|попробуйт|позже|слишком\s*много|временн|недоступ|тайм[-\s]?аут|занят|лимит|ожидани|истек)/i;

const INVALID_ID_ERROR_RE =
  /(not\s*found|invalid\s*(?:id|player|user|zone|server)|wrong\s*(?:id|zone|server)|does\s*not\s*exist|не\s*найден|неверн|некоррект|несуществующ)/i;

export function hasCyrillic(text?: string | null): boolean {
  return Boolean(text && CYRILLIC_RE.test(text));
}

export function isTemporaryUpstreamError(msg?: string | null): boolean {
  return Boolean(msg && TEMPORARY_ERROR_RE.test(msg));
}

export function translateUpstreamErrorToArabic(msg: string | null | undefined, fallback: string): string {
  const raw = String(msg || "").trim();
  if (!raw) return fallback;
  if (!hasCyrillic(raw)) {
    return raw;
  }
  if (INVALID_ID_ERROR_RE.test(raw)) {
    return "معرف اللاعب أو السيرفر غير صحيح أو غير موجود";
  }
  if (/(слишком\s*много|лимит)/i.test(raw)) {
    return "طلبات تحقق كثيرة حالياً، يرجى الانتظار لحظة والمحاولة مرة أخرى";
  }
  if (/(сервер|зон)/i.test(raw) && /(обязат|укаж|требует|неверн|некоррект)/i.test(raw)) {
    return "يرجى التأكد من رقم السيرفر (Zone ID)";
  }
  if (/(баланс|недостаточн|средств)/i.test(raw)) {
    return "رصيد المزود غير كافٍ حالياً، يرجى المحاولة لاحقاً أو التواصل مع الدعم";
  }
  if (isTemporaryUpstreamError(raw)) {
    return "خدمة التحقق مزدحمة مؤقتاً، يرجى المحاولة مرة أخرى";
  }
  return fallback;
}

function isErrorLikeUsername(name: unknown): boolean {
  if (typeof name !== "string") return false;
  const trimmed = name.trim();
  if (!trimmed) return true;
  if (hasCyrillic(trimmed) && RUSSIAN_ERROR_PHRASE_RE.test(trimmed)) return true;
  return false;
}

export class FazerCardsService {
  private static categoryTargetsCache: { targets: Array<{ categoryId: string; gameHint: string; categoryName?: string; imageurl?: string | null; note?: string | null }>; expiresAt: number } | null = null;
  private static discoveredCategoriesCache: {
    data: {
      ok: boolean;
      total: number;
      categories: Array<{
        category_id: string;
        game_id: string | null;
        name: string;
        note: string | null;
        imageurl: string | null;
        supported_in_store: string | null;
        supports_validate_id: boolean;
      }>;
      message?: string;
    };
    expiresAt: number;
  } | null = null;

  private static resolveImageUrl(raw: unknown): string | null {
    if (typeof raw !== "string") return null;
    const v = raw.trim();
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) return v;
    if (v.startsWith("//")) return `https:${v}`;
    if (v.startsWith("/")) {
      try {
        return `${new URL(getFazerBaseUrl()).origin}${v}`;
      } catch {
        return `https://api.fzr.cards${v}`;
      }
    }
    return v;
  }

  private static cleanDisplayName(rawName: string): string {
    return (
      rawName
        .replace(
          /\s*\((?:global|mena|auto|brazil|turkey|indonesia|malaysia|philippines|singapore|russia|europe|eu|us|usa|united\s*states|tr|br|id|my|ph|sg|ru|th|tw|vn|latam|cis|bd|krjp|my\/sg|my_sg)\)\s*$/i,
          "",
        )
        .trim() || rawName.trim()
    );
  }

  private static deriveDynamicGameId(categoryId: string): string {
    const slug = categoryId
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!slug) return "";
    const suffixes = Object.keys(REGION_FROM_CATEGORY_SUFFIX)
      .concat(["krjp"])
      .sort((a, b) => b.length - a.length);
    for (const suffix of suffixes) {
      if (slug.endsWith(`_${suffix}`)) {
        const base = slug.slice(0, -(suffix.length + 1));
        if (base.length >= 2) return base;
      }
    }
    return slug;
  }

  private static getApiKey(): string {
    return (process.env["FAZER_API_KEY"] || "").trim();
  }

  private static getCategoryId(gameId?: string, explicitCategoryId?: string): string {
    if (explicitCategoryId && explicitCategoryId.trim()) {
      return explicitCategoryId.trim();
    }
    const key = (gameId || "mlbb").toLowerCase();
    return GAME_CATEGORY_IDS[key] || gameId || "mobile_legends_global";
  }

  static splitCompositeOfferId(offerId: string, explicitCategoryId?: string): { rawOfferId: string; categoryId?: string } {
    const trimmed = (offerId || "").trim();
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx > 0) {
      return {
        categoryId: explicitCategoryId?.trim() || trimmed.slice(0, colonIdx),
        rawOfferId: trimmed.slice(colonIdx + 1),
      };
    }
    return {
      rawOfferId: trimmed,
      ...(explicitCategoryId?.trim() ? { categoryId: explicitCategoryId.trim() } : {}),
    };
  }

  static mapAccountRegionToGameRegion(gameId: string, rawRegion?: string | null): string | null {
    const r = (rawRegion || "").trim().toLowerCase();
    if (!r) return null;
    const g = this.normalizeGameId(gameId, "mlbb");

    if (g === "pubg" || g === "hok") {
      return "global";
    }

    if (g === "mlbb") {
      if (r === "id" || r.includes("indonesia")) return "id";
      if (r === "br" || r.includes("brazil")) return "br";
      if (r === "my" || r.includes("malaysia")) return "my";
      if (r === "ph" || r.includes("philip")) return "ph";
      if (r === "sg" || r.includes("singapore")) return "sg";
      if (r === "tr" || r.includes("turk")) return "tr";
      if (r === "ru" || r.includes("russia")) return "ru";
      if (r === "us" || r === "usa" || r.includes("united states")) return "us";
      return "global";
    }

    if (g === "freefire") {
      if (
        r === "mena" ||
        r.includes("egypt") ||
        r.includes("saudi") ||
        r.includes("tunisia") ||
        r.includes("morocco") ||
        r.includes("algeria") ||
        r.includes("iraq") ||
        r.includes("jordan") ||
        r.includes("emirates") ||
        r.includes("uae") ||
        r.includes("kuwait") ||
        r.includes("qatar") ||
        r.includes("oman") ||
        r.includes("libya") ||
        r.includes("middle east")
      ) {
        return "mena";
      }
      if (r === "eu" || r.includes("europe") || r.includes("france") || r.includes("germany")) return "eu";
      if (r === "br" || r.includes("brazil")) return "br";
      if (r === "id" || r.includes("indonesia")) return "id";
      if (r === "bd" || r.includes("bangladesh")) return "bd";
      if (r === "cis" || r.includes("russia")) return "cis";
      if (r === "sg" || r.includes("singapore")) return "sg";
      if (r === "th" || r.includes("thailand")) return "th";
      if (r === "tw" || r.includes("taiwan")) return "tw";
      if (r === "vn" || r.includes("vietnam")) return "vn";
      if (r === "latam" || r.includes("mexico") || r.includes("argentina")) return "latam";
      return "mena";
    }

    return "global";
  }

  private static headers(): Record<string, string> {
    return {
      "X-API-Key": this.getApiKey(),
      "Content-Type": "application/json",
      Accept: "application/json",
    };
  }

  private static async fetchWithTimeout(
    url: string,
    init: { method: "GET" | "POST"; headers?: Record<string, string>; body?: string; timeoutMs?: number },
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutMs = init.timeoutMs ?? 8000;
    const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const requestInit: RequestInit = {
        method: init.method,
        headers: init.headers ?? this.headers(),
        signal: controller.signal,
      };
      if (init.body !== undefined) {
        requestInit.body = init.body;
      }
      return await fetch(url, requestInit);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  static async checkAccount(): Promise<{
    connected: boolean;
    balance?: number | undefined;
    currency?: string | undefined;
    name?: string | undefined;
    message?: string | undefined;
    raw?: Record<string, SerializablePrimitive> | undefined;
  }> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return { connected: false, message: "FAZER_API_KEY غير مُضاف في متغيرات البيئة" };
    }
    const baseUrl = getFazerBaseUrl();
    try {
      const [meRes, balRes] = await Promise.allSettled([
        this.fetchWithTimeout(`${baseUrl}/me`, { method: "GET", timeoutMs: 7000 }),
        this.fetchWithTimeout(`${baseUrl}/balance`, { method: "GET", timeoutMs: 7000 }),
      ]);

      const meOkRes = meRes.status === "fulfilled" ? meRes.value : null;
      const balOkRes = balRes.status === "fulfilled" ? balRes.value : null;

      const meText = meOkRes ? await meOkRes.text() : "";
      const balText = balOkRes ? await balOkRes.text() : "";

      let meData: Record<string, any> | null = null;
      let balData: Record<string, any> | null = null;
      try {
        meData = meText ? (JSON.parse(meText) as Record<string, any>) : null;
      } catch {
        meData = null;
      }
      try {
        balData = balText ? (JSON.parse(balText) as Record<string, any>) : null;
      } catch {
        balData = null;
      }

      if (!meOkRes?.ok && !balOkRes?.ok) {
        const status = balOkRes?.status || meOkRes?.status || 502;
        return {
          connected: false,
          message: `FazerCards error (${status}): ${(balText || meText).slice(0, 200)}`,
        };
      }

      // Live Fazer v2 returns numeric string on `GET /balance` -> { ok: true, balance: "2.0680", currency: "USD" }
      const rawBalance =
        balData?.["balance"] ??
        balData?.["data"]?.["balance"] ??
        meData?.["balance"] ??
        meData?.["wallet_balance"] ??
        meData?.["data"]?.["balance"] ??
        null;

      const numericBalance =
        typeof rawBalance === "number"
          ? rawBalance
          : rawBalance != null && rawBalance !== "" && Number.isFinite(Number(rawBalance))
            ? Number(rawBalance)
            : undefined;

      const currency = String(
        balData?.["currency"] ?? meData?.["currency"] ?? meData?.["data"]?.["currency"] ?? "USD",
      );
      const name = String(
        meData?.["email"] ?? meData?.["login"] ?? meData?.["name"] ?? meData?.["data"]?.["name"] ?? "Fazer Reseller",
      );

      const rawSummary: Record<string, SerializablePrimitive> = {
        currency,
        name,
        ...(numericBalance !== undefined ? { balance: numericBalance } : {}),
        ...(typeof meData?.["plan"] === "string" ? { plan: meData["plan"] } : {}),
        ...(meData?.["summary"]?.["totalOrders"] != null ? { totalOrders: Number(meData["summary"]["totalOrders"]) } : {}),
      };

      const result: {
        connected: boolean;
        balance?: number | undefined;
        currency?: string | undefined;
        name?: string | undefined;
        message?: string | undefined;
        raw?: Record<string, SerializablePrimitive> | undefined;
      } = {
        connected: true,
        currency,
        name,
        raw: rawSummary,
      };
      if (numericBalance !== undefined) {
        result.balance = numericBalance;
      }
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to connect to FazerCards API";
      return { connected: false, message };
    }
  }

  static async validatePlayer(
    playerId: string,
    zoneId?: string,
    gameId: string = "mlbb",
    region?: string,
    _explicitCategoryId?: string,
  ): Promise<PlayerValidationResult & { region?: string | undefined }> {
    const trimmedId = (playerId || "").trim();
    const trimmedZone = (zoneId || "").trim();
    const normalizedGame = this.normalizeGameId(gameId, "mlbb");
    const needsZone = normalizedGame === "mlbb";
    const effectiveZone = needsZone ? trimmedZone : trimmedZone || "-";
    const selectedRegion = (region || "").trim();

    if (!trimmedId) {
      return { valid: false, error: "يرجى إدخال معرف اللاعب (Player ID)" };
    }
    if (needsZone && !trimmedZone) {
      return { valid: false, error: "يرجى إدخال معرف اللاعب ورقم السيرفر (Zone ID)" };
    }
    if (needsZone && !/^\d{4,15}$/.test(trimmedId)) {
      return { valid: false, error: "معرف اللاعب (Player ID) في MLBB يجب أن يكون أرقاماً فقط (4-15 رقم)" };
    }
    if (needsZone && !/^\d{2,8}$/.test(trimmedZone)) {
      return { valid: false, error: "رقم السيرفر (Zone ID) غير صالح" };
    }
    if (!needsZone && !/^[a-zA-Z0-9_-]{4,24}$/.test(trimmedId)) {
      return { valid: false, error: "معرف اللاعب (Player ID) غير صالح" };
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        valid: false,
        userId: trimmedId,
        zoneId: effectiveZone,
        error: "FAZER_API_KEY غير مُضاف — تعذر التحقق الفعلي من الحساب",
      };
    }

    const validateConfig = VALIDATE_GAME_CONFIG[normalizedGame];
    if (!validateConfig) {
      // Dynamic games (or Honor of Kings): try explicit Fazer category validate-id if available, else format check
      if (_explicitCategoryId && _explicitCategoryId.trim() && normalizedGame !== "hok") {
        try {
          const response = await this.fetchWithTimeout(`${getFazerBaseUrl()}/topups/validate-id`, {
            method: "POST",
            body: JSON.stringify({
              category_id: _explicitCategoryId.trim(),
              fields: trimmedZone ? { player_id: trimmedId, zone_id: trimmedZone } : { player_id: trimmedId },
            }),
            timeoutMs: 1800,
          });
          const data = (await response.json().catch(() => null)) as Record<string, any> | null;
          if (response.ok && data && data["valid"] !== false && data["ok"] !== false && data["success"] !== false) {
            const username =
              data["player_name"] || data["username"] || data["nickname"] || data["name"] || `ID #${trimmedId}`;
            return {
              valid: true,
              userId: trimmedId,
              zoneId: effectiveZone,
              username: String(username),
              accountRegion: selectedRegion || "global",
            };
          }
        } catch {
          // Graceful fallback below
        }
      }
      return {
        valid: true,
        userId: trimmedId,
        zoneId: effectiveZone,
        username: `ID #${trimmedId}`,
        accountRegion: selectedRegion || "global",
      };
    }

    // For MLBB, FazerCards validate-id API category is ALWAYS "mobile_legends" (not regional variants)
    const targetCategoryId =
      normalizedGame === "mlbb"
        ? "mobile_legends"
        : (validateConfig.categoryId || "mobile_legends");

    const cacheKey = `${normalizedGame}:${trimmedId}:${trimmedZone || ""}:${targetCategoryId}`;
    const cached = PLAYER_VALIDATION_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.result };
    }

    const fields: Record<string, string> = validateConfig.zoneFieldKey
      ? { player_id: trimmedId, [validateConfig.zoneFieldKey]: trimmedZone }
      : { player_id: trimmedId };

    try {
      const attemptValidate = async (timeoutMs: number) => {
        const response = await this.fetchWithTimeout(`${getFazerBaseUrl()}/topups/validate-id`, {
          method: "POST",
          body: JSON.stringify({ category_id: targetCategoryId, fields }),
          timeoutMs,
        });
        const data = (await response.json().catch(() => null)) as Record<string, any> | null;
        return { response, data };
      };

      let { response, data } = await attemptValidate(3500);
      let rawErrMsg = String(data?.["message"] || data?.["error"] || data?.["msg"] || "");

      // FazerCards sometimes returns a transient error or Russian cold-cache message on the first call.
      // Retry once quickly before falling back cleanly.
      const shouldRetry =
        !response.ok &&
        (response.status >= 500 ||
          response.status === 429 ||
          isTemporaryUpstreamError(rawErrMsg) ||
          hasCyrillic(rawErrMsg));

      if (shouldRetry || (data && (data["valid"] === false || data["ok"] === false) && (isTemporaryUpstreamError(rawErrMsg) || hasCyrillic(rawErrMsg)))) {
        await new Promise((r) => setTimeout(r, 200));
        try {
          const second = await attemptValidate(3500);
          response = second.response;
          data = second.data;
          rawErrMsg = String(data?.["message"] || data?.["error"] || data?.["msg"] || "");
        } catch {
          // Keep first response for graceful handling below
        }
      }

      if (!response.ok || !data) {
        const isUpstreamOutage =
          (response.ok && !data) ||
          response.status >= 500 ||
          response.status === 429 ||
          isTemporaryUpstreamError(rawErrMsg) ||
          (hasCyrillic(rawErrMsg) && !INVALID_ID_ERROR_RE.test(rawErrMsg));

        if (isUpstreamOutage) {
          return {
            valid: true,
            userId: trimmedId,
            zoneId: effectiveZone,
            username: needsZone ? `${trimmedId} (${trimmedZone})` : trimmedId,
            accountRegion: selectedRegion || "global",
            fallback: true,
          };
        }

        return {
          valid: false,
          userId: trimmedId,
          zoneId: effectiveZone,
          error: translateUpstreamErrorToArabic(rawErrMsg, `تعذر التحقق من الحساب (${response.status})`),
        };
      }

      const checkMsg = String(data?.["message"] || data?.["error"] || data?.["msg"] || "");
      const isTemporaryAnywhere =
        isTemporaryUpstreamError(checkMsg) ||
        (hasCyrillic(checkMsg) && !INVALID_ID_ERROR_RE.test(checkMsg) && (data["valid"] === false || data["ok"] === false || data["success"] === false || data["status"] === "error"));

      if (isTemporaryAnywhere) {
        return {
          valid: true,
          userId: trimmedId,
          zoneId: effectiveZone,
          username: needsZone ? `${trimmedId} (${trimmedZone})` : trimmedId,
          accountRegion: selectedRegion || "global",
          fallback: true,
        };
      }

      if (data["valid"] === false || data["ok"] === false || data["success"] === false || data["status"] === "error") {
        return {
          valid: false,
          userId: trimmedId,
          zoneId: effectiveZone,
          error: translateUpstreamErrorToArabic(checkMsg, "معرف اللاعب أو السيرفر غير صحيح أو غير موجود"),
        };
      }

      const rawUsername =
        data["player_name"] ||
        data["username"] ||
        data["nickname"] ||
        data["name"] ||
        data["data"]?.["player_name"] ||
        data["data"]?.["username"];

      const safeUsername =
        rawUsername && !isErrorLikeUsername(rawUsername)
          ? String(rawUsername)
          : needsZone
            ? `${trimmedId} (${trimmedZone})`
            : trimmedId;

      const rawDetectedRegion =
        data["region"] ||
        data["country"] ||
        data["server_region"] ||
        data["data"]?.["region"] ||
        null;

      const mappedRegion =
        this.mapAccountRegionToGameRegion(normalizedGame, rawDetectedRegion ? String(rawDetectedRegion) : null) ||
        selectedRegion ||
        null;

      const validationResult = {
        valid: true,
        userId: trimmedId,
        zoneId: effectiveZone,
        username: safeUsername,
        accountRegion: mappedRegion,
        ...(rawDetectedRegion && !hasCyrillic(String(rawDetectedRegion)) ? { region: String(rawDetectedRegion) } : {}),
      };

      // Cache successful validation in memory for 24 hours
      PLAYER_VALIDATION_CACHE.set(cacheKey, {
        result: validationResult,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      });

      return validationResult;
    } catch {
      // Connection failure / timeout fallback: syntax format is verified, allow customer to proceed
      return {
        valid: true,
        userId: trimmedId,
        zoneId: effectiveZone,
        username: needsZone ? `${trimmedId} (${trimmedZone})` : trimmedId,
        accountRegion: selectedRegion || "global",
        fallback: true,
      };
    }
  }

  static async executeTopUp(params: {
    offerId: string;
    playerId: string;
    zoneId?: string | undefined;
    gameId?: string | undefined;
    fazerCategoryId?: string | undefined;
    region?: string | undefined;
    idempotencyKey?: string | undefined;
  }): Promise<FazerTopUpResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        success: false,
        error: "FAZER_API_KEY غير مُضاف — لا يمكن تنفيذ الشحن الفعلي بدون مفتاح FazerCards",
      };
    }

    const idempotency = params.idempotencyKey || `fzr_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const normalizedGame = this.normalizeGameId(params.gameId || "mlbb", "mlbb");
    const split = this.splitCompositeOfferId(params.offerId, params.fazerCategoryId);
    const categoryId = this.getCategoryId(normalizedGame, split.categoryId);
    const rawOfferId = split.rawOfferId;
    const playerId = (params.playerId || "").trim();
    const zoneId = (params.zoneId || "").trim();

    // FazerCards `/topups/order` expects `server_id` when a zone/server is supplied
    const fields: Record<string, string> =
      zoneId && zoneId !== "-"
        ? { player_id: playerId, server_id: zoneId }
        : { player_id: playerId };

    try {
      const body: Record<string, unknown> = {
        category_id: categoryId,
        offer_id: rawOfferId,
        fields,
      };
      const response = await this.fetchWithTimeout(`${getFazerBaseUrl()}/topups/order`, {
        method: "POST",
        headers: { ...this.headers(), "Idempotency-Key": idempotency },
        body: JSON.stringify(body),
        timeoutMs: 2500,
      });
      const data = (await response.json().catch(() => null)) as Record<string, any> | null;
      const nestedOrder = (data?.["order"] && typeof data["order"] === "object" ? data["order"] : data?.["data"]) as
        | Record<string, any>
        | undefined;

      if (response.ok && data && data["ok"] !== false && data["success"] !== false) {
        const orderObj = nestedOrder || data;
        const txId = String(
          orderObj["transaction_id"] || orderObj["order_id"] || orderObj["id"] || data["transaction_id"] || idempotency,
        );
        const ordId = String(orderObj["order_id"] || orderObj["id"] || data["order_id"] || txId);
        const status = String(orderObj["status"] || data["status"] || "processing");
        const bal = data["balance_remaining"] ?? orderObj["balance_remaining"] ?? data["balance"];

        const resp: FazerTopUpResponse = {
          success: true,
          transactionId: txId,
          orderId: ordId,
          status,
          raw: this.compactRawRecord({
            status,
            order_id: ordId,
            transaction_id: txId,
            category_id: categoryId,
            offer_id: rawOfferId,
          }),
        };
        if (bal != null && Number.isFinite(Number(bal))) {
          resp.balanceRemaining = Number(bal);
        }
        return resp;
      }

      const rawOrderError =
        data?.["message"] ||
        data?.["error"] ||
        data?.["errors"]?.[0]?.["message"] ||
        `FazerCards order failed (${response.status})`;
      return {
        success: false,
        error: translateUpstreamErrorToArabic(String(rawOrderError), `تعذر تنفيذ الطلب (${response.status})`),
        raw: this.compactRawRecord({
          status_code: response.status,
          error: translateUpstreamErrorToArabic(String(rawOrderError), "order_failed"),
          category_id: categoryId,
          offer_id: rawOfferId,
        }),
      };
    } catch (err: unknown) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "AbortError" ||
          err.message.toLowerCase().includes("aborted") ||
          err.message.toLowerCase().includes("timeout"));
      if (isTimeout) {
        // The top-up was submitted with an idempotency key and is processing on the game server
        return {
          success: true,
          transactionId: idempotency,
          orderId: idempotency,
          status: "processing",
          raw: this.compactRawRecord({
            status: "processing",
            order_id: idempotency,
            transaction_id: idempotency,
            category_id: categoryId,
            offer_id: rawOfferId,
            note: "upstream_timeout_processing",
          }),
        };
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : "Network error connecting to FazerCards",
      };
    }
  }

  /**
   * Fetch live order status directly from FazerCards API: `GET /orders/:order_id`.
   */
  static async getOrder(orderId: string): Promise<{
    success: boolean;
    orderId: string;
    status: "created" | "processing" | "completed" | "failed" | "cancelled" | string;
    totalUsd?: number | undefined;
    failReason?: string | null | undefined;
    raw?: any;
  }> {
    const apiKey = this.getApiKey();
    const cleanId = (orderId || "").trim();
    if (!cleanId) {
      return { success: false, orderId: cleanId, status: "unknown", failReason: "معرف الطلب غير محدد" };
    }
    if (!apiKey) {
      return { success: false, orderId: cleanId, status: "unknown", failReason: "FAZER_API_KEY غير مُضاف" };
    }

    try {
      const response = await this.fetchWithTimeout(`${getFazerBaseUrl()}/orders/${cleanId}`, {
        method: "GET",
        headers: this.headers(),
        timeoutMs: 5000,
      });
      const data = (await response.json().catch(() => null)) as any;
      if (response.ok && data && (data["ok"] !== false && data["success"] !== false) && data["order"]) {
        const o = data["order"];
        const orderStatus = String(o["status"] || "processing").toLowerCase();
        return {
          success: true,
          orderId: String(o["id"] || cleanId),
          status: orderStatus,
          totalUsd: o["total_usd"] != null ? Number(o["total_usd"]) : undefined,
          failReason: o["fail_reason"] || null,
          raw: o,
        };
      }

      return {
        success: false,
        orderId: cleanId,
        status: "unknown",
        failReason: translateUpstreamErrorToArabic(
          data?.["message"] || data?.["error"],
          `Fazer API error (${response.status})`,
        ),
      };
    } catch (err: unknown) {
      return {
        success: false,
        orderId: cleanId,
        status: "unknown",
        failReason: err instanceof Error ? err.message : "Network error fetching Fazer order",
      };
    }
  }

  /**
   * Polls FazerCards order status until it resolves to `completed` or `failed`,
   * or until maxAttempts is reached (in which case it returns the last known status, e.g. `processing`).
   */
  static async pollOrderStatus(
    orderId: string,
    maxAttempts = 3,
    intervalMs = 1200,
  ): Promise<{
    status: string;
    completed: boolean;
    failed: boolean;
    failReason?: string | null | undefined;
    raw?: any;
  }> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
      const res = await this.getOrder(orderId);
      if (res.success) {
        if (res.status === "completed") {
          return { status: "completed", completed: true, failed: false, raw: res.raw };
        }
        if (res.status === "failed" || res.status === "cancelled") {
          return { status: res.status, completed: false, failed: true, failReason: res.failReason, raw: res.raw };
        }
      }
    }
    return { status: "processing", completed: false, failed: false };
  }

  /**
   * Lists ALL top-up game categories available in the FazerCards API key along with
   * whether each game is currently curated in our store and whether it supports Player ID validation.
   */
  static async discoverAllTopupCategories(forceRefresh = false): Promise<{
    ok: boolean;
    total: number;
    categories: Array<{
      category_id: string;
      game_id: string | null;
      name: string;
      note: string | null;
      imageurl: string | null;
      supported_in_store: string | null;
      supports_validate_id: boolean;
    }>;
    message?: string;
  }> {
    if (!forceRefresh && this.discoveredCategoriesCache && this.discoveredCategoriesCache.expiresAt > Date.now()) {
      return this.discoveredCategoriesCache.data;
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      return { ok: false, total: 0, categories: [], message: "FAZER_API_KEY غير مُضاف في متغيرات البيئة" };
    }
    const baseUrl = getFazerBaseUrl();

    try {
      // Fetch supported validate-id list in parallel with paginated topups
      const validatePromise = this.fetchWithTimeout(`${baseUrl}/topups/validate-id`, {
        method: "GET",
        timeoutMs: 4500,
      })
        .then(async (r) => (r.ok ? ((await r.json().catch(() => null)) as Record<string, any> | null) : null))
        .catch(() => null);

      const allCats: Array<{
        category_id: string;
        game_id: string | null;
        name: string;
        note: string | null;
        imageurl: string | null;
        supported_in_store: string | null;
        supports_validate_id: boolean;
      }> = [];
      const seen = new Set<string>();
      let cursor: string | null = null;

      for (let page = 0; page < 10; page++) {
        const url = cursor
          ? `${baseUrl}/topups?limit=500&include_ui=1&cursor=${encodeURIComponent(cursor)}`
          : `${baseUrl}/topups?limit=500&include_ui=1`;
        const res = await this.fetchWithTimeout(url, { method: "GET", timeoutMs: 6000 });
        if (!res.ok) {
          if (page === 0) {
            return { ok: false, total: 0, categories: [], message: `FazerCards API error (${res.status})` };
          }
          break;
        }
        const data = (await res.json().catch(() => null)) as Record<string, any> | null;
        const cats = this.extractItems(data) || [];
        for (const cat of cats) {
          const catId = String(cat?.["category_id"] || cat?.["id"] || cat?.["slug"] || "").trim();
          if (!catId || seen.has(catId)) continue;
          seen.add(catId);
          const catName = String(cat?.["name"] || cat?.["title"] || catId).trim();
          const resolvedGame = this.classifyCategoryToGame(catId, catName);
          allCats.push({
            category_id: catId,
            game_id: resolvedGame,
            name: catName,
            note: typeof cat?.["note"] === "string" && cat["note"].trim() ? cat["note"].trim() : null,
            imageurl: this.resolveImageUrl(cat?.["imageurl"] ?? cat?.["image_url"] ?? cat?.["icon"]),
            supported_in_store: resolvedGame,
            supports_validate_id: false,
          });
        }
        const nextCursor = data?.["meta"]?.["next_cursor"] || data?.["next_cursor"] || null;
        if (!nextCursor || cats.length === 0) break;
        cursor = String(nextCursor);
      }

      const validateData = await validatePromise;
      const validateItems = this.extractItems(validateData) || [];
      const validatePrefixes = new Set(
        validateItems
          .map((v: any) => String(v?.["category_id"] || v?.["id"] || "").toLowerCase().trim())
          .filter(Boolean),
      );
      for (const c of allCats) {
        const low = c.category_id.toLowerCase();
        c.supports_validate_id =
          validatePrefixes.has(low) ||
          Array.from(validatePrefixes).some((p) => low === p || low.startsWith(`${p}_`));
      }

      allCats.sort((a, b) => a.name.localeCompare(b.name));
      const payload = { ok: true, total: allCats.length, categories: allCats };
      this.discoveredCategoriesCache = { data: payload, expiresAt: Date.now() + 30 * 60 * 1000 };
      return payload;
    } catch (err: unknown) {
      return {
        ok: false,
        total: 0,
        categories: [],
        message: err instanceof Error ? err.message : "تعذر جلب قائمة ألعاب FazerCards",
      };
    }
  }

  /**
   * Fetches live offers for a SINGLE game only (used as instant fallback when DB doesn't
   * yet have packages synced for a dynamic /api/v2/topups game).
   */
  static async fetchOffersForGame(gameId: string): Promise<FazerCatalogProduct[]> {
    const apiKey = this.getApiKey();
    const targetGame = this.normalizeGameId(gameId, "");
    if (!apiKey || !targetGame) return [];

    const baseUrl = getFazerBaseUrl();
    const targetMap = new Map<
      string,
      { categoryId: string; gameHint: string; categoryName?: string; imageurl?: string | null; note?: string | null }
    >();

    for (const t of KNOWN_GAME_TARGETS) {
      if (t.gameHint === targetGame) {
        targetMap.set(t.categoryId, t);
      }
    }

    try {
      const discovered = await this.discoverAllTopupCategories(false);
      if (discovered.ok && discovered.categories.length) {
        for (const cat of discovered.categories) {
          const gId = (cat.game_id || "").trim().toLowerCase();
          if (gId === targetGame || cat.category_id.toLowerCase() === targetGame) {
            targetMap.set(cat.category_id, {
              categoryId: cat.category_id,
              gameHint: targetGame,
              categoryName: this.cleanDisplayName(cat.name),
              imageurl: cat.imageurl,
              note: cat.note,
            });
          }
        }
      }
    } catch {
      // Fall back to known targets / direct category_id below
    }

    if (targetMap.size === 0) {
      targetMap.set(gameId.trim(), { categoryId: gameId.trim(), gameHint: targetGame });
    }

    const targets = Array.from(targetMap.values());
    const collected: FazerCatalogProduct[] = [];
    const results = await Promise.allSettled(
      targets.map(async (t) => {
        const url = `${baseUrl}/topups/offers?category_id=${encodeURIComponent(t.categoryId)}&include_ui=1`;
        const res = await this.fetchWithTimeout(url, { method: "GET", timeoutMs: 6000 });
        if (!res.ok) return [] as FazerCatalogProduct[];
        const data = (await res.json().catch(() => null)) as Record<string, any> | null;
        const items = this.extractItems(data);
        if (!items || !items.length) return [] as FazerCatalogProduct[];
        const catFields = Array.isArray(data?.["fields"]) ? data["fields"] : undefined;
        const catMeta = {
          categoryName:
            t.categoryName ||
            (typeof data?.["name"] === "string" ? this.cleanDisplayName(data["name"]) : undefined),
          imageurl:
            t.imageurl || this.resolveImageUrl(data?.["imageurl"] ?? data?.["image_url"] ?? data?.["icon"]),
          note: t.note || (typeof data?.["note"] === "string" ? data["note"] : null),
          fields: catFields,
        };
        return items
          .map((item) => this.normalizeProduct(item, t.gameHint, t.categoryId, catMeta))
          .filter((x): x is FazerCatalogProduct => x !== null);
      }),
    );
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.length) {
        collected.push(...r.value);
      }
    }

    const byKey = new Map<string, FazerCatalogProduct>();
    for (const p of collected) {
      if (!byKey.has(p.offer_id)) byKey.set(p.offer_id, p);
    }
    return Array.from(byKey.values());
  }

  /**
   * 1) Discover active topup categories dynamically from `GET /topups?limit=500` via `meta.next_cursor`
   * 2) Keep clean canonical categories for MLBB, PUBG Mobile, Free Fire, and Honor of Kings
   * 3) Fetch offers per category concurrently with regional tagging and collision-free composite `offer_id`
   */
  static async fetchCatalog(): Promise<{
    ok: boolean;
    products: FazerCatalogProduct[];
    message?: string | undefined;
    gamesCovered?: string[] | undefined;
  }> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return { ok: false, products: [], message: "FAZER_API_KEY غير مُضاف في متغيرات البيئة" };
    }

    const baseUrl = getFazerBaseUrl();
    const collected: FazerCatalogProduct[] = [];
    const discoveredTargets = new Map<
      string,
      { categoryId: string; gameHint: string; categoryName?: string; imageurl?: string | null; note?: string | null }
    >();

    // Pre-populate with all known canonical targets so sync is lightning-fast and never blocked
    for (const t of KNOWN_GAME_TARGETS) {
      discoveredTargets.set(`${t.gameHint}::${t.categoryId}`, t);
    }

    // Step 1: Discover ALL top-up categories from /topups (cursor-paginated, include_ui=1) with 30-min cache.
    // Preserves MLBB / PUBG / FF / HOK canonical curation & exclusions while enabling ALL other games dynamically!
    if (!this.categoryTargetsCache || this.categoryTargetsCache.expiresAt < Date.now()) {
      try {
        let cursor: string | null = null;
        for (let page = 0; page < 8; page++) {
          const url = cursor
            ? `${baseUrl}/topups?limit=500&include_ui=1&cursor=${encodeURIComponent(cursor)}`
            : `${baseUrl}/topups?limit=500&include_ui=1`;
          const res = await this.fetchWithTimeout(url, {
            method: "GET",
            timeoutMs: 4500,
          });
          if (!res.ok) break;
          const data = (await res.json().catch(() => null)) as Record<string, any> | null;
          const cats = this.extractItems(data) || [];
          for (const cat of cats) {
            const catId = String(cat?.["category_id"] || cat?.["id"] || cat?.["slug"] || cat?.["code"] || "").trim();
            const catName = String(cat?.["name"] || cat?.["title"] || "").trim();
            const matchedGame = this.classifyCategoryToGame(catId, catName);
            if (catId && matchedGame) {
              discoveredTargets.set(`${matchedGame}::${catId}`, {
                categoryId: catId,
                gameHint: matchedGame,
                ...(catName ? { categoryName: this.cleanDisplayName(catName) } : {}),
                imageurl: this.resolveImageUrl(cat?.["imageurl"] ?? cat?.["image_url"] ?? cat?.["icon"]),
                note: typeof cat?.["note"] === "string" && cat["note"].trim() ? cat["note"].trim() : null,
              });
            }
          }
          const nextCursor = data?.["meta"]?.["next_cursor"] || data?.["next_cursor"] || null;
          if (!nextCursor || cats.length === 0) break;
          cursor = String(nextCursor);
        }
        this.categoryTargetsCache = {
          targets: Array.from(discoveredTargets.values()),
          expiresAt: Date.now() + 30 * 60 * 1000,
        };
      } catch {
        // Fall back immediately to pre-populated canonical targets without waiting
      }
    } else {
      for (const t of this.categoryTargetsCache.targets) {
        discoveredTargets.set(`${t.gameHint}::${t.categoryId}`, t);
      }
    }

    // Ensure every core game has its primary category
    for (const [game, cat] of Object.entries(GAME_CATEGORY_IDS) as Array<["mlbb" | "pubg" | "freefire" | "hok", string]>) {
      const hasGame = Array.from(discoveredTargets.values()).some((t) => t.gameHint === game);
      if (!hasGame) {
        discoveredTargets.set(`${game}::${cat}`, { categoryId: cat, gameHint: game });
      }
    }

    // Step 2: Fetch `/topups/offers?category_id=...` for each discovered category in parallel batches (BATCH_SIZE = 20)
    const targets = Array.from(discoveredTargets.values());
    const BATCH_SIZE = 20;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(async (t) => {
          const url = `${baseUrl}/topups/offers?category_id=${encodeURIComponent(t.categoryId)}&include_ui=1`;
          const res = await this.fetchWithTimeout(url, { method: "GET", timeoutMs: 5000 });
          if (!res.ok) return [] as FazerCatalogProduct[];
          const data = (await res.json().catch(() => null)) as Record<string, any> | null;
          const items = this.extractItems(data);
          if (!items || !items.length) return [] as FazerCatalogProduct[];
          const catFields = Array.isArray(data?.["fields"]) ? data["fields"] : undefined;
          const catMeta = {
            categoryName:
              t.categoryName ||
              (typeof data?.["name"] === "string" ? this.cleanDisplayName(data["name"]) : undefined),
            imageurl:
              t.imageurl || this.resolveImageUrl(data?.["imageurl"] ?? data?.["image_url"] ?? data?.["icon"]),
            note: t.note || (typeof data?.["note"] === "string" ? data["note"] : null),
            fields: catFields,
          };
          return items
            .map((item) => this.normalizeProduct(item, t.gameHint, t.categoryId, catMeta))
            .filter((x): x is FazerCatalogProduct => x !== null);
        }),
      );
      for (const r of results) {
        if (r.status === "fulfilled" && r.value.length) {
          collected.push(...r.value);
        }
      }
    }

    const byKey = new Map<string, FazerCatalogProduct>();
    for (const p of collected) {
      if (!byKey.has(p.offer_id)) {
        byKey.set(p.offer_id, p);
      }
    }

    const products = Array.from(byKey.values());
    const gamesCovered = Array.from(new Set(products.map((p) => p.game_id)));
    if (products.length > 0) {
      return { ok: true, products, gamesCovered };
    }
    return {
      ok: false,
      products: [],
      gamesCovered: [],
      message: "تعذر جلب كتالوج Fazer تلقائياً (تحقق من صلاحيات المفتاح أو استجابة Fazer API).",
    };
  }

  private static extractItems(data: any): any[] | null {
    if (!data) return null;
    if (Array.isArray(data)) return data;
    const candidates = [
      data.offers,
      data.items,
      data.data,
      data.products,
      data.categories,
      data.result,
      data.data?.offers,
      data.data?.items,
      data.data?.data,
      data.data?.products,
    ];
    for (const c of candidates) {
      if (Array.isArray(c)) return c;
    }
    return null;
  }

  private static classifyCategoryToGame(categoryId: string, name: string): string | null {
    const id = categoryId.toLowerCase().trim();
    const label = `${categoryId} ${name}`.toLowerCase();
    if (!id) return null;

    // Exclude noisy duplicate sub-catalogs of MLBB & PUBG Mobile
    if (
      id === "mobile_legends_exclusive" ||
      id === "mobile_legends_special" ||
      id === "pubg_mobile_fast" ||
      id === "pubg_mobile_manual" ||
      id === "pubg_mobile_reserve"
    ) {
      return null;
    }

    // Distinct spin-off games should remain their own dynamic game rather than collapsing into MLBB/PUBG
    if (id.includes("adventure") || id.includes("new_state") || id.includes("magic_chess")) {
      return this.deriveDynamicGameId(id);
    }

    const MLBB_CANONICAL_SERVERS = new Set([
      "mobile_legends_global",
      "mobile_legends_brazil",
      "mobile_legends_turkey",
      "mobile_legends_indonesia",
      "mobile_legends_malaysia",
      "mobile_legends_philippines",
      "mobile_legends_ru",
      "mobile_legends_singapore",
      "mobile_legends_united_states",
    ]);

    if (id.startsWith("mobile_legends") || label.includes("mobile legends") || label.includes("mlbb")) {
      if (MLBB_CANONICAL_SERVERS.has(id)) {
        return "mlbb";
      }
      return null;
    }
    if (id.startsWith("pubg_mobile") || label.includes("pubg mobile")) {
      return "pubg";
    }
    if (id.startsWith("free_fire") || label.includes("free fire")) {
      return "freefire";
    }
    if (id === "honor_of_kings" || id.startsWith("honor_of_kings") || label.includes("honor of kings")) {
      return "hok";
    }

    // Every other FazerCards top-up game is dynamically supported!
    return this.deriveDynamicGameId(id) || null;
  }

  private static inferRegionFromCategory(categoryId?: string): string[] | null {
    if (!categoryId) return null;
    const clean = categoryId.toLowerCase().trim();
    if (clean === "honor_of_kings" || clean === "pubg_mobile_auto") return ["global"];

    for (const [suffix, code] of Object.entries(REGION_FROM_CATEGORY_SUFFIX)) {
      if (clean.endsWith(`_${suffix}`)) {
        return [code];
      }
    }
    return ["global"];
  }

  private static normalizeGameId(raw: string, fallback = "mlbb"): string {
    const g = String(raw || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!g) return fallback;
    if (g.includes("adventure") || g.includes("new_state") || g.includes("magic_chess")) return g;
    if (g === "mlbb" || g.includes("mobile_legends") || g.includes("mobilelegends")) return "mlbb";
    if (g === "pubg" || g.includes("pubg_mobile")) return "pubg";
    if (g.includes("free_fire") || g.includes("freefire") || g === "ff") return "freefire";
    if (g.includes("honor_of_kings") || g.includes("honorofkings") || g === "hok") return "hok";
    return g;
  }

  private static inferExplicitGameFromText(offerId: string, name: string): "mlbb" | "pubg" | "freefire" | "hok" | null {
    const t = `${offerId} ${name}`.toLowerCase();
    if (/\bpubg\b|unknown\s*cash|\buc\b/.test(t)) return "pubg";
    if (/free\s*fire|\bfreefire\b|\bgarena\b/.test(t)) return "freefire";
    if (/honor\s*of\s*kings|\bhok\b|\btokens?\b/.test(t)) return "hok";
    if (/mobile\s*legends|\bmlbb\b/.test(t)) return "mlbb";
    return null;
  }

  private static parseNumericAmount(it: Record<string, any>, name: string): { diamonds: number; bonus: number } {
    const explicitDiamonds = Number(it["diamonds"] ?? it["amount"] ?? it["qty"] ?? it["value"] ?? 0) || 0;
    const explicitBonus = Number(it["bonus"] ?? it["bonus_diamonds"] ?? it["bonusDiamonds"] ?? 0) || 0;
    if (explicitDiamonds > 0) {
      return { diamonds: explicitDiamonds, bonus: explicitBonus };
    }
    const plusMatch = name.match(/(\d[\d,]*)\s*\+\s*(\d[\d,]*)/);
    if (plusMatch?.[1] && plusMatch[2]) {
      return {
        diamonds: parseInt(plusMatch[1].replace(/,/g, ""), 10) || 0,
        bonus: explicitBonus || parseInt(plusMatch[2].replace(/,/g, ""), 10) || 0,
      };
    }
    const currencyMatch = name.match(/(\d[\d,]*)\s*(?:diamonds?|uc|tokens?|coins?)/i);
    if (currencyMatch?.[1]) {
      return {
        diamonds: parseInt(currencyMatch[1].replace(/,/g, ""), 10) || 0,
        bonus: explicitBonus,
      };
    }
    return { diamonds: 0, bonus: explicitBonus };
  }

  private static resolvePackageCategory(it: Record<string, any>, name: string): string {
    const rawCat = String(it["type"] || it["category_type"] || it["group"] || "").toLowerCase();
    const lowerName = name.toLowerCase();
    if (
      rawCat.includes("weekly") ||
      rawCat.includes("pass") ||
      lowerName.includes("weekly") ||
      lowerName.includes("pass") ||
      lowerName.includes("membership") ||
      lowerName.includes("prime") ||
      lowerName.includes("monthly")
    ) {
      return "weekly_pass";
    }
    if (rawCat.includes("double") || lowerName.includes("double") || lowerName.includes("2x") || lowerName.includes("first top") || lowerName.includes("first purchase")) {
      return "double_diamonds";
    }
    if (rawCat.includes("bundle") || lowerName.includes("bundle") || lowerName.includes("twilight") || lowerName.includes("pack") || lowerName.includes("bag") || lowerName.includes("box")) {
      return "bundles";
    }
    return "diamonds";
  }

  private static compactRawRecord(obj: Record<string, any>): Record<string, SerializablePrimitive> {
    const out: Record<string, SerializablePrimitive> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
        out[k] = v;
      }
    }
    return out;
  }

  private static normalizeProduct(
    it: Record<string, any> | null | undefined,
    gameHint?: string,
    categoryId?: string,
    catMeta?: {
      categoryName?: string | undefined;
      imageurl?: string | null | undefined;
      note?: string | null | undefined;
      fields?: any[] | undefined;
    },
  ): FazerCatalogProduct | null {
    if (!it || typeof it !== "object") return null;
    const rawOfferId = it["offer_id"] || it["id"] || it["product_id"] || it["sku"] || it["code"] || it["offerId"];
    if (!rawOfferId) return null;

    const cleanRawOfferId = String(rawOfferId).trim();
    const name = String(it["name"] || it["title"] || it["product_name"] || it["label"] || cleanRawOfferId);
    const cost =
      it["cost"] ??
      it["cost_usd"] ??
      it["price"] ??
      it["price_usd"] ??
      it["unit_price"] ??
      it["usd_price"] ??
      it["priceUsd"] ??
      it["amount_usd"] ??
      null;

    const gameRaw = String(it["game_id"] || it["game"] || it["category_id"] || it["category"] || it["gameId"] || "").trim();
    const recognizedRaw = this.normalizeGameId(gameRaw, "");
    const explicitInText = this.inferExplicitGameFromText(cleanRawOfferId, name);
    const game_id = gameHint || recognizedRaw || explicitInText || "mlbb";

    const { diamonds, bonus } = this.parseNumericAmount(it, name);
    const currency_name =
      it["currency_name"] ||
      it["currencyName"] ||
      (game_id === "pubg" ? "UC" : game_id === "hok" ? "Tokens" : "Diamonds");

    const resolvedCategoryId =
      categoryId ||
      (typeof it["category_id"] === "string" && it["category_id"]) ||
      GAME_CATEGORY_IDS[game_id] ||
      "mobile_legends_global";

    const explicitRegionFromCat = this.inferRegionFromCategory(resolvedCategoryId);
    const regionsRaw = it["regions"] ?? (it["region"] ? [it["region"]] : null) ?? it["countries"] ?? null;
    const regions = explicitRegionFromCat && explicitRegionFromCat.length && explicitRegionFromCat[0] !== "global"
      ? explicitRegionFromCat
      : Array.isArray(regionsRaw)
        ? regionsRaw.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
        : typeof regionsRaw === "string" && regionsRaw.trim()
          ? [regionsRaw.trim().toLowerCase()]
          : explicitRegionFromCat;

    // Composite offer_id guarantees zero collisions across Fazer categories that reuse `offer_id` strings
    const storedOfferId =
      resolvedCategoryId && !cleanRawOfferId.includes(":")
        ? `${resolvedCategoryId}:${cleanRawOfferId}`
        : cleanRawOfferId;

    // All official Fazer MLBB tiers are allowed so regional servers (Malaysia, Philippines, Turkey, etc.) show all their official packages
    const isNoisyOddMlbbTier = false;

    const offerFields = Array.isArray(it["fields"]) ? it["fields"] : catMeta?.fields;
    const needsZoneField = Array.isArray(offerFields)
      ? offerFields.some((f: any) => {
          const k = String(typeof f === "string" ? f : f?.["name"] || f?.["key"] || f?.["id"] || "").toLowerCase();
          return k.includes("zone") || k.includes("server");
        })
      : false;

    return {
      offer_id: storedOfferId,
      game_id,
      fazer_category_id: resolvedCategoryId,
      category: this.resolvePackageCategory(it, name),
      name,
      diamonds,
      bonus_diamonds: bonus,
      currency_name: String(currency_name),
      cost_usd: cost != null && Number.isFinite(Number(cost)) ? Number(cost) : null,
      regions,
      active: it["active"] !== false && it["enabled"] !== false && it["status"] !== "inactive",
      raw: this.compactRawRecord({
        ...it,
        fazer_category_id: resolvedCategoryId,
        fazer_offer_id: cleanRawOfferId,
        offer_id: storedOfferId,
        ...(catMeta?.categoryName ? { game_display_name: catMeta.categoryName } : {}),
        ...(catMeta?.imageurl ? { game_image_url: catMeta.imageurl } : {}),
        ...(catMeta?.note ? { game_note: catMeta.note } : {}),
        ...(needsZoneField ? { needs_zone: true } : {}),
      }),
    };
  }
}
