import { useSyncExternalStore } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AuthSessionPayload, CartItem, PlayerInfo, TopupCatalogGame, TopUpPackage } from "@/types/store";
import { refreshSessionApi } from "../api-client";

const env: Record<string, string | undefined> = ((import.meta as any).env || {}) as Record<string, string | undefined>;
const pEnv: Record<string, string | undefined> | undefined =
  typeof process !== "undefined" ? (process.env as Record<string, string | undefined>) : undefined;

const supabaseUrl =
  env["M_TOO_SUPABASE_URL"] ||
  env["NEXT_PUBLIC_SUPABASE_URL"] ||
  env["VITE_SUPABASE_URL"] ||
  env["SUPABASE_URL"] ||
  pEnv?.["M_TOO_SUPABASE_URL"] ||
  pEnv?.["NEXT_PUBLIC_SUPABASE_URL"] ||
  pEnv?.["SUPABASE_URL"] ||
  "";

const supabaseAnon =
  env["M_TOO_SUPABASE_ANON_KEY"] ||
  env["M_TOO_SUPABASE_PUBLISHABLE_KEY"] ||
  env["NEXT_PUBLIC_M_TOO_SUPABASE_ANON_KEY"] ||
  env["NEXT_PUBLIC_M_TOO_SUPABASE_PUBLISHABLE_KEY"] ||
  env["NEXT_PUBLIC_SUPABASE_ANON_KEY"] ||
  env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] ||
  env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  env["SUPABASE_ANON_KEY"] ||
  env["SUPABASE_PUBLISHABLE_KEY"] ||
  pEnv?.["M_TOO_SUPABASE_ANON_KEY"] ||
  pEnv?.["M_TOO_SUPABASE_PUBLISHABLE_KEY"] ||
  pEnv?.["NEXT_PUBLIC_M_TOO_SUPABASE_ANON_KEY"] ||
  pEnv?.["NEXT_PUBLIC_M_TOO_SUPABASE_PUBLISHABLE_KEY"] ||
  pEnv?.["SUPABASE_ANON_KEY"] ||
  pEnv?.["SUPABASE_PUBLISHABLE_KEY"] ||
  "";

export const supabase = supabaseUrl && supabaseAnon ? createClient<Database>(supabaseUrl, supabaseAnon) : null;

const AUTH_STORAGE_KEY = "meto_auth_session_v1";
const STORE_CACHE_KEY = "meto_store_cache_v1";
const GAMES_CACHE_KEY = "meto_games_cache_v1";
const STORE_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes client-side instant cache

export interface GamesSummaryCache {
  topupGames: TopupCatalogGame[];
  packageCounts: Record<string, number>;
  hotDeals: TopUpPackage[];
  settings?: Partial<Settings>;
}

let storeCacheHydrated = false;
let cacheWriteTimer: ReturnType<typeof setTimeout> | null = null;

/** Saves the ultra-lightweight homepage summary (~5-12 KB) to localStorage for 0ms return visits. */
export function saveGamesSummaryCache(summary: GamesSummaryCache): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      GAMES_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), ...summary }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

/** Reads the ultra-lightweight homepage summary from localStorage (never during SSR). */
export function loadGamesSummaryCache(): GamesSummaryCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GAMES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GamesSummaryCache & { savedAt?: number };
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > STORE_CACHE_TTL_MS) return null;
    return {
      topupGames: Array.isArray(parsed.topupGames) ? parsed.topupGames : [],
      packageCounts: parsed.packageCounts && typeof parsed.packageCounts === "object" ? parsed.packageCounts : {},
      hotDeals: Array.isArray(parsed.hotDeals) ? parsed.hotDeals : [],
      ...(parsed.settings ? { settings: parsed.settings } : {}),
    };
  } catch {
    return null;
  }
}

function saveStoreCacheDebounced() {
  if (typeof window === "undefined") return;
  if (cacheWriteTimer) clearTimeout(cacheWriteTimer);
  cacheWriteTimer = setTimeout(() => {
    try {
      const s = state;
      if (!s.packages.length && !s.topupGames.length) return;
      const payload = {
        savedAt: Date.now(),
        packages: s.packages,
        topupGames: s.topupGames,
        settings: s.settings,
      };
      window.localStorage.setItem(STORE_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, 150);
}

/**
 * Hydrates cached packages, games, and settings from localStorage on client mount
 * (never during SSR) so returning visitors see ALL games instantaneously (0ms).
 */
export function hydrateStoreCache(): boolean {
  if (typeof window === "undefined" || storeCacheHydrated) return false;
  storeCacheHydrated = true;
  if (state.packages.length > 0) return true;
  try {
    const raw = window.localStorage.getItem(STORE_CACHE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {
      savedAt?: number;
      packages?: TopUpPackage[];
      topupGames?: TopupCatalogGame[];
      settings?: Partial<Settings>;
    };
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > STORE_CACHE_TTL_MS) return false;
    const patch: Partial<StoreState> = {};
    if (Array.isArray(parsed.packages) && parsed.packages.length > 0) patch.packages = parsed.packages;
    if (Array.isArray(parsed.topupGames) && parsed.topupGames.length > 0) patch.topupGames = parsed.topupGames;
    if (parsed.settings && typeof parsed.settings === "object") {
      patch.settings = { ...state.settings, ...parsed.settings };
    }
    if (Object.keys(patch).length > 0) {
      setState(patch);
      return true;
    }
  } catch {
    // Ignore corrupted cache
  }
  return false;
}

export type Settings = {
  egp_rate: number;
  fazer_balance?: number | null | undefined;
  fazer_balance_currency?: string | null | undefined;
  fazer_balance_updated_at?: string | null | undefined;
  packages_synced_at?: string | null | undefined;
  fx_rates?: Record<string, number> | undefined;
  fx_updated_at?: string | null | undefined;
  egp_rate_mode?: "manual" | "binance_auto" | undefined;
  binance_rate?: number | null | undefined;
  binance_updated_at?: string | null | undefined;
};

interface StoreState {
  packages: TopUpPackage[];
  topupGames: TopupCatalogGame[];
  settings: Settings;
  player: PlayerInfo;
  cart: CartItem[];
  isMerchant: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
  userEmail: string | null;
  merchant: any | null;
  profile: any | null;
  customerBalanceEgp: number;
  setPackages: (pkgs: TopUpPackage[]) => void;
  setTopupGames: (games: TopupCatalogGame[]) => void;
  setCustomerBalanceEgp: (balance: number) => void;
  setSettings: (s: Partial<Settings>) => void;
  setPlayer: (p: PlayerInfo) => void;
  addToCart: (pkg: TopUpPackage) => void;
  updateCartQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  setCart: (cart: CartItem[]) => void;
  setAuth: (
    token: string | null,
    profile?: any,
    merchant?: any,
    sessionMeta?: { refreshToken?: string | null | undefined; expiresAt?: number | null | undefined; email?: string | null | undefined },
    rememberMe?: boolean
  ) => void;
  logout: () => void;
}

let state: StoreState;
const listeners = new Set<() => void>();

function setState(partial: Partial<StoreState> | ((s: StoreState) => Partial<StoreState>)) {
  const next = typeof partial === "function" ? partial(state) : partial;
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function getState() {
  return state;
}

function saveStoredAuth(payload: {
  accessToken: string | null;
  refreshToken?: string | null | undefined;
  expiresAt?: number | null | undefined;
  profile?: any;
  merchant?: any;
  userEmail?: string | null | undefined;
  rememberMe?: boolean;
}) {
  if (typeof window === "undefined") return;
  try {
    if (!payload.accessToken) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return;
    }
    const data = JSON.stringify(payload);
    if (payload.rememberMe !== false) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, data);
      window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(AUTH_STORAGE_KEY, data);
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredAuth(): (Partial<AuthSessionPayload> & {
  accessToken?: string | null;
  refreshToken?: string | null;
  expiresAt?: number | null;
  userEmail?: string | null;
  rememberMe?: boolean;
}) | null {
  if (typeof window === "undefined") return null;
  try {
    const fromLocal = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (fromLocal) {
      const parsed = JSON.parse(fromLocal);
      if (parsed?.accessToken) return { ...parsed, rememberMe: true };
    }
    const fromSession = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (fromSession) {
      const parsed = JSON.parse(fromSession);
      if (parsed?.accessToken) return { ...parsed, rememberMe: false };
    }
    return null;
  } catch {
    return null;
  }
}

const initialAuth = loadStoredAuth();

state = {
  packages: [],
  topupGames: [],
  settings: { egp_rate: 50 },
  player: { id: "", zoneId: "", region: "" },
  cart: [],
  isMerchant: Boolean(initialAuth?.merchant && initialAuth?.accessToken),
  accessToken: initialAuth?.accessToken || null,
  refreshToken: initialAuth?.refreshToken || null,
  expiresAt: initialAuth?.expiresAt || null,
  userEmail: initialAuth?.userEmail || null,
  merchant: (initialAuth?.merchant as any) || null,
  profile: (initialAuth?.profile as any) || null,
  customerBalanceEgp: Number((initialAuth as any)?.customerBalanceEgp || 0),
  setPackages: (packages) => {
    setState({ packages });
    saveStoreCacheDebounced();
  },
  setTopupGames: (topupGames) => {
    setState({ topupGames });
    saveStoreCacheDebounced();
  },
  setCustomerBalanceEgp: (customerBalanceEgp) => setState({ customerBalanceEgp }),
  setSettings: (s) => {
    setState({ settings: { ...getState().settings, ...s } });
    saveStoreCacheDebounced();
  },
  setPlayer: (player) => setState({ player }),
  addToCart: (pkg) =>
    setState((st) => {
      const currentGame = st.cart[0]?.package.gameId;
      const incomingGame = pkg.gameId;
      if (st.cart.length > 0 && currentGame && incomingGame && currentGame !== incomingGame) {
        return { cart: [{ package: pkg, packageId: pkg.offerId, qty: 1 }] };
      }
      const ex = st.cart.find((c) => c.package.id === pkg.id);
      if (ex) {
        return {
          cart: st.cart.map((c) => (c.package.id === pkg.id ? { ...c, qty: Math.min(20, c.qty + 1) } : c)),
        };
      }
      return { cart: [...st.cart, { package: pkg, packageId: pkg.offerId, qty: 1 }] };
    }),
  updateCartQty: (id, qty) =>
    setState((st) => ({
      cart: st.cart.map((c) => (c.package.id === id ? { ...c, qty: Math.min(20, Math.max(1, qty)) } : c)),
    })),
  removeFromCart: (id) => setState((st) => ({ cart: st.cart.filter((c) => c.package.id !== id) })),
  clearCart: () => setState({ cart: [] }),
  setCart: (cart) => setState({ cart }),
  setAuth: (accessToken, profile, merchant, sessionMeta, rememberMe = true) => {
    const storedAuth = loadStoredAuth();
    const nextRefresh =
      sessionMeta?.refreshToken !== undefined
        ? sessionMeta.refreshToken
        : (accessToken ? (state.refreshToken || storedAuth?.refreshToken || null) : null);
    const nextExp =
      sessionMeta?.expiresAt !== undefined
        ? sessionMeta.expiresAt
        : (accessToken ? (state.expiresAt || storedAuth?.expiresAt || null) : null);
    const nextEmail =
      sessionMeta?.email !== undefined
        ? sessionMeta.email
        : (accessToken ? (state.userEmail || storedAuth?.userEmail || null) : null);

    saveStoredAuth({
      accessToken,
      refreshToken: nextRefresh,
      expiresAt: nextExp,
      profile: profile ?? null,
      merchant: merchant ?? null,
      userEmail: nextEmail,
      rememberMe,
    });
    setState({
      accessToken,
      refreshToken: nextRefresh,
      expiresAt: nextExp,
      userEmail: nextEmail,
      profile: profile ?? null,
      merchant: merchant ?? null,
      isMerchant: Boolean(merchant && accessToken),
    });

    if (supabase && accessToken && nextRefresh) {
      supabase.auth.setSession({ access_token: accessToken, refresh_token: nextRefresh }).catch(() => {});
    }
  },
  logout: () => {
    saveStoredAuth({ accessToken: null });
    if (supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    setState({
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
      userEmail: null,
      profile: null,
      merchant: null,
      isMerchant: false,
      customerBalanceEgp: 0,
    });
  },
};

export function useStore<T = StoreState>(selector?: (s: StoreState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (selector ? selector(getState()) : (getState() as unknown as T)),
    () => (selector ? selector(getState()) : (getState() as unknown as T)),
  );
}

useStore.getState = getState;
export { getState as getStoreState };

let inFlightTokenRefresh: Promise<string | null> | null = null;

export async function getFreshAuthToken(forceRefresh = false): Promise<string | null> {
  if (inFlightTokenRefresh && !forceRefresh) return inFlightTokenRefresh;
  inFlightTokenRefresh = (async () => {
    try {
      const current = getState();
      const stored = loadStoredAuth();
      const exp = current.expiresAt || stored?.expiresAt || 0;
      const nowSec = Math.floor(Date.now() / 1000);
      const isExpiredOrClose = exp > 0 && exp - nowSec < 120;
      const refToken = current.refreshToken || stored?.refreshToken;

      if ((forceRefresh || isExpiredOrClose) && refToken) {
        try {
          const res = await refreshSessionApi(refToken);
          if (res?.accessToken) {
            current.setAuth(res.accessToken, res.profile, res.merchant, {
              refreshToken: res.refreshToken,
              expiresAt: res.expiresAt,
              email: res.user?.email,
            });
            return res.accessToken;
          }
        } catch {
          // Keep current token on network fail
        }
      }

      if (!forceRefresh && current.accessToken) return current.accessToken;
      if (!forceRefresh && stored?.accessToken && (!exp || exp > nowSec)) {
        return stored.accessToken;
      }

      if (supabase) {
        try {
          if (forceRefresh && refToken) {
            const { data } = await supabase.auth.refreshSession({ refresh_token: refToken });
            if (data.session?.access_token) {
              current.setAuth(data.session.access_token, current.profile, current.merchant, {
                refreshToken: data.session.refresh_token,
                expiresAt: data.session.expires_at,
                email: data.user?.email,
              });
              return data.session.access_token;
            }
          }
          const { data } = await supabase.auth.getSession();
          if (data.session?.access_token) return data.session.access_token;
        } catch {
          // ignore
        }
      }

      return current.accessToken || stored?.accessToken || null;
    } finally {
      inFlightTokenRefresh = null;
    }
  })();
  return inFlightTokenRefresh;
}
